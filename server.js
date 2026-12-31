import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(express.static(__dirname));

const catalog = {
  'set-01': { name: 'Комплект Amour', price: 1890 },
  'bra-02': { name: 'Бюстгальтер Élise', price: 1150 },
  'brief-03': { name: 'Трусики Muse', price: 590 },
  'body-04': { name: 'Боді Solène', price: 1690 },
};
const dbPath = path.join(__dirname, 'orders.json');
const readOrders = () => { try { return JSON.parse(fs.readFileSync(dbPath, 'utf8')); } catch { return {}; } };
const writeOrders = (orders) => fs.writeFileSync(dbPath, JSON.stringify(orders, null, 2));
const required = ['WFP_MERCHANT_ACCOUNT', 'WFP_SECRET_KEY', 'WFP_DOMAIN'];
const configReady = required.every((key) => process.env[key]);
const sign = (message) => crypto.createHmac('md5', process.env.WFP_SECRET_KEY).update(message, 'utf8').digest('hex');
const safeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const aa = Buffer.from(a, 'utf8'); const bb = Buffer.from(b, 'utf8');
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
};
const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);

app.get('/api/health', (_req, res) => res.json({ ok: true, paymentConfigured: configReady }));

app.post('/api/checkout', (req, res) => {
  if (!configReady) return res.status(503).json({ error: 'Онлайн-оплата ще не налаштована. Додайте реквізити WayForPay у файл .env.' });
  const customer = {
    name: clean(req.body?.customer?.name, 120),
    phone: clean(req.body?.customer?.phone, 40),
    email: clean(req.body?.customer?.email, 160),
    delivery: clean(req.body?.customer?.delivery, 240),
    comment: clean(req.body?.customer?.comment, 500),
  };
  if (!customer.name || !customer.phone || !customer.delivery) return res.status(400).json({ error: 'Заповніть ім’я, телефон і дані доставки.' });
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  const items = rawItems.map((item) => ({ id: clean(item.id, 40), quantity: Math.max(0, Math.min(10, Math.floor(Number(item.quantity) || 0))) }))
    .filter((item) => catalog[item.id] && item.quantity > 0);
  if (!items.length || items.length !== rawItems.length) return res.status(400).json({ error: 'Кошик порожній або містить невідомі товари.' });
  const amount = items.reduce((sum, item) => sum + catalog[item.id].price * item.quantity, 0);
  if (amount <= 0 || amount > 1000000) return res.status(400).json({ error: 'Некоректна сума замовлення.' });

  const orderReference = `LYZ-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const orderDate = Math.floor(Date.now() / 1000);
  const productNames = items.map((item) => catalog[item.id].name);
  const productCounts = items.map((item) => String(item.quantity));
  const productPrices = items.map((item) => String(catalog[item.id].price));
  const signatureParts = [process.env.WFP_MERCHANT_ACCOUNT, process.env.WFP_DOMAIN, orderReference, String(orderDate), amount.toFixed(2), 'UAH', ...productNames, ...productCounts, ...productPrices];
  const merchantSignature = sign(signatureParts.join(';'));
  const order = { orderReference, customer, items: items.map((item) => ({ ...item, ...catalog[item.id] })), amount, currency: 'UAH', status: 'Pending', createdAt: new Date().toISOString() };
  const orders = readOrders(); orders[orderReference] = order; writeOrders(orders);

  const fields = {
    merchantAccount: process.env.WFP_MERCHANT_ACCOUNT,
    merchantAuthType: 'SimpleSignature',
    merchantDomainName: process.env.WFP_DOMAIN,
    merchantTransactionType: 'AUTO',
    merchantTransactionSecureType: 'AUTO',
    merchantSignature,
    orderReference,
    orderDate: String(orderDate),
    amount: amount.toFixed(2),
    currency: 'UAH',
    orderTimeout: '86400',
    productName: productNames,
    productPrice: productPrices,
    productCount: productCounts,
    clientFirstName: customer.name,
    clientPhone: customer.phone,
    clientEmail: customer.email,
    clientAddress: customer.delivery,
    clientComment: customer.comment,
    language: 'UA',
    returnUrl: `${process.env.PUBLIC_BASE_URL}/?payment=return&order=${encodeURIComponent(orderReference)}`,
    serviceUrl: `${process.env.PUBLIC_BASE_URL}/api/wayforpay/callback`,
    defaultPaymentSystem: 'card',
  };
  res.json({ paymentUrl: 'https://secure.wayforpay.com/pay', fields });
});

app.post('/api/wayforpay/callback', (req, res) => {
  if (!configReady) return res.status(503).json({ error: 'Payment gateway is not configured' });
  const p = req.body || {};
  const expected = sign([p.merchantAccount, p.orderReference, p.amount, p.currency, p.authCode, p.cardPan, p.transactionStatus, p.reasonCode].join(';'));
  if (p.merchantAccount !== process.env.WFP_MERCHANT_ACCOUNT || !safeEqual(p.merchantSignature, expected)) {
    return res.status(400).json({ error: 'Invalid signature' });
  }
  const orders = readOrders();
  const order = orders[p.orderReference];
  if (!order || Number(order.amount).toFixed(2) !== Number(p.amount).toFixed(2) || order.currency !== p.currency) {
    return res.status(400).json({ error: 'Order not found or amount mismatch' });
  }
  order.status = p.transactionStatus === 'Approved' ? 'Paid' : clean(p.transactionStatus, 40);
  order.payment = { transactionStatus: clean(p.transactionStatus, 40), reason: clean(p.reason, 200), authCode: clean(p.authCode, 40), cardPan: clean(p.cardPan, 30), updatedAt: new Date().toISOString() };
  writeOrders(orders);
  const time = Math.floor(Date.now() / 1000);
  res.json({ orderReference: p.orderReference, status: 'accept', time, signature: sign(`${p.orderReference};accept;${time}`) });
});

app.get('/api/order-status/:reference', (req, res) => {
  const order = readOrders()[clean(req.params.reference, 100)];
  if (!order) return res.status(404).json({ error: 'Замовлення не знайдено.' });
  res.json({ orderReference: order.orderReference, status: order.status });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`LYZINDA storefront running on http://localhost:${port}`));
