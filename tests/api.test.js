// Basic API tests using Node's built-in test runner (node:test) —
// no extra npm packages required. Run with: npm test
//
// Uses a separate SQLite file (db/test.db) so these tests never
// touch your real development data.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

// Point the app at an isolated test database BEFORE requiring it.
const testDbPath = path.join(__dirname, '..', 'db', 'test.db');
for (const ext of ['', '-shm', '-wal']) {
  const f = testDbPath + ext;
  if (fs.existsSync(f)) fs.unlinkSync(f);
}
process.env.DB_PATH = 'db/test.db';
process.env.SESSION_SECRET = 'test-secret';

const app = require('../app');
const db = require('../db/database');

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0); // random free port
  const { port } = server.address();
  baseUrl = `http://localhost:${port}`;

  // seed one product directly so product/cart tests have something to work with
  db.prepare(
    `INSERT INTO products (name, description, price, image_url, category, stock)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run('Test Widget', 'A widget for testing', 9.99, 'https://example.com/x.png', 'Test', 10);
});

test.after(() => {
  server.close();
  for (const ext of ['', '-shm', '-wal']) {
    const f = testDbPath + ext;
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
});

// small helper: extract the session cookie from a response so we
// can reuse it on the next request, like a browser would.
function getCookie(res) {
  const raw = res.headers.get('set-cookie');
  return raw ? raw.split(';')[0] : null;
}

test('GET /api/products returns the seeded product', async () => {
  const res = await fetch(`${baseUrl}/api/products`);
  assert.equal(res.status, 200);
  const products = await res.json();
  assert.ok(Array.isArray(products));
  assert.ok(products.some((p) => p.name === 'Test Widget'));
});

test('GET /api/cart without logging in returns 401', async () => {
  const res = await fetch(`${baseUrl}/api/cart`);
  assert.equal(res.status, 401);
});

test('register -> login -> cart -> checkout full flow', async () => {
  const email = `tester${Date.now()}@example.com`;

  // Register
  const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email, password: 'password123' })
  });
  assert.equal(registerRes.status, 201);
  const cookie = getCookie(registerRes);
  assert.ok(cookie, 'expected a session cookie after registering');

  // Registering the same email again should fail
  const dupeRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email, password: 'password123' })
  });
  assert.equal(dupeRes.status, 409);

  // Add the seeded product to cart
  const productsRes = await fetch(`${baseUrl}/api/products`);
  const [product] = await productsRes.json();

  const addToCartRes = await fetch(`${baseUrl}/api/cart`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ productId: product.id, quantity: 2 })
  });
  assert.equal(addToCartRes.status, 201);

  // Negative/invalid quantity should be rejected
  const badQtyRes = await fetch(`${baseUrl}/api/cart`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ productId: product.id, quantity: -5 })
  });
  assert.equal(badQtyRes.status, 400);

  // Checkout
  const checkoutRes = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ shippingName: 'Test User', shippingAddress: '123 Test St' })
  });
  assert.equal(checkoutRes.status, 201);
  const order = await checkoutRes.json();
  assert.equal(order.items.length, 1);
  assert.equal(order.items[0].quantity, 2);

  // Cart should now be empty
  const cartAfterRes = await fetch(`${baseUrl}/api/cart`, { headers: { Cookie: cookie } });
  const cartAfter = await cartAfterRes.json();
  assert.equal(cartAfter.length, 0);

  // Checking out again with an empty cart should fail
  const emptyCheckoutRes = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ shippingName: 'Test User', shippingAddress: '123 Test St' })
  });
  assert.equal(emptyCheckoutRes.status, 400);
});

test('login with wrong password returns 401', async () => {
  const email = `wrongpass${Date.now()}@example.com`;

  await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email, password: 'correct-password' })
  });

  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'wrong-password' })
  });
  assert.equal(res.status, 401);
});

test('non-admin cannot access admin routes', async () => {
  const email = `regular${Date.now()}@example.com`;

  const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Regular User', email, password: 'password123' })
  });
  const cookie = getCookie(registerRes);

  const res = await fetch(`${baseUrl}/api/admin/products`, { headers: { Cookie: cookie } });
  assert.equal(res.status, 403);
});
