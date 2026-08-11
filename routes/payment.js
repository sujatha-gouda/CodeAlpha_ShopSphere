const express = require('express');
const crypto = require('crypto');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { calculateCart, createLocalOrder, toMoney } = require('../services/order-service');

const router = express.Router();
let Razorpay = null;
try { Razorpay = require('razorpay'); } catch {}

function configured() {
  return Boolean(Razorpay && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}
function gateway() {
  if (!configured()) throw new Error('Online payments are not configured. Use Cash on Delivery or add Razorpay test keys to .env.');
  return new Razorpay({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET});
}

router.get('/status',(req,res)=>res.json({configured:configured(),keyId:configured()?process.env.RAZORPAY_KEY_ID:null}));

router.post('/create-order', requireAuth, async (req,res)=>{
  try {
    const calc=calculateCart(req.session.userId,req.body?.couponCode,req.body?.giftCardCode);
    if(!configured()) return res.status(503).json({error:'Razorpay is not configured. Add test keys to .env to enable online payments.'});
    const receipt=`ss_${req.session.userId}_${Date.now()}`.slice(0,40);
    const order=await gateway().orders.create({amount:Math.round(calc.total*100),currency:'INR',receipt,notes:{user_id:String(req.session.userId)}});
    res.json({id:order.id,amount:order.amount,currency:order.currency,keyId:process.env.RAZORPAY_KEY_ID});
  }catch(e){console.error('PAYMENT_CREATE_ERROR:',e);res.status(400).json({error:e.message||'Could not start payment.'});}
});

router.post('/verify', requireAuth, (req,res)=>{
  try {
    if(!configured()) return res.status(503).json({error:'Razorpay is not configured.'});
    const {razorpay_order_id,razorpay_payment_id,razorpay_signature,shippingName,shippingAddress,couponCode,giftCardCode}=req.body||{};
    if(!razorpay_order_id||!razorpay_payment_id||!razorpay_signature) return res.status(400).json({error:'Incomplete payment response.'});
    const expected=crypto.createHmac('sha256',process.env.RAZORPAY_KEY_SECRET).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
    const received=String(razorpay_signature);
    const valid=expected.length===received.length && crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(received));
    if(!valid) return res.status(400).json({error:'Payment verification failed. The order was not created.'});
    const id=createLocalOrder({userId:req.session.userId,shippingName,shippingAddress,paymentMethod:req.body.paymentMethod||'card',couponCode,giftCardCode,paymentStatus:'paid',gatewayOrderId:razorpay_order_id,paymentId:razorpay_payment_id});
    const order=db.prepare('SELECT * FROM orders WHERE id=? AND user_id=?').get(id,Number(req.session.userId));
    const items=db.prepare('SELECT * FROM order_items WHERE order_id=? ORDER BY id').all(id);
    res.status(201).json({...order,items});
  }catch(e){console.error('PAYMENT_VERIFY_ERROR:',e.stack||e);res.status(400).json({error:e.message||'Payment verified but order creation failed. Contact support with your payment ID.'});}
});
module.exports=router;
