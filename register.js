document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('name').value.trim();
  const email = document.getElementById('email').value.trim().toLowerCase();
  const password = document.getElementById('password').value;
  const confirm = document.getElementById('confirm').value;
  const terms = document.getElementById('terms').checked;

  ['nameErr', 'emailErr', 'passwordErr', 'confirmErr'].forEach(id => document.getElementById(id).textContent = '');
  let ok = true;

  if (!name || name.length < 2) { document.getElementById('nameErr').textContent = 'Please enter your full name.'; ok = false; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { document.getElementById('emailErr').textContent = 'Enter a valid email.'; ok = false; }
  if (!password || password.length < 6) { document.getElementById('passwordErr').textContent = 'Password must be at least 6 characters.'; ok = false; }
  if (confirm !== password) { document.getElementById('confirmErr').textContent = 'Passwords do not match.'; ok = false; }
  if (!terms) { MM.toast('Please accept the terms.', 'error'); ok = false; }
  if (!ok) return;

  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      document.getElementById('emailErr').textContent = data.error || 'Registration failed.';
      MM.toast(data.error || 'Registration error', 'error');
      return;
    }

    // Save token and session info
    MM.setSession({
      email: data.email,
      name: data.name,
      token: data.token,
      loggedAt: Date.now()
    });

    MM.toast('Account created!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 500);
  } catch (err) {
    console.error('Registration error:', err);
    MM.toast('Server connection failed.', 'error');
  }
});