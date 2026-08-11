const express = require('express');
const db = require('../db/database');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const router = express.Router();


router.get('/recommendations/:productId', (req,res) => {
  const p = db.prepare('SELECT * FROM products WHERE id=?').get(req.params.productId);
  if (!p) return res.status(404).json({error:'Product not found.'});
  const rows = db.prepare(`SELECT p.*, COALESCE(AVG(r.rating),0) rating, COUNT(r.id) review_count FROM products p LEFT JOIN reviews r ON r.product_id=p.id WHERE p.id != ? AND p.stock > 0 GROUP BY p.id ORDER BY (p.category = ?) DESC, rating DESC, review_count DESC LIMIT 8`).all(p.id,p.category);
  res.json(rows);
});
router.get('/bundle/:productId', (req,res) => {
  const p=db.prepare('SELECT * FROM products WHERE id=?').get(req.params.productId);
  if(!p) return res.status(404).json({error:'Product not found.'});
  const rows=db.prepare(`SELECT p.*, COALESCE(AVG(r.rating),0) rating FROM products p LEFT JOIN reviews r ON r.product_id=p.id WHERE p.id!=? AND p.stock>0 GROUP BY p.id ORDER BY ABS(p.price-?) ASC LIMIT 4`).all(p.id,p.price);
  res.json(rows);
});

router.use('/user', requireAuth);
router.get('/user/notifications', (req,res)=>res.json(db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 30').all(req.session.userId)));
router.put('/user/notifications/:id/read',(req,res)=>{db.prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?').run(req.params.id,req.session.userId);res.json({ok:true});});
router.post('/user/notifications/read-all',(req,res)=>{db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(req.session.userId);res.json({ok:true});});

router.get('/user/addresses',(req,res)=>res.json(db.prepare('SELECT * FROM addresses WHERE user_id=? ORDER BY is_default DESC, id DESC').all(req.session.userId)));
router.post('/user/addresses',(req,res)=>{
  const b=req.body;
  if(!b.full_name||!b.line1) return res.status(400).json({error:'Name and address are required.'});
  const userId=req.session.userId;
  if(b.is_default) db.prepare('UPDATE addresses SET is_default=0 WHERE user_id=?').run(userId);
  const r=db.prepare(`INSERT INTO addresses(user_id,label,full_name,phone,line1,line2,city,state,postal_code,is_default) VALUES(?,?,?,?,?,?,?,?,?,?)`).run(userId,b.label||'Home',b.full_name,b.phone||'',b.line1,b.line2||'',b.city||'',b.state||'',b.postal_code||'',b.is_default?1:0);
  res.status(201).json(db.prepare('SELECT * FROM addresses WHERE id=?').get(r.lastInsertRowid));
});
router.delete('/user/addresses/:id',(req,res)=>{db.prepare('DELETE FROM addresses WHERE id=? AND user_id=?').run(req.params.id,req.session.userId);res.json({ok:true});});

router.get('/user/collections',(req,res)=>{
  const cols=db.prepare('SELECT * FROM wishlist_collections WHERE user_id=? ORDER BY id DESC').all(req.session.userId);
  res.json(cols.map(c=>({...c,products:db.prepare(`SELECT p.* FROM collection_items ci JOIN products p ON p.id=ci.product_id WHERE ci.collection_id=?`).all(c.id)})));
});
router.post('/user/collections',(req,res)=>{const name=String(req.body.name||'').trim();if(!name)return res.status(400).json({error:'Collection name required.'});try{const r=db.prepare('INSERT INTO wishlist_collections(user_id,name) VALUES(?,?)').run(req.session.userId,name.slice(0,80));res.status(201).json(db.prepare('SELECT * FROM wishlist_collections WHERE id=?').get(r.lastInsertRowid));}catch(e){res.status(409).json({error:'Collection already exists.'});}});
router.post('/user/collections/:id/items',(req,res)=>{const c=db.prepare('SELECT id FROM wishlist_collections WHERE id=? AND user_id=?').get(req.params.id,req.session.userId);if(!c)return res.status(404).json({error:'Collection not found.'});try{db.prepare('INSERT INTO collection_items(collection_id,product_id) VALUES(?,?)').run(c.id,req.body.productId);res.status(201).json({ok:true});}catch(e){res.status(409).json({error:'Product already in collection.'});}});
router.delete('/user/collections/:id',(req,res)=>{db.prepare('DELETE FROM wishlist_collections WHERE id=? AND user_id=?').run(req.params.id,req.session.userId);res.json({ok:true});});

router.post('/gift-cards/check',(req,res)=>{const code=String(req.body.code||'').trim().toUpperCase();const card=db.prepare('SELECT code,balance,expires_at,active FROM gift_cards WHERE code=?').get(code);if(!card||!card.active)return res.status(404).json({error:'Invalid gift card.'});if(card.expires_at&&new Date(card.expires_at)<new Date())return res.status(400).json({error:'Gift card expired.'});res.json(card);});

router.post('/coupon/check',(req,res)=>{
  const code=String(req.body.code||'').trim().toUpperCase();
  const subtotal=Number(req.body.subtotal)||0;
  const c=db.prepare('SELECT * FROM coupons WHERE code=? AND active=1').get(code);
  if(!c)return res.status(404).json({error:'Coupon not found.'});
  if(c.expires_at&&new Date(c.expires_at)<new Date())return res.status(400).json({error:'Coupon expired.'});
  if(c.usage_limit!==null&&c.usage_limit!==undefined&&c.used_count>=c.usage_limit)return res.status(400).json({error:'Coupon usage limit reached.'});
  if(subtotal<c.min_order)return res.status(400).json({error:`Minimum order is ₹${c.min_order}.`});
  let discount=c.type==='percent'?subtotal*(c.value/100):c.value;
  if(c.max_discount)discount=Math.min(discount,c.max_discount);
  discount=Math.min(discount,subtotal);
  res.json({code:c.code,discount:Number(discount.toFixed(2)),type:c.type,value:c.value});
});

router.get('/questions/:productId',(req,res)=>res.json(db.prepare(`SELECT q.*,u.name user_name, a.name answered_by_name FROM product_questions q JOIN users u ON u.id=q.user_id LEFT JOIN users a ON a.id=q.answered_by WHERE q.product_id=? ORDER BY q.created_at DESC`).all(req.params.productId)));
router.post('/questions/:productId',requireAuth,(req,res)=>{const question=String(req.body.question||'').trim();if(question.length<5)return res.status(400).json({error:'Question is too short.'});const r=db.prepare('INSERT INTO product_questions(product_id,user_id,question) VALUES(?,?,?)').run(req.params.productId,req.session.userId,question.slice(0,1000));res.status(201).json(db.prepare(`SELECT q.*,u.name user_name FROM product_questions q JOIN users u ON u.id=q.user_id WHERE q.id=?`).get(r.lastInsertRowid));});
router.put('/questions/:id/answer',requireAdmin,(req,res)=>{const answer=String(req.body.answer||'').trim();if(!answer)return res.status(400).json({error:'Answer required.'});db.prepare('UPDATE product_questions SET answer=?,answered_by=?,answered_at=CURRENT_TIMESTAMP WHERE id=?').run(answer,req.session.userId,req.params.id);res.json({ok:true});});

router.get('/admin/analytics',requireAdmin,(req,res)=>{
 const sales=db.prepare(`SELECT COALESCE(SUM(total),0) revenue, COUNT(*) orders FROM orders WHERE status!='cancelled'`).get();
 const users=db.prepare('SELECT COUNT(*) count FROM users').get().count;
 const products=db.prepare('SELECT COUNT(*) count FROM products').get().count;
 const lowStock=db.prepare('SELECT COUNT(*) count FROM products WHERE stock<=10').get().count;
 const top=db.prepare(`SELECT oi.product_name,SUM(oi.quantity) units FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.status!='cancelled' GROUP BY oi.product_id ORDER BY units DESC LIMIT 5`).all();
 const daily=db.prepare(`SELECT substr(created_at,1,10) day,ROUND(SUM(total),2) revenue,COUNT(*) orders FROM orders WHERE status!='cancelled' GROUP BY day ORDER BY day DESC LIMIT 14`).all();
 res.json({sales,users,products,lowStock,top,daily});
});
router.post('/admin/coupons',requireAdmin,(req,res)=>{const b=req.body;try{const r=db.prepare('INSERT INTO coupons(code,type,value,min_order,max_discount,expires_at,usage_limit) VALUES(?,?,?,?,?,?,?)').run(String(b.code).toUpperCase(),b.type||'percent',Number(b.value),Number(b.min_order||0),b.max_discount?Number(b.max_discount):null,b.expires_at||null,b.usage_limit?Number(b.usage_limit):null);res.status(201).json(db.prepare('SELECT * FROM coupons WHERE id=?').get(r.lastInsertRowid));}catch(e){res.status(409).json({error:'Coupon code already exists.'});}});
router.post('/admin/gift-cards',requireAdmin,(req,res)=>{const code=String(req.body.code||'').toUpperCase().trim();const amount=Number(req.body.amount);if(!code||!amount||amount<=0)return res.status(400).json({error:'Code and positive amount required.'});try{const r=db.prepare('INSERT INTO gift_cards(code,initial_balance,balance,expires_at) VALUES(?,?,?,?)').run(code,amount,amount,req.body.expires_at||null);res.status(201).json(db.prepare('SELECT * FROM gift_cards WHERE id=?').get(r.lastInsertRowid));}catch(e){res.status(409).json({error:'Gift card already exists.'});}});
module.exports=router;
