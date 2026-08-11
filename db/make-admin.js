// Usage: node db/make-admin.js someone@example.com
// Promotes an already-registered user to admin. Run this after they've
// signed up normally through the site — there's no public signup path
// for admin accounts, by design.

const db = require('./database');

const email = process.argv[2];

if (!email) {
  console.error('Usage: node db/make-admin.js <email>');
  process.exit(1);
}

const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

if (!user) {
  console.error(`No user found with email: ${email}`);
  console.error('Register that account on the site first, then run this again.');
  process.exit(1);
}

db.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(user.id);
console.log(`${user.name} (${user.email}) is now an admin.`);
console.log('They need to log out and log back in for the change to take effect.');
