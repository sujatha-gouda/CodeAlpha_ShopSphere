const db = require('../db/database');

const toInt = (v, name) => {
  const n = Number(v);
  if (!Number.isSafeInteger(n)) throw new Error(`Invalid ${name}.`);
  return n;
};
const toMoney = v => {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error('Invalid monetary value.');
  return Math.round(n * 100) / 100;
};
const text = (v, max, field) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (!s || s.length > max) throw new Error(`${field} is required and must be ${max} characters or fewer.`);
  return s;
};

function normalizePayment(method) {
  const value = String(method || 'cod').trim().toLowerCase();
  if (!['cod', 'upi', 'card', 'netbanking', 'wallet'].includes(value)) throw new Error('Invalid payment method.');
  return value;
}

function calculateCart(userId, couponCode = '', giftCardCode = '') {
  userId = toInt(userId, 'user session');
  const cart = db.prepare(`
    SELECT c.id AS cart_item_id, c.quantity, p.id AS product_id, p.name, p.price, p.stock
    FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=? ORDER BY c.id
  `).all(userId);
  if (!cart.length) throw new Error('Your cart is empty.');

  let subtotal = 0;
  const items = cart.map(item => {
    const productId = toInt(item.product_id, 'product');
    const quantity = toInt(item.quantity, 'quantity');
    const stock = toInt(item.stock, 'stock');
    const price = toMoney(item.price);
    if (quantity <= 0) throw new Error(`Invalid quantity for ${item.name}.`);
    if (stock < quantity) throw new Error(`Not enough stock for ${item.name}. Only ${stock} left.`);
    subtotal += price * quantity;
    return { productId, quantity, stock, price, name: String(item.name || 'Product') };
  });
  subtotal = toMoney(subtotal);

  let coupon = null, discount = 0;
  if (couponCode) {
    coupon = db.prepare('SELECT * FROM coupons WHERE code=? AND active=1').get(String(couponCode).trim().toUpperCase());
    if (!coupon) throw new Error('Invalid coupon.');
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) throw new Error('Coupon expired.');
    if (coupon.usage_limit != null && Number(coupon.used_count) >= Number(coupon.usage_limit)) throw new Error('Coupon usage limit reached.');
    const minOrder = Number(coupon.min_order || 0);
    if (subtotal < minOrder) throw new Error(`Minimum order is ₹${minOrder}.`);
    discount = coupon.type === 'percent' ? subtotal * Number(coupon.value) / 100 : Number(coupon.value);
    if (coupon.max_discount != null) discount = Math.min(discount, Number(coupon.max_discount));
  }

  let gift = null, giftUsed = 0;
  if (giftCardCode) {
    gift = db.prepare('SELECT * FROM gift_cards WHERE code=? AND active=1').get(String(giftCardCode).trim().toUpperCase());
    if (!gift) throw new Error('Invalid gift card.');
    if (gift.expires_at && new Date(gift.expires_at) < new Date()) throw new Error('Gift card expired.');
    giftUsed = Math.min(Math.max(Number(gift.balance || 0), 0), Math.max(0, subtotal - discount));
    discount += giftUsed;
  }

  discount = toMoney(Math.min(Math.max(discount, 0), subtotal));
  return { userId, items, subtotal, discount, total: toMoney(Math.max(0, subtotal - discount)), coupon, gift, giftUsed };
}

function createLocalOrder({ userId, shippingName, shippingAddress, paymentMethod='cod', couponCode='', giftCardCode='', paymentStatus='pending', gatewayOrderId=null, paymentId=null }) {
  userId = toInt(userId, 'user session');
  shippingName = text(shippingName, 200, 'Shipping name');
  shippingAddress = text(shippingAddress, 500, 'Shipping address');
  paymentMethod = normalizePayment(paymentMethod);

  return db.transaction(() => {
    const calc = calculateCart(userId, couponCode, giftCardCode);
    const live = db.prepare(`SELECT c.quantity,p.id product_id,p.name,p.price,p.stock FROM cart_items c JOIN products p ON p.id=c.product_id WHERE c.user_id=?`).all(userId);
    if (!live.length) throw new Error('Your cart is empty.');
    for (const item of live) {
      const qty = toInt(item.quantity, 'quantity');
      const stock = toInt(item.stock, 'stock');
      if (qty <= 0 || qty > stock) throw new Error(`Not enough stock for ${item.name}.`);
    }

    const result = db.prepare(`INSERT INTO orders
      (user_id,total,subtotal,discount,coupon_code,gift_card_code,payment_method,payment_status,status,shipping_name,shipping_address,gateway_order_id,payment_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      userId, calc.total, calc.subtotal, calc.discount,
      calc.coupon ? String(calc.coupon.code) : null,
      calc.gift ? String(calc.gift.code) : null,
      paymentMethod, paymentStatus, 'placed', shippingName, shippingAddress,
      gatewayOrderId ? String(gatewayOrderId) : null,
      paymentId ? String(paymentId) : null
    );
    const orderId = Number(result.lastInsertRowid);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) throw new Error('Order could not be created.');

    const insertItem = db.prepare('INSERT INTO order_items(order_id,product_id,product_name,price,quantity) VALUES(?,?,?,?,?)');
    const updateStock = db.prepare('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?');
    for (const item of live) {
      const productId=toInt(item.product_id,'product'), qty=toInt(item.quantity,'quantity'), price=toMoney(item.price), name=String(item.name||'Product');
      insertItem.run(orderId, productId, name, price, qty);
      if (updateStock.run(qty,productId,qty).changes !== 1) throw new Error(`Stock changed for ${name}. Please try again.`);
    }
    db.prepare('DELETE FROM cart_items WHERE user_id=?').run(userId);
    if (calc.coupon) db.prepare('UPDATE coupons SET used_count=used_count+1 WHERE id=?').run(toInt(calc.coupon.id,'coupon'));
    if (calc.gift && calc.giftUsed > 0) {
      if (db.prepare('UPDATE gift_cards SET balance=balance-? WHERE id=? AND active=1 AND balance>=?').run(toMoney(calc.giftUsed),toInt(calc.gift.id,'gift card'),toMoney(calc.giftUsed)).changes !== 1) throw new Error('Gift card balance changed. Please try again.');
    }
    db.prepare('INSERT INTO notifications(user_id,title,message,type) VALUES(?,?,?,?)').run(userId,'Order placed',`Your order #${orderId} has been placed successfully.`,'order');
    return orderId;
  })();
}

module.exports = { toInt, toMoney, normalizePayment, calculateCart, createLocalOrder };
