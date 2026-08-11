async function renderNav(){
  const n=document.getElementById('nav-links'); if(!n) return;
  try{
    const r=await fetch('/api/auth/me',{credentials:'same-origin'});
    const {user}=await r.json();
    n.innerHTML=`<a href="/index.html">Store</a><a href="/cart.html" class="bag-link">Bag <span id="nav-cart-count" class="nav-badge">0</span></a>${user
      ? `<a href="/orders.html">Orders</a><a href="/account.html">Account</a>${user.isAdmin?'<a href="/admin.html">Admin</a>':''}<span class="nav-greeting">Hi, ${String(user.name||'').split(' ')[0]}</span><button id="logout-btn">Log out</button>`
      : '<a href="/login.html">Log in</a><a class="nav-cta" href="/register.html">Create account</a>'}`;
    document.getElementById('logout-btn')?.addEventListener('click',async()=>{
      await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin'});
      location.href='/index.html';
    });
    await updateCartBadge();
  }catch{
    n.innerHTML='<a href="/index.html">Store</a><a href="/cart.html" class="bag-link">Bag</a><a href="/login.html">Log in</a><a href="/register.html">Create account</a>';
  }
}

async function updateCartBadge(){
  const badge=document.getElementById('nav-cart-count'); if(!badge) return;
  try{ const r=await fetch('/api/cart',{credentials:'same-origin'}); if(!r.ok){badge.textContent='0';return;} const items=await r.json(); badge.textContent=items.reduce((sum,x)=>sum+Number(x.quantity||0),0); }catch{ badge.textContent='0'; }
}
window.updateCartBadge=updateCartBadge;
renderNav();

function bindGlobalSearch(){
  const input=document.querySelector('.global-search-input'); const btn=document.querySelector('.global-search-btn');
  const go=()=>{const q=(input?.value||'').trim(); location.href='/index.html'+(q?'?q='+encodeURIComponent(q):'');};
  btn?.addEventListener('click',go); input?.addEventListener('keydown',e=>{if(e.key==='Enter')go();});
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',bindGlobalSearch); else bindGlobalSearch();
