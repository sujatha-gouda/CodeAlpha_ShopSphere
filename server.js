require('./config/env');
const app = require('./app');

const PORT = process.env.PORT || 3000;

if (!process.env.SESSION_SECRET) {
  console.warn(
    'WARNING: SESSION_SECRET is not set in .env — using an insecure default. ' +
    'Copy .env.example to .env and set a real value before deploying.'
  );
}

app.listen(PORT, () => {
  console.log(`Store running at http://localhost:${PORT}`);
});
