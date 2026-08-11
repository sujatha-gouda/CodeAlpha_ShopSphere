const cartContent = document.getElementById('cart-content');
const money = n => `₹${Number(n || 0).toLocaleString('en-IN',{maximumFractionDigits:2})}`;
let appliedCoupon = '';
let appliedGift = '';
let currentDiscount = 0;
let giftBalance = 0;

async function readJson(response) {
  const text = await response.text();
  try { return text ? JSON.parse(text) : {}; }
  catch { return { error: `Server returned ${response.status} ${response.statusText}` }; }
}

function showMessage(message, type = 'error') {
  const el = document.getElementById('order-msg');
  if (!el) return;
  el.textContent = message;
  el.className = type === 'success' ? 'success-msg' : 'error-msg';
}

async function loadCart() {
  try {
    const r = await fetch('/api/cart', { credentials: 'same-origin' });
    if (r.status === 401) {
      cartContent.innerHTML = '<div class="empty-state">Please <a href="/login.html">log in</a> to view your cart.</div>';
      return;
    }
    const items = await readJson(r);
    if (!r.ok) throw new Error(items.error || 'Could not load your cart.');
    if (!items.length) {
      cartContent.innerHTML = '<div class="empty-state"><h2>Your cart is empty</h2><a class="btn" href="/index.html#products">Continue shopping</a></div>';
      return;
    }

    const subtotal = items.reduce((s,i)=>s + Number(i.price)*Number(i.quantity), 0);
    cartContent.innerHTML = `<div class="cart-layout"><div><table class="cart-table"><thead><tr><th>Product</th><th>Price</th><th>Qty</th><th>Total</th><th></th></tr></thead><tbody>${items.map(i=>`<tr data-cart-item-id="${i.cart_item_id}"><td><div class="cart-product"><img src="${i.image_url || ''}" alt=""><div><b>${i.name}</b><small>${i.category || ''}</small></div></div></td><td>${money(i.price)}</td><td><input class="qty-input" type="number" min="1" max="${i.stock}" value="${i.quantity}"></td><td>${money(i.price*i.quantity)}</td><td><button class="remove-btn">Remove</button></td></tr>`).join('')}</tbody></table></div><aside class="checkout-card"><h3>Order summary</h3><div class="summary-row"><span>Subtotal</span><b>${money(subtotal)}</b></div><div class="coupon-box"><input id="coupon-code" placeholder="Coupon code"><button id="apply-coupon" class="btn secondary">Apply</button><small id="coupon-msg"></small></div><div class="coupon-box"><input id="gift-code" placeholder="Gift card code"><button id="apply-gift" class="btn secondary">Apply</button><small id="gift-msg"></small></div><div class="summary-row"><span>Discount</span><b id="discount-value">₹0</b></div><div class="summary-row total"><span>Total</span><b id="grand-total">${money(subtotal)}</b></div><button class="btn checkout-btn" id="checkout-btn">Proceed to checkout</button><div id="checkout-form-wrap"></div></aside></div>`;

    document.querySelectorAll('.qty-input').forEach(input => input.onchange = async () => {
      const row = input.closest('tr');
      const quantity = parseInt(input.value, 10);
      if (!Number.isInteger(quantity) || quantity < 1) { input.value = 1; return; }
      const r = await fetch('/api/cart/' + row.dataset.cartItemId, {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({quantity}),credentials:'same-origin'});
      if (!r.ok) { const d = await readJson(r); alert(d.error || 'Could not update quantity.'); }
      loadCart();
    });
    document.querySelectorAll('.remove-btn').forEach(button => button.onclick = async () => {
      const r = await fetch('/api/cart/' + button.closest('tr').dataset.cartItemId,{method:'DELETE',credentials:'same-origin'});
      if (!r.ok) { const d = await readJson(r); alert(d.error || 'Could not remove item.'); }
      loadCart();
    });

    document.getElementById('apply-coupon').onclick = async () => {
      const code = document.getElementById('coupon-code').value.trim();
      const x = await fetch('/api/features/coupon/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code,subtotal}),credentials:'same-origin'});
      const d = await readJson(x);
      document.getElementById('coupon-msg').textContent = x.ok ? `Saved ${money(d.discount)}` : (d.error || 'Invalid coupon');
      if (x.ok) { appliedCoupon = d.code; currentDiscount = Number(d.discount); updateTotals(subtotal); }
    };
    document.getElementById('apply-gift').onclick = async () => {
      const code = document.getElementById('gift-code').value.trim();
      const x = await fetch('/api/features/gift-cards/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),credentials:'same-origin'});
      const d = await readJson(x);
      document.getElementById('gift-msg').textContent = x.ok ? `Balance ${money(d.balance)}` : (d.error || 'Invalid gift card');
      if (x.ok) { appliedGift = d.code; giftBalance = Number(d.balance); updateTotals(subtotal); }
    };
    document.getElementById('checkout-btn').onclick = () => openCheckout(items, subtotal);
  } catch (err) {
    cartContent.innerHTML = `<div class="empty-state"><h2>Unable to load cart</h2><p>${err.message}</p><button class="btn" onclick="loadCart()">Try again</button></div>`;
  }
}

function updateTotals(subtotal) {
  const gift = Math.min(giftBalance, Math.max(0, subtotal-currentDiscount));
  const discount = Math.min(subtotal, currentDiscount + gift);
  document.getElementById('discount-value').textContent = money(discount);
  document.getElementById('grand-total').textContent = money(Math.max(0, subtotal-discount));
}

async function openCheckout(items, subtotal) {
  const meRes = await fetch('/api/auth/me', {credentials:'same-origin'});
  const me = await readJson(meRes);
  if (!me.user) {
    cartContent.scrollIntoView({behavior:'smooth'});
    const wrap = document.getElementById('checkout-form-wrap');
    wrap.innerHTML = '<div class="checkout-form"><p class="error-msg">Please log in before placing an order.</p><a class="btn" href="/login.html">Log in to checkout</a></div>';
    return;
  }

  if (!document.getElementById('razorpay-checkout-script')) { const s=document.createElement('script'); s.id='razorpay-checkout-script'; s.src='https://checkout.razorpay.com/v1/checkout.js'; document.head.appendChild(s); }

  document.getElementById('checkout-form-wrap').innerHTML = `<div class="checkout-form"><h3>Checkout</h3><div class="address-quick"><label>Saved address</label><select id="saved-address"><option value="">Enter manually</option></select></div><input id="ship-name" maxlength="200" placeholder="Full name"><textarea id="ship-address" maxlength="500" placeholder="Complete shipping address" rows="3"></textarea><label>Payment method<select id="payment-method"><option value="cod">Cash on Delivery</option><option value="upi">UPI</option><option value="card">Card</option><option value="netbanking">Net Banking</option><option value="wallet">Wallet</option></select></label><small>Online payments use Razorpay when test keys are configured. Cash on Delivery works without payment setup.</small><button class="btn" id="place-order-btn" type="button">Place order</button><p id="order-msg" role="alert"></p></div>`;

  const saved = document.getElementById('saved-address');
  try {
    const ar = await fetch('/api/features/user/addresses',{credentials:'same-origin'});
    if (ar.ok) {
      const addresses = await readJson(ar);
      addresses.forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=`${a.label} — ${a.line1}, ${a.city}`;o.dataset.name=a.full_name;o.dataset.address=[a.line1,a.line2,a.city,a.state,a.postal_code].filter(Boolean).join(', ');saved.appendChild(o);});
      saved.onchange=()=>{const o=saved.selectedOptions[0];if(o.value){document.getElementById('ship-name').value=o.dataset.name;document.getElementById('ship-address').value=o.dataset.address;}};
    }
  } catch {}

  document.getElementById('place-order-btn').onclick = async () => {
    const button = document.getElementById('place-order-btn');
    const shippingName = document.getElementById('ship-name').value.trim();
    const shippingAddress = document.getElementById('ship-address').value.trim();
    const paymentMethod = document.getElementById('payment-method').value;
    if (!shippingName) return showMessage('Please enter your full name.');
    if (!shippingAddress) return showMessage('Please enter your complete delivery address.');
    if (shippingName.length > 200 || shippingAddress.length > 500) return showMessage('Name or address is too long.');

    button.disabled = true;
    button.textContent = 'Placing order...';
    showMessage('Processing your order...', 'success');
    try {
      if (paymentMethod !== 'cod') {
        const statusRes = await fetch('/api/payment/status',{credentials:'same-origin'});
        const status = await readJson(statusRes);
        if (!status.configured) throw new Error('Online payments are not configured yet. Use Cash on Delivery, or add Razorpay TEST keys to your .env file.');
        const createRes = await fetch('/api/payment/create-order',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({couponCode:appliedCoupon,giftCardCode:appliedGift})});
        const gatewayOrder = await readJson(createRes);
        if (!createRes.ok) throw new Error(gatewayOrder.error || 'Could not start payment.');
        await new Promise((resolve,reject)=>{
          if(!window.Razorpay) return reject(new Error('Payment checkout could not load. Check your internet connection and try again.'));
          const rzp = new Razorpay({key:gatewayOrder.keyId,amount:gatewayOrder.amount,currency:gatewayOrder.currency,name:'ShopSphere',description:'ShopSphere order',order_id:gatewayOrder.id,prefill:{name:shippingName},theme:{color:'#111827'},handler:async response=>{
            try {
              const verifyRes=await fetch('/api/payment/verify',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({...response,shippingName,shippingAddress,paymentMethod,couponCode:appliedCoupon,giftCardCode:appliedGift})});
              const verified=await readJson(verifyRes);
              if(!verifyRes.ok) return reject(new Error(verified.error||'Payment verification failed.'));
              showMessage(`Payment successful. Order #${verified.id} placed! Redirecting...`,'success');
              setTimeout(()=>location.href='/orders.html',500); resolve();
            } catch(e){reject(e);}
          },modal:{ondismiss:()=>reject(new Error('Payment window closed. Your order was not placed.'))}});
          rzp.open();
        });
      } else {
        const r = await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({shippingName,shippingAddress,paymentMethod,couponCode:appliedCoupon,giftCardCode:appliedGift})});
        const d = await readJson(r);
        if (r.status === 401) throw new Error('Your login session expired. Please log in again.');
        if (!r.ok) throw new Error(d.error || `Checkout failed (${r.status}).`);
        showMessage(`Order #${d.id} placed successfully! Redirecting...`, 'success');
        setTimeout(()=>location.href='/orders.html', 500);
      }
    } catch (err) {
      showMessage(err.message || 'Checkout failed.');
      button.disabled=false; button.textContent='Place order';
    }
  };
}

loadCart();
