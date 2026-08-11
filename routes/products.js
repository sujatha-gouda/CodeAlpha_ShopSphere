
const express = require('express');
const db = require('../db/database');
const router = express.Router();

// Advanced catalog filters:
// search, category, minPrice, maxPrice, minRating, stockOnly, sort
router.get('/', (req, res) => {
  const { category, search, minPrice, maxPrice, minRating, stockOnly, sort } = req.query;
  let query = `
    SELECT p.*, COALESCE(AVG(r.rating), 0) AS rating,
           COUNT(r.id) AS review_count
    FROM products p
    LEFT JOIN reviews r ON r.product_id = p.id
    WHERE 1=1
  `;
  const params = [];

  if (category && category !== 'All') { query += ' AND p.category = ?'; params.push(category); }
  if (search) { query += ' AND (p.name LIKE ? OR p.description LIKE ? OR p.category LIKE ?)'; const q=`%${search}%`; params.push(q,q,q); }
  if (minPrice !== undefined && minPrice !== '') { query += ' AND p.price >= ?'; params.push(Number(minPrice)); }
  if (maxPrice !== undefined && maxPrice !== '') { query += ' AND p.price <= ?'; params.push(Number(maxPrice)); }
  if (stockOnly === 'true') query += ' AND p.stock > 0';

  query += ' GROUP BY p.id';
  if (minRating) { query += ' HAVING COALESCE(AVG(r.rating),0) >= ?'; params.push(Number(minRating)); }

  const order = {
    newest: 'p.id DESC',
    price_low: 'p.price ASC',
    price_high: 'p.price DESC',
    rating: 'rating DESC, review_count DESC',
    popular: 'review_count DESC, rating DESC',
    name: 'p.name COLLATE NOCASE ASC'
  }[sort] || 'p.id DESC';
  query += ` ORDER BY ${order}`;

  const products = db.prepare(query).all(...params);
  res.json(products);
});

router.get('/:id', (req, res) => {
  const product = db.prepare(`
    SELECT p.*, COALESCE(AVG(r.rating),0) AS rating, COUNT(r.id) AS review_count
    FROM products p LEFT JOIN reviews r ON r.product_id=p.id
    WHERE p.id=? GROUP BY p.id
  `).get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  res.json(product);
});

module.exports = router;
