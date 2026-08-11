
const express = require('express');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', (req,res) => {
  const rows = db.prepare(`
    SELECT p.* FROM wishlists w JOIN products p ON p.id=w.product_id
    WHERE w.user_id=? ORDER BY w.created_at DESC
  `).all(req.session.userId);
  res.json(rows);
});
router.post('/:productId', (req,res) => {
  const pid=Number(req.params.productId);
  if (!db.prepare('SELECT id FROM products WHERE id=?').get(pid))
    return res.status(404).json({error:'Product not found.'});
  const exists=db.prepare('SELECT id FROM wishlists WHERE user_id=? AND product_id=?').get(req.session.userId,pid);
  if (exists) {
    db.prepare('DELETE FROM wishlists WHERE id=?').run(exists.id);
    return res.json({saved:false});
  }
  db.prepare('INSERT INTO wishlists(user_id,product_id) VALUES(?,?)').run(req.session.userId,pid);
  res.status(201).json({saved:true});
});
module.exports=router;
