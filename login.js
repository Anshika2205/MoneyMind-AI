document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim().toLowerCase();
  const password = document.getElementById('password').value;
  const remember = document.getElementById('remember').checked;
  let ok = true;

  document.getElementById('emailErr').textContent = '';
  document.getElementById('passwordErr').textContent = '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    document.getElementById('emailErr').textContent = 'Enter a valid email.';
    ok = false;
  }
  if (!password || password.length < 6) {
    document.getElementById('passwordErr').textContent = 'Password must be at least 6 characters.';
    ok = false;
  }
  if (!ok) return;

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      document.getElementById('passwordErr').textContent = data.error || 'Invalid email or password.';
      MM.toast(data.error || 'Invalid credentials', 'error');
      return;
    }

    // Save token and session info
    MM.setSession({
      email: data.email,
      name: data.name,
      token: data.token,
      loggedAt: Date.now(),
      remember
    });

    MM.toast('Welcome back!', 'success');
    setTimeout(() => { window.location.href = 'dashboard.html'; }, 400);
  } catch (err) {
    console.error('Login error:', err);
    MM.toast('Server connection failed.', 'error');
  }
});

// Pre-fill demo helper is now handled by setting placeholders or let backend handle it,
// but since demo user registration was checked on startup in previous code,
// we can seed it or just keep placeholder text.
(function seedDemo() {
  const emailInp = document.getElementById('email');
  const pwdInp = document.getElementById('password');
  if (emailInp && pwdInp) {
    emailInp.placeholder = 'demo@moneymind.ai';
    pwdInp.placeholder = 'demo123';
  }
})();