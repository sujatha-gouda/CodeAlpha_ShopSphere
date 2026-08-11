const express = require('express');
const db = require('../db/database');
const { requireAdmin } = require('../middleware/auth');
const { isNonEmptyString } = require('../utils/validate');

const router = express.Router();
router.use(requireAdmin);

// GET /api/admin/products
router.get('/products', (req, res) => {
  const products = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
  res.json(products);
});

// POST /api/admin/products  { name, description, price, image_url, category, stock }
router.post('/products', (req, res) => {
  const { name, description, price, image_url, category, stock } = req.body;

  if (!isNonEmptyString(name, 200)) {
    return res.status(400).json({ error: 'Product name is required.' });
  }
  if (typeof price !== 'number' || price <= 0) {
    return res.status(400).json({ error: 'Price must be a positive number.' });
  }
  if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) {
    return res.status(400).json({ error: 'Stock must be a non-negative whole number.' });
  }

  const result = db
    .prepare(
      `INSERT INTO products (name, description, price, image_url, category, stock)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      name.trim(),
      description || '',
      price,
      image_url || '',
      category || 'Uncategorized',
      stock ?? 100
    );

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(product);
});

// PUT /api/admin/products/:id
router.put('/products/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  const { name, description, price, image_url, category, stock } = req.body;

  if (name !== undefined && !isNonEmptyString(name, 200)) {
    return res.status(400).json({ error: 'Product name cannot be empty.' });
  }
  if (price !== undefined && (typeof price !== 'number' || price <= 0)) {
    return res.status(400).json({ error: 'Price must be a positive number.' });
  }
  if (stock !== undefined && (!Number.isInteger(stock) || stock < 0)) {
    return res.status(400).json({ error: 'Stock must be a non-negative whole number.' });
  }

  db.prepare(
    `UPDATE products SET
       name = ?, description = ?, price = ?, image_url = ?, category = ?, stock = ?
     WHERE id = ?`
  ).run(
    name !== undefined ? name.trim() : existing.name,
    description !== undefined ? description : existing.description,
    price !== undefined ? price : existing.price,
    image_url !== undefined ? image_url : existing.image_url,
    category !== undefined ? category : existing.category,
    stock !== undefined ? stock : existing.stock,
    req.params.id
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// DELETE /api/admin/products/:id
router.delete('/products/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ message: 'Product deleted.' });
});

// GET /api/admin/orders  (every order across every user)
router.get('/orders', (req, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    )
    .all();

  const withItems = orders.map((order) => ({
    ...order,
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id)
  }));

  res.json(withItems);
});

// PUT /api/admin/orders/:id/status  { status }
router.put('/orders/:id/status', (req, res) => {
  const { status } = req.body;
  const validStatuses = ['placed', 'processing', 'shipped', 'delivered', 'cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${validStatuses.join(', ')}` });
  }

  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, req.params.id);
  db.prepare('INSERT INTO notifications(user_id,title,message,type) VALUES(?,?,?,?)').run(existing.user_id, 'Order update', `Order #${existing.id} is now ${status}.`, 'order');
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  res.json(updated);
});

module.exports = router;
