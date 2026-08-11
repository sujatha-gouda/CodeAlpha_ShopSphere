const express = require('express');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { toInt, createLocalOrder } = require('../services/order-service');
const router = express.Router();
router.use(requireAuth);

router.post('/', (req,res)=>{
  try {
    const b=req.body||{};
    const method=String(b.paymentMethod||'cod').toLowerCase();
    if(method!=='cod') return res.status(400).json({error:'Online payments must be completed through the secure payment checkout.'});
    const id=createLocalOrder({userId:req.session.userId,shippingName:b.shippingName,shippingAddress:b.shippingAddress,paymentMethod:'cod',couponCode:b.couponCode,giftCardCode:b.giftCardCode,paymentStatus:'pending'});
    const order=db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(id,Number(req.session.userId));
    const items=db.prepare('SELECT * FROM order_items WHERE order_id=? ORDER BY id').all(id);
    res.status(201).json({...order,items});
  } catch(err){ console.error('ORDER_CREATE_ERROR:',err.stack||err); res.status(400).json({error:err.message||'Could not place the order.'}); }
});

router.get('/',(req,res)=>{try{const uid=toInt(req.session.userId,'user session');const orders=db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC,id DESC').all(uid);const itemStmt=db.prepare('SELECT * FROM order_items WHERE order_id=? ORDER BY id');res.json(orders.map(o=>({...o,items:itemStmt.all(Number(o.id))})));}catch(e){res.status(500).json({error:'Could not load orders.'});}});
router.get('/:id',(req,res)=>{try{const id=toInt(req.params.id,'order ID'),uid=toInt(req.session.userId,'user session');const order=db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(id,uid);if(!order)return res.status(404).json({error:'Order not found.'});res.json({...order,items:db.prepare('SELECT * FROM order_items WHERE order_id=? ORDER BY id').all(id)});}catch(e){res.status(400).json({error:e.message});}});
router.post('/:id/cancel',(req,res)=>{try{const id=toInt(req.params.id,'order ID'),uid=toInt(req.session.userId,'user session');db.transaction(()=>{const o=db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(id,uid);if(!o)throw new Error('Order not found.');if(['shipped','out_for_delivery','delivered','cancelled'].includes(o.status))throw new Error('This order can no longer be cancelled.');for(const i of db.prepare('SELECT product_id,quantity FROM order_items WHERE order_id=?').all(id))db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(toInt(i.quantity,'quantity'),toInt(i.product_id,'product'));db.prepare("UPDATE orders SET status='cancelled',payment_status=CASE WHEN payment_status='paid' THEN 'refund_pending' ELSE payment_status END WHERE id=? AND user_id=?").run(id,uid);db.prepare('INSERT INTO notifications(user_id,title,message,type) VALUES(?,?,?,?)').run(uid,'Order cancelled',`Order #${id} has been cancelled.`,'order');})();res.json({ok:true});}catch(e){res.status(400).json({error:e.message||'Could not cancel order.'});}});
module.exports=router;
