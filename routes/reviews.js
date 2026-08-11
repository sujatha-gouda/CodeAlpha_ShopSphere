
const express = require('express');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

router.get('/product/:productId', (req, res) => {
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.productId);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const summary = db.prepare(`
    SELECT COUNT(*) AS count, COALESCE(AVG(rating),0) AS average,
      SUM(CASE WHEN rating=5 THEN 1 ELSE 0 END) AS five,
      SUM(CASE WHEN rating=4 THEN 1 ELSE 0 END) AS four,
      SUM(CASE WHEN rating=3 THEN 1 ELSE 0 END) AS three,
      SUM(CASE WHEN rating=2 THEN 1 ELSE 0 END) AS two,
      SUM(CASE WHEN rating=1 THEN 1 ELSE 0 END) AS one
    FROM reviews WHERE product_id = ?
  `).get(req.params.productId);

  const reviews = db.prepare(`
    SELECT r.*, u.name AS user_name
    FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.product_id = ? ORDER BY r.created_at DESC
  `).all(req.params.productId).map(r => ({ ...r, photos: JSON.parse(r.photos || '[]') }));

  res.json({ summary, reviews });
});

router.post('/:productId', requireAuth, (req, res) => {
  const productId = Number(req.params.productId);
  const userId = req.session.userId;
  if (!db.prepare('SELECT id FROM products WHERE id = ?').get(productId))
    return res.status(404).json({ error: 'Product not found.' });

  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim();
  const title = String(req.body.title || '').trim().slice(0, 120);
  const photos = Array.isArray(req.body.photos) ? req.body.photos.slice(0,3) : [];

  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
  if (comment.length < 5 || comment.length > 2000)
    return res.status(400).json({ error: 'Review must be 5–2000 characters.' });

  for (const photo of photos) {
    if (typeof photo !== 'string' || !/^data:image\/(jpeg|png|webp|gif);base64,/i.test(photo) || photo.length > 7_000_000)
      return res.status(400).json({ error: 'Each photo must be a JPG, PNG, WEBP or GIF under 5 MB.' });
  }

  if (db.prepare('SELECT id FROM reviews WHERE product_id=? AND user_id=?').get(productId,userId))
    return res.status(409).json({ error: 'You have already reviewed this product.' });

  const purchased = db.prepare(`
    SELECT 1 FROM order_items oi JOIN orders o ON o.id=oi.order_id
    WHERE o.user_id=? AND oi.product_id=? AND o.status!='cancelled' LIMIT 1
  `).get(userId, productId);

  const result=db.prepare(`
    INSERT INTO reviews(product_id,user_id,rating,title,comment,photos,verified_purchase)
    VALUES(?,?,?,?,?,?,?)
  `).run(productId,userId,rating,title,comment,JSON.stringify(photos),purchased?1:0);

  const review=db.prepare(`SELECT r.*,u.name user_name FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.id=?`).get(result.lastInsertRowid);
  review.photos=photos;
  res.status(201).json(review);
});

router.post('/:reviewId/helpful', requireAuth, (req,res) => {
  const review=db.prepare('SELECT id FROM reviews WHERE id=?').get(req.params.reviewId);
  if(!review) return res.status(404).json({error:'Review not found.'});
  try {
    db.prepare('INSERT INTO review_helpful(review_id,user_id) VALUES(?,?)').run(review.id,req.session.userId);
    db.prepare('UPDATE reviews SET helpful_count=helpful_count+1 WHERE id=?').run(review.id);
  } catch (_) { return res.json({helpful:false}); }
  res.json({helpful:true});
});
module.exports=router;
