const express = require('express');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const { isPositiveInteger } = require('../utils/validate');

const router = express.Router();
router.use(requireAuth);

function getCart(userId) {
  return db
    .prepare(
      `SELECT c.id AS cart_item_id, c.quantity, p.*
       FROM cart_items c JOIN products p ON p.id = c.product_id
       WHERE c.user_id = ?`
    )
    .all(userId);
}

// GET /api/cart
router.get('/', (req, res) => {
  res.json(getCart(req.session.userId));
});

// POST /api/cart  { productId, quantity }
router.post('/', (req, res) => {
  const { productId, quantity = 1 } = req.body;

  if (!isPositiveInteger(productId)) {
    return res.status(400).json({ error: 'A valid productId is required.' });
  }
  if (!isPositiveInteger(quantity)) {
    return res.status(400).json({ error: 'Quantity must be a positive whole number.' });
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  if (quantity > product.stock) {
    return res.status(400).json({ error: `Only ${product.stock} left in stock.` });
  }

  const existing = db
    .prepare('SELECT * FROM cart_items WHERE user_id = ? AND product_id = ?')
    .get(req.session.userId, productId);

  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = quantity + ? WHERE id = ?').run(
      quantity,
      existing.id
    );
  } else {
    db.prepare(
      'INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)'
    ).run(req.session.userId, productId, quantity);
  }

  res.status(201).json(getCart(req.session.userId));
});

// PUT /api/cart/:cartItemId  { quantity }
router.put('/:cartItemId', (req, res) => {
  const { quantity } = req.body;

  if (!Number.isInteger(quantity)) {
    return res.status(400).json({ error: 'Quantity must be a whole number.' });
  }

  if (quantity <= 0) {
    db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(
      req.params.cartItemId,
      req.session.userId
    );
  } else {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ? AND user_id = ?').run(
      quantity,
      req.params.cartItemId,
      req.session.userId
    );
  }
  res.json(getCart(req.session.userId));
});

// DELETE /api/cart/:cartItemId
router.delete('/:cartItemId', (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(
    req.params.cartItemId,
    req.session.userId
  );
  res.json(getCart(req.session.userId));
});

module.exports = router;
