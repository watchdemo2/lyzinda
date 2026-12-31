# LYZINDA LINGERIE — storefront + WayForPay backend

Responsive Ukrainian-language storefront prototype with catalog filters, cart drawer, checkout form and a Node.js/Express payment backend.

## Run locally
1. Install Node.js 18 or newer.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env` and fill in the merchant settings (see below).
4. Run `npm start` and open `http://localhost:3000`.

## WayForPay setup before accepting real payments
In the WayForPay merchant cabinet obtain `Merchant Account` and `Merchant Secret Key`, then set:
- `WFP_MERCHANT_ACCOUNT` — merchant account identifier.
- `WFP_SECRET_KEY` — secret key. Keep it only on the server; never commit `.env` or expose it to browser code.
- `WFP_DOMAIN` — your exact registered domain, without protocol or path.
- `PUBLIC_BASE_URL` — public HTTPS URL of this deployed site.

Configure the public callback URL as `https://YOUR-DOMAIN/api/wayforpay/callback` if the merchant cabinet requires it. The server generates the Purchase signature, sends the customer to WayForPay's hosted checkout, verifies HMAC-MD5 callback signatures and checks the order amount before marking an order Paid.

## Important production checklist
- This project uses a local JSON file (`orders.json`) for a small demo. Replace it with a persistent database before production, add backups, access controls, logging and rate limiting.
- Deploy behind HTTPS. Do not expose `server.js` secrets or `.env`.
- The sample catalog, prices, product photos and copy are placeholders. Replace them with the real LYZINDA assortment and confirm prices/stock.
- Add actual seller details, contact details, delivery terms, exchange/return policy and privacy policy.
- Test the complete payment flow with WayForPay test credentials before switching to live merchant credentials.
- Payment confirmation is taken from the signed server callback, not from the browser redirect. The customer return page only displays the server-side order status.

## API
- `POST /api/checkout` — validates cart against server-side catalog and returns signed WayForPay Purchase fields.
- `POST /api/wayforpay/callback` — validates WayForPay callback signature and order amount; returns signed acknowledgement.
- `GET /api/order-status/:reference` — returns public order status only.
- `GET /api/health` — reports whether payment credentials are configured.


## Сторінки та взаємодії
- `index.html` — головна сторінка бренду.
- `catalog.html` — окрема сторінка каталогу з фільтрами та кошиком.
- Додані hover-ефекти для навігації, кнопок, карток товарів і зображень; на мобільних кнопка додавання залишається видимою.


## Демонстраційні фото та галерея
У каталозі тимчасово використані випадкові lifestyle-зображення: автомобіль, узбережжя, кава, інтер’єр і кросівки. Натискання на картку відкриває перегляд фото; можна гортати стрілками, мініатюрами або клавішами ← / →. Зображення лежать у `assets/products/random-*.jpg` і їх можна замінити своїми файлами. Перед реальними продажами замініть демонстраційні назви, фото та ціни на актуальні дані магазину.
