const grid = document.getElementById('product-grid');
const searchInput = document.getElementById('search-input');
const filterBar = document.getElementById('category-filters');
const CATEGORIES = ['All','Electronics','Apparel','Home','Fitness','Stationery'];
let currentCategory = 'All';
let currentSearch = new URLSearchParams(location.search).get('q') || '';
if (document.getElementById('search-input') && currentSearch) document.getElementById('search-input').value = currentSearch;

const money = n => `₹${Number(n || 0).toLocaleString('en-IN',{maximumFractionDigits:2})}`;
const stars = n => { const r=Math.max(0,Math.min(5,Math.round(Number(n)||0))); return '★'.repeat(r)+'☆'.repeat(5-r); };
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));

function filters(){
  return {
    search: currentSearch,
    category: currentCategory,
    minPrice: document.getElementById('min-price')?.value || '',
    maxPrice: document.getElementById('max-price')?.value || '',
    minRating: document.getElementById('min-rating')?.value || '',
    stockOnly: document.getElementById('stock-only')?.checked || false,
    sort: document.getElementById('sort-products')?.value || 'newest'
  };
}

function renderFilters(){
  if(!filterBar) return;
  filterBar.innerHTML=CATEGORIES.map(c=>`<button class="filter-pill ${c===currentCategory?'active':''}" data-category="${c}">${c}</button>`).join('');
  filterBar.querySelectorAll('.filter-pill').forEach(btn=>btn.onclick=()=>{
    currentCategory=btn.dataset.category; renderFilters(); loadProducts();
  });
}

function productCard(p, compact=false){
  return `<article class="product-card ${compact?'compact':''}">
    <div class="product-image-wrap"><a class="product-image" href="/product.html?id=${p.id}">
      <img src="${esc(p.image_url || '')}" alt="${esc(p.name)}" loading="lazy">
      ${Number(p.stock)<=0?'<span class="stock-badge sold">Sold out</span>':Number(p.stock)<10?`<span class="stock-badge">Only ${p.stock} left</span>`:''}
    </a><button class="card-heart" data-wish-id="${p.id}" aria-label="Save ${esc(p.name)}">♡</button></div>
    <div class="info">
      <div class="category">${esc(p.category || 'Collection')}</div>
      <h3>${esc(p.name)}</h3>
      <div class="rating-line"><span class="stars">${stars(p.rating)}</span><span>${Number(p.rating||0).toFixed(1)} · ${Number(p.review_count||0)} reviews</span></div>
      <div class="price-row"><span class="price">${money(p.price)}</span><a href="/product.html?id=${p.id}" class="mini-btn">View</a></div>
      <button class="btn add-cart" data-id="${p.id}" ${Number(p.stock)<=0?'disabled':''}>${Number(p.stock)<=0?'Sold out':'Add to Bag'}</button>
    </div>
  </article>`;
}

async function loadProducts(){
  const f=filters(), params=new URLSearchParams();
  Object.entries(f).forEach(([k,v])=>{if(v!==''&&v!==false&&v!=='All')params.set(k,v)});
  try{
    const r=await fetch('/api/products?'+params.toString());
    const ps=await r.json();
    if(!r.ok) throw new Error(ps.error||'Could not load products.');
    document.getElementById('result-count').textContent=`${ps.length} product${ps.length===1?'':'s'}`;
    grid.innerHTML=ps.length?ps.map(productCard).join(''):'<div class="empty-state"><h2>No matches</h2><p>Try a different search or filter.</p></div>';
    bindAddButtons(grid); bindWishlist(grid);
  }catch(e){
    grid.innerHTML=`<div class="empty-state"><h2>Something went wrong</h2><p>${esc(e.message)}</p><button class="btn" onclick="loadProducts()">Try again</button></div>`;
  }
}

function bindAddButtons(scope=document){
  scope.querySelectorAll('.add-cart').forEach(btn=>btn.onclick=async()=>{
    const original=btn.textContent; btn.disabled=true; btn.textContent='Adding…';
    try{
      const r=await fetch('/api/cart',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({productId:Number(btn.dataset.id),quantity:1})});
      const d=await r.json().catch(()=>({}));
      if(r.status===401){location.href='/login.html';return;}
      if(!r.ok) throw new Error(d.error||'Could not add to bag.');
      btn.textContent='Added ✓';
      setTimeout(()=>{btn.disabled=false;btn.textContent=original;},900);
    }catch(e){btn.disabled=false;btn.textContent=original;alert(e.message);}
  });
}

async function loadRecentlyViewed(){
  const wrap=document.getElementById('recently-viewed'); if(!wrap) return;
  const ids=JSON.parse(localStorage.getItem('recentProducts')||'[]').slice(0,4);
  if(!ids.length){wrap.innerHTML='<div class="empty-state">Products you view will appear here.</div>';return;}
  const results=[];
  for(const id of ids){const r=await fetch('/api/products/'+encodeURIComponent(id));if(r.ok)results.push(await r.json());}
  wrap.innerHTML=results.length?results.map(p=>productCard(p,true)).join(''):'<div class="empty-state">Your recently viewed products are no longer available.</div>';
  bindAddButtons(wrap); bindWishlist(wrap);
}

async function loadSmartPicks(){
  const wrap=document.getElementById('personalized-grid'); if(!wrap) return;
  try{
    const r=await fetch('/api/ai/picks'); const ps=await r.json();
    wrap.innerHTML=ps.length?ps.slice(0,4).map(p=>productCard(p,true)).join(''):'<div class="empty-state">Explore a few products and we’ll personalize this section.</div>';
    bindAddButtons(wrap); bindWishlist(wrap);
    if(ps[0]) {
      const b=await fetch('/api/features/bundle/'+ps[0].id);
      const bundle=await b.json();
      const bw=document.getElementById('bundle-grid');
      if(bw) { bw.innerHTML=bundle.length?bundle.map(p=>productCard(p,true)).join(''):'<div class="empty-state">More picks coming soon.</div>'; bindAddButtons(bw); bindWishlist(bw); }
    }
  }catch{ wrap.innerHTML='<div class="empty-state">Smart picks are temporarily unavailable.</div>'; }
}

async function askAI(message){
  const response=document.getElementById('ai-response');
  response.innerHTML='<span class="ai-loading">Finding the best matches…</span>';
  try{
    const r=await fetch('/api/ai/recommend',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message})});
    const d=await r.json();
    if(!r.ok) throw new Error(d.error||'AI unavailable.');
    response.innerHTML=`<p>${esc(d.reply||'Here are some options.')}</p>`+
      (d.products?.length?`<div class="ai-results">${d.products.map(p=>`<a href="/product.html?id=${p.id}" class="ai-result"><img src="${esc(p.image_url||'')}" alt=""><span><b>${esc(p.name)}</b><small>${money(p.price)} · ${Number(p.rating||0).toFixed(1)}★</small></span></a>`).join('')}</div>`:'');
  }catch(e){response.textContent=e.message;}
}


function bindWishlist(scope=document){
  scope.querySelectorAll('.card-heart').forEach(btn=>btn.onclick=async e=>{
    e.preventDefault(); e.stopPropagation();
    try{ const r=await fetch(`/api/wishlist/${btn.dataset.wishId}`,{method:'POST',credentials:'same-origin'}); if(r.status===401){location.href='/login.html';return;} const d=await r.json(); if(r.ok){btn.textContent=d.saved?'♥':'♡';btn.classList.toggle('saved',!!d.saved);} }catch{}
  });
}

function clearFilters(){
  currentSearch=''; if(searchInput) searchInput.value='';
  ['min-price','max-price','min-rating'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});
  const stock=document.getElementById('stock-only'); if(stock)stock.checked=false;
  const sort=document.getElementById('sort-products'); if(sort)sort.value='newest';
  currentCategory='All'; renderFilters(); loadProducts();
}

document.getElementById('search-btn')?.addEventListener('click',()=>{currentSearch=searchInput.value.trim();loadProducts();});
searchInput?.addEventListener('keydown',e=>{if(e.key==='Enter'){currentSearch=e.target.value.trim();loadProducts();}});
['min-price','max-price','min-rating','stock-only','sort-products'].forEach(id=>document.getElementById(id)?.addEventListener('change',loadProducts));
document.getElementById('clear-filters')?.addEventListener('click',clearFilters);
document.getElementById('filter-toggle')?.addEventListener('click',()=>document.getElementById('shop-filters')?.classList.toggle('open'));
document.querySelectorAll('.category-card').forEach(c=>c.onclick=()=>{currentCategory=c.dataset.category;renderFilters();loadProducts();document.getElementById('products')?.scrollIntoView({behavior:'smooth'});});
document.getElementById('ai-send')?.addEventListener('click',()=>{const i=document.getElementById('ai-input');if(i.value.trim())askAI(i.value.trim());});
document.getElementById('ai-input')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.value.trim())askAI(e.target.value.trim());});
document.getElementById('ai-picks-btn')?.addEventListener('click',()=>{document.getElementById('ai-section')?.scrollIntoView({behavior:'smooth'});askAI('show me your best products');});


const topSearchInput = document.getElementById('top-search-input');
const topSearchBtn = document.getElementById('top-search-btn');
function runTopSearch(){
  const value=(topSearchInput?.value||'').trim();
  if(searchInput) searchInput.value=value;
  currentSearch=value;
  loadProducts();
  document.getElementById('products')?.scrollIntoView({behavior:'smooth',block:'start'});
}
topSearchBtn?.addEventListener('click',runTopSearch);
topSearchInput?.addEventListener('keydown',e=>{if(e.key==='Enter')runTopSearch();});

renderFilters(); loadProducts(); loadRecentlyViewed(); loadSmartPicks();
