const loginBtn = document.getElementById('login-btn');
const registerBtn = document.getElementById('register-btn');
const msg = document.getElementById('msg');

if (loginBtn) {
  loginBtn.addEventListener('click', async () => {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (res.ok) {
      window.location.href = '/index.html';
    } else {
      msg.textContent = data.error;
      msg.className = 'error-msg';
    }
  });
}

if (registerBtn) {
  registerBtn.addEventListener('click', async () => {
    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await res.json();

    if (res.ok) {
      window.location.href = '/index.html';
    } else {
      msg.textContent = data.error;
      msg.className = 'error-msg';
    }
  });
}
