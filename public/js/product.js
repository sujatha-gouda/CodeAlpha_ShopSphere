const params = new URLSearchParams(location.search);
const productId = params.get('id');
const container = document.getElementById('product-detail');
const money = n => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const stars = n => { const r = Math.round(Number(n) || 0); return '★'.repeat(r) + '☆'.repeat(5-r); };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));

async function loadProduct() {
  const r = await fetch(`/api/products/${productId}`);
  if (!r.ok) { container.innerHTML = '<div class="empty-state">Product not found.</div>'; return; }
  const p = await r.json();
  container.innerHTML = `
    <div class="product-detail">
      <div class="product-gallery"><img src="${p.image_url}" alt="${esc(p.name)}"></div>
      <div class="details">
        <span class="category">${esc(p.category)}</span><h2>${esc(p.name)}</h2>
        <div class="detail-rating"><span class="stars">${stars(p.rating)}</span> ${Number(p.rating).toFixed(1)} · ${p.review_count} reviews</div>
        <p>${esc(p.description || '')}</p><span class="price">${money(p.price)}</span>
        <span class="${p.stock > 0 ? 'success-msg' : 'error-msg'}">${p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}</span>
        <div class="qty-row"><label>Qty:</label><input id="qty" type="number" value="1" min="1" max="${p.stock}"><button class="btn" id="add-to-cart-btn" ${p.stock === 0 ? 'disabled' : ''}>Add to Bag</button><button class="btn secondary" id="buy-now-btn" ${p.stock === 0 ? 'disabled' : ''}>Buy now</button><button class="icon-action" id="save-product">♡</button></div>
        <div class="trust-row"><span>🚚 Fast delivery</span><span>↩ Easy returns</span><span>🔒 Secure checkout</span><span>💳 Multiple payment options</span></div><p id="add-msg"></p>
      </div>
    </div>`;
  document.getElementById('add-to-cart-btn')?.addEventListener('click', async () => {
    const qty = parseInt(document.getElementById('qty').value, 10) || 1;
    const x = await fetch('/api/cart', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({productId:p.id, quantity:qty}) });
    if (x.status === 401) return location.href = '/login.html';
    const m = document.getElementById('add-msg'); m.textContent = x.ok ? 'Added to cart!' : 'Could not add to cart.'; m.className = x.ok ? 'success-msg' : 'error-msg';
  });
  document.getElementById('buy-now-btn')?.addEventListener('click', async () => {
    const qty = parseInt(document.getElementById('qty').value, 10) || 1;
    const x = await fetch('/api/cart', { method:'POST', headers:{'Content-Type':'application/json'}, credentials:'same-origin', body:JSON.stringify({productId:p.id, quantity:qty}) });
    if (x.status === 401) return location.href = '/login.html';
    if (!x.ok) { const d = await x.json().catch(()=>({})); document.getElementById('add-msg').textContent=d.error||'Could not add to bag.'; document.getElementById('add-msg').className='error-msg'; return; }
    location.href='/cart.html';
  });
  document.getElementById('save-product')?.addEventListener('click', async () => {
    const x = await fetch(`/api/wishlist/${p.id}`, {method:'POST'});
    if (x.status === 401) return location.href = '/login.html';
    if (x.ok) { const d = await x.json(); document.getElementById('save-product').textContent = d.saved ? '♥' : '♡'; }
  });
  let recent = JSON.parse(localStorage.getItem('recentProducts') || '[]').filter(x => x !== p.id); recent.unshift(p.id); localStorage.setItem('recentProducts', JSON.stringify(recent.slice(0,8)));
  loadDiscovery(p.id);
}

function card(p) { return `<article class="product-card"><div class="product-image"><img src="${p.image_url}" alt="${esc(p.name)}"></div><div class="info"><div class="category">${esc(p.category)}</div><h3>${esc(p.name)}</h3><div class="rating-line"><span class="stars">${stars(p.rating)}</span> ${Number(p.rating).toFixed(1)}</div><div class="price-row"><span class="price">${money(p.price)}</span><a class="mini-btn" href="/product.html?id=${p.id}">View</a></div></div></article>`; }
async function loadDiscovery(id) { const [a,b] = await Promise.all([fetch(`/api/features/recommendations/${id}`).then(r=>r.json()), fetch(`/api/features/bundle/${id}`).then(r=>r.json())]); document.getElementById('related-grid').innerHTML = a.map(card).join(''); document.getElementById('bundle-grid').innerHTML = b.map(card).join(''); }

async function loadReviews() {
  const r = await fetch(`/api/reviews/product/${productId}`); if (!r.ok) return;
  const d = await r.json(), s = d.summary, count = Number(s.count) || 0;
  document.getElementById('review-summary').innerHTML = `<div class="review-summary"><div class="rating-big"><strong>${Number(s.average).toFixed(1)}</strong><span class="stars">${stars(s.average)}</span><small>${count} reviews</small></div><div class="rating-bars">${[5,4,3,2,1].map(n=>{const key=['','one','two','three','four','five'][n],c=Number(s[key])||0;return `<div><span>${n}★</span><progress max="${count||1}" value="${c}"></progress><small>${c}</small></div>`}).join('')}</div></div>`;
  const list = document.getElementById('review-list');
  list.innerHTML = d.reviews.length ? d.reviews.map(rv=>`<article class="review-card"><div class="review-head"><b>${esc(rv.user_name)}</b><span class="stars">${stars(rv.rating)}</span><time>${new Date(rv.created_at).toLocaleDateString()}</time></div>${rv.verified_purchase?'<span class="verified">✓ Verified purchase</span>':''}${rv.title?`<h3>${esc(rv.title)}</h3>`:''}<p>${esc(rv.comment)}</p>${rv.photos?.length?`<div class="review-photos">${rv.photos.map(src=>`<img src="${src}" alt="Customer review photo">`).join('')}</div>`:''}<button class="helpful-btn" data-id="${rv.id}">♡ Helpful (${rv.helpful_count||0})</button></article>`).join('') : '<div class="empty-state">No reviews yet. Be the first to share your experience.</div>';
  list.querySelectorAll('.helpful-btn').forEach(b=>b.onclick=async()=>{const x=await fetch(`/api/reviews/${b.dataset.id}/helpful`,{method:'POST'});if(x.status===401)return location.href='/login.html';if(x.ok){b.disabled=true;b.textContent='♥ Helpful'}});
}

async function loadReviewForm() {
  const me = await fetch('/api/auth/me').then(r=>r.json()).catch(()=>({user:null}));
  if (!me.user) { document.getElementById('review-form-wrap').innerHTML='<div class="review-login">Want to review this product? <a href="/login.html">Log in</a>.</div>'; return; }
  document.getElementById('review-form-wrap').innerHTML=`<form id="review-form" class="review-form"><h3>Write a review</h3><div class="star-input">${[1,2,3,4,5].map(n=>`<button type="button" data-rating="${n}">★</button>`).join('')}</div><input name="title" maxlength="120" placeholder="Review title (optional)"><textarea name="comment" rows="5" maxlength="2000" required placeholder="What did you like or dislike?"></textarea><label class="photo-upload">📷 Add up to 3 photos<input name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple></label><button class="btn">Publish review</button><p id="review-msg"></p></form>`;
  let rating=0;
  document.querySelectorAll('.star-input button').forEach(b=>b.onclick=()=>{rating=Number(b.dataset.rating);document.querySelectorAll('.star-input button').forEach(x=>x.classList.toggle('selected',Number(x.dataset.rating)<=rating));});
  document.getElementById('review-form').onsubmit=async e=>{
    e.preventDefault(); if(!rating){document.getElementById('review-msg').textContent='Please select a rating.';return;}
    try {
      const files=[...e.target.photos.files].slice(0,3);
      const photos=await Promise.all(files.map(f=>new Promise((resolve,reject)=>{if(f.size>5*1024*1024)return reject(new Error('Each photo must be under 5 MB.'));const rd=new FileReader();rd.onload=()=>resolve(rd.result);rd.onerror=reject;rd.readAsDataURL(f);}))); 
      const x=await fetch(`/api/reviews/${productId}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rating,title:e.target.title.value.trim(),comment:e.target.comment.value.trim(),photos})});
      const d=await x.json();document.getElementById('review-msg').textContent=x.ok?'Review published!':d.error||'Could not publish.';if(x.ok){e.target.reset();rating=0;loadReviews();}
    } catch(err){document.getElementById('review-msg').textContent=err.message;}
  };
}

async function loadQA(){
  const [q,me]=await Promise.all([fetch(`/api/features/questions/${productId}`).then(r=>r.json()),fetch('/api/auth/me').then(r=>r.json())]);
  document.getElementById('qa-form-wrap').innerHTML=me.user?'<form id="qa-form" class="qa-form"><input name="question" placeholder="Ask about size, compatibility, delivery, materials..." required><button class="btn">Ask question</button></form>':'<div class="review-login">Have a question? <a href="/login.html">Log in</a> to ask.</div>';
  document.getElementById('qa-list').innerHTML=q.length?q.map(x=>`<div class="qa-item"><b>Q: ${esc(x.question)}</b><p>${x.answer?`A: ${esc(x.answer)}`:'Awaiting an answer from our team.'}</p><small>Asked by ${esc(x.user_name)}</small></div>`).join(''):'<p class="muted">No questions yet.</p>';
  document.getElementById('qa-form')?.addEventListener('submit',async e=>{e.preventDefault();const x=await fetch(`/api/features/questions/${productId}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:e.target.question.value})});if(x.ok){e.target.reset();loadQA();}else alert((await x.json()).error);});
}
loadProduct(); loadReviews(); loadReviewForm(); loadQA();
