const db = require('./database');

const count = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;

// Keep product images accurate even when the database was seeded previously.
const imageUpdates = [
  ['Wireless Headphones', 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&auto=format&fit=crop&q=85'],
  ['Mechanical Keyboard', 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=900&auto=format&fit=crop&q=85'],
  ['Running Shoes', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&auto=format&fit=crop&q=85'],
  ['Ceramic Coffee Mug', 'https://images.unsplash.com/photo-1514228742587-72a38f044ba4?w=900&auto=format&fit=crop&q=85'],
  ['Backpack', 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&auto=format&fit=crop&q=85'],
  ['Desk Lamp', 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900&auto=format&fit=crop&q=85'],
  ['Yoga Mat', 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=900&auto=format&fit=crop&q=85'],
  ['Water Bottle', 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900&auto=format&fit=crop&q=85'],
  ['Sunglasses', 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=900&auto=format&fit=crop&q=85'],
  ['Notebook Set', 'https://images.unsplash.com/photo-1517842645767-c639042777db?w=900&auto=format&fit=crop&q=85']
];
const updateImage = db.prepare('UPDATE products SET image_url = ? WHERE name = ?');
const updateImages = db.transaction(rows => { for (const [name, url] of rows) updateImage.run(url, name); });

if (count > 0) {
  updateImages(imageUpdates);
  console.log(`Products already seeded (${count} rows). Updated product images.`);
  process.exit(0);
}

const products = [
  ['Wireless Headphones', 'Over-ear wireless headphones with active noise cancellation, rich sound and all-day comfort.', 2999, 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&auto=format&fit=crop&q=85', 'Electronics', 50],
  ['Mechanical Keyboard', 'Premium mechanical keyboard with tactile switches, RGB lighting and a compact layout.', 4499, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=900&auto=format&fit=crop&q=85', 'Electronics', 40],
  ['Running Shoes', 'Lightweight everyday running shoes with breathable mesh and cushioned support.', 2799, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&auto=format&fit=crop&q=85', 'Apparel', 100],
  ['Ceramic Coffee Mug', 'Minimal 350ml ceramic mug with a comfortable handle for coffee and tea.', 799, 'https://images.unsplash.com/photo-1514228742587-72a38f044ba4?w=900&auto=format&fit=crop&q=85', 'Home', 200],
  ['Backpack', 'Water-resistant 25L everyday backpack with a padded laptop compartment.', 2199, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&auto=format&fit=crop&q=85', 'Apparel', 75],
  ['Desk Lamp', 'Minimal LED desk lamp with adjustable brightness and a warm reading mode.', 1499, 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900&auto=format&fit=crop&q=85', 'Home', 60],
  ['Yoga Mat', 'Non-slip 6mm fitness and yoga mat with comfortable cushioning.', 999, 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=900&auto=format&fit=crop&q=85', 'Fitness', 90],
  ['Water Bottle', 'Insulated stainless-steel 1L bottle that keeps drinks cold or hot for hours.', 899, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900&auto=format&fit=crop&q=85', 'Fitness', 150],
  ['Sunglasses', 'UV400 polarized sunglasses with lightweight everyday frames.', 1299, 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=900&auto=format&fit=crop&q=85', 'Apparel', 80],
  ['Notebook Set', 'Set of 3 premium hardcover ruled notebooks for study, work and journaling.', 599, 'https://images.unsplash.com/photo-1517842645767-c639042777db?w=900&auto=format&fit=crop&q=85', 'Stationery', 120]
];

const insert = db.prepare(`
  INSERT INTO products (name, description, price, image_url, category, stock)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const insertMany = db.transaction((rows) => {
  for (const row of rows) insert.run(...row);
});

insertMany(products);
console.log(`Seeded ${products.length} products.`);
