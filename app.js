const products={
 'set-01':{name:'Комплект Black Bow',price:999},
 'set-02':{name:'Комплект Lace',price:999},
 'set-03':{name:'Комплект Classic',price:899},
 'set-04':{name:'Комплект 4-в-1',price:899},
 'dress-05':{name:'Сукня-сітка',price:899}
};
const cart={};
const count=document.querySelector('#cart-count');
const overlay=document.querySelector('#cart-overlay');
const items=document.querySelector('#cart-items');
const total=document.querySelector('#cart-total');
const money=n=>new Intl.NumberFormat('uk-UA').format(n)+' ₴';
function renderCart(){
 const entries=Object.entries(cart); count.textContent=entries.reduce((s,[,q])=>s+q,0); items.innerHTML='';
 if(!entries.length) items.innerHTML='<p class="empty-cart">Тут поки що порожньо. Час це виправити ✳</p>';
 let sum=0;
 entries.forEach(([id,q])=>{const p=products[id];sum+=p.price*q;const row=document.createElement('div');row.className='cart-item';row.innerHTML=`<span>${p.name} × ${q}<br><small>${money(p.price*q)}</small></span><button data-remove="${id}">Видалити</button>`;items.append(row)});
 total.textContent=money(sum);
}
document.querySelectorAll('.quick-add').forEach(b=>b.addEventListener('click',()=>{cart[b.dataset.id]=(cart[b.dataset.id]||0)+1;renderCart();overlay.classList.add('open')}));
document.querySelector('.cart-trigger').addEventListener('click',()=>overlay.classList.add('open'));
document.querySelector('#close-cart').addEventListener('click',()=>overlay.classList.remove('open'));
overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.classList.remove('open')});
items.addEventListener('click',e=>{const id=e.target.dataset.remove;if(!id)return;delete cart[id];renderCart()});
document.querySelectorAll('.filter').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.filter').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.querySelectorAll('.product-card').forEach(c=>c.hidden=b.dataset.filter!=='all'&&c.dataset.category!==b.dataset.filter)}));
document.querySelector('.menu-toggle').addEventListener('click',()=>document.querySelector('.nav').classList.toggle('open'));
document.querySelectorAll('.nav a').forEach(a=>a.addEventListener('click',()=>document.querySelector('.nav').classList.remove('open')));
const checkout=document.querySelector('#checkout-overlay');
document.querySelector('#checkout-open').addEventListener('click',()=>{if(!Object.keys(cart).length){alert('Спочатку додайте товар у кошик.');return}overlay.classList.remove('open');checkout.classList.add('open')});
document.querySelector('#close-checkout').addEventListener('click',()=>checkout.classList.remove('open'));
function submitToWayForPay(paymentUrl, fields){
 const form=document.createElement('form'); form.method='POST'; form.action=paymentUrl; form.acceptCharset='UTF-8';
 Object.entries(fields).forEach(([key,value])=>{
  (Array.isArray(value)?value:[value]).forEach(entry=>{if(entry===undefined||entry===null||entry==='')return;const input=document.createElement('input');input.type='hidden';input.name=Array.isArray(fields[key])?`${key}[]`:key;input.value=String(entry);form.append(input)});
 });
 document.body.append(form); form.submit();
}
document.querySelector('#checkout-form').addEventListener('submit',async e=>{
 e.preventDefault(); const button=e.target.querySelector('button[type="submit"]'); const original=button.textContent;
 button.disabled=true; button.textContent='Готуємо оплату…';
 const customer=Object.fromEntries(new FormData(e.target));
 const orderItems=Object.entries(cart).map(([id,quantity])=>({id,quantity}));
 try{
  const response=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customer,items:orderItems})});
  const result=await response.json();
  if(!response.ok) throw new Error(result.error||'Не вдалося створити платіж.');
  submitToWayForPay(result.paymentUrl,result.fields);
 }catch(error){alert(error.message==='Failed to fetch'?'Не вдалося зв’язатися із сервером. Перевірте, чи запущений сайт через сервер.':error.message);button.disabled=false;button.textContent=original;}
});
renderCart();

// Після повернення з платіжної сторінки статус читається з сервера, а не з URL-параметра.
const params=new URLSearchParams(location.search);
if(params.get('payment')==='return' && params.get('order')){
 const statusBox=document.createElement('div'); statusBox.className='payment-return-note'; statusBox.textContent='Перевіряємо статус платежу…';
 document.body.append(statusBox);
 fetch(`/api/order-status/${encodeURIComponent(params.get('order'))}`).then(r=>r.json()).then(data=>{
  statusBox.textContent=data.status==='Paid'?'Дякуємо! Оплату підтверджено.':'Платіж ще обробляється або не завершений. Якщо кошти списані, зачекайте на підтвердження.';
 }).catch(()=>{statusBox.textContent='Не вдалося перевірити статус. Зверніться до магазину.';});
}


// Product image gallery: click anywhere on a card (except quick-add) to browse images.
const galleryImages=[
 'assets/products/random-car.jpg',
 'assets/products/random-coast.jpg',
 'assets/products/random-coffee.jpg',
 'assets/products/random-interior.jpg',
 'assets/products/random-sneakers.jpg'
];
const galleryTitles=['Образ 01 — Авто','Образ 02 — Узбережжя','Образ 03 — Кава','Образ 04 — Інтер’єр','Образ 05 — Кросівки'];
let galleryIndex=0;
const gallery=document.createElement('div');
gallery.className='gallery-overlay';
gallery.innerHTML=`<div class="gallery-dialog" role="dialog" aria-modal="true" aria-label="Перегляд фото товару">
 <div class="gallery-visual"><img class="gallery-current" alt="Демонстраційне фото"><button class="gallery-arrow gallery-prev" aria-label="Попереднє фото">‹</button><button class="gallery-arrow gallery-next" aria-label="Наступне фото">›</button><span class="gallery-counter"></span></div>
 <div class="gallery-info"><p class="eyebrow">LYZINDA · PHOTO PREVIEW</p><h2 class="gallery-title"></h2><p>Це тимчасове демонстраційне зображення. Натискай стрілки, щоб переглянути інші фото. Пізніше можна замінити їх на власні фотографії товарів.</p><div class="gallery-thumbs"></div></div>
 <button class="gallery-close" aria-label="Закрити перегляд">×</button></div>`;
document.body.append(gallery);
const galleryImg=gallery.querySelector('.gallery-current');
const galleryTitle=gallery.querySelector('.gallery-title');
const galleryCounter=gallery.querySelector('.gallery-counter');
const galleryThumbs=gallery.querySelector('.gallery-thumbs');
function showGalleryImage(){
 galleryImg.src=galleryImages[galleryIndex];galleryTitle.textContent=galleryTitles[galleryIndex];galleryCounter.textContent=`0${galleryIndex+1} / 0${galleryImages.length}`;
 galleryThumbs.innerHTML='';galleryImages.forEach((src,i)=>{const t=document.createElement('button');t.type='button';t.style.backgroundImage=`url("${src}")`;t.className=i===galleryIndex?'active':'';t.setAttribute('aria-label',`Фото ${i+1}`);t.addEventListener('click',()=>{galleryIndex=i;showGalleryImage()});galleryThumbs.append(t)});
}
function openGallery(index){galleryIndex=index;showGalleryImage();gallery.classList.add('open');document.body.style.overflow='hidden'}
function closeGallery(){gallery.classList.remove('open');document.body.style.overflow=''}
gallery.querySelector('.gallery-prev').addEventListener('click',()=>{galleryIndex=(galleryIndex+galleryImages.length-1)%galleryImages.length;showGalleryImage()});
gallery.querySelector('.gallery-next').addEventListener('click',()=>{galleryIndex=(galleryIndex+1)%galleryImages.length;showGalleryImage()});
gallery.querySelector('.gallery-close').addEventListener('click',closeGallery);
gallery.addEventListener('click',e=>{if(e.target===gallery)closeGallery()});
document.addEventListener('keydown',e=>{if(!gallery.classList.contains('open'))return;if(e.key==='Escape')closeGallery();if(e.key==='ArrowRight')gallery.querySelector('.gallery-next').click();if(e.key==='ArrowLeft')gallery.querySelector('.gallery-prev').click()});
document.querySelectorAll('.product-card').forEach((card,index)=>{card.addEventListener('click',e=>{if(e.target.closest('.quick-add'))return;openGallery(index%galleryImages.length)})});
