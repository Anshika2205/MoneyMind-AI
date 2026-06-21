// Global fetch override to support running html files directly via local file:// protocol or other ports
const originalFetch = window.fetch;
window.fetch = function(url, options) {
  if (typeof url === 'string' && url.startsWith('/api/')) {
    url = 'http://localhost:8080' + url;
  }
  return originalFetch(url, options);
};

const MM = {
  KEYS: {
    SESSION: 'mm_session',
  },

  _cache: {
    expenses: [],
    incomes: [],
    budget: { amount: 0 },
    goals: [],
    prefs: { currency: 'INR', dark: false, notifications: true }
  },

  // ----- Storage helpers (for session and basic fallbacks)
  read(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  write(key, val) { localStorage.setItem(key, JSON.stringify(val)); },

  // ----- Auth
  getSession() { return MM.read(MM.KEYS.SESSION, null); },
  setSession(s) { MM.write(MM.KEYS.SESSION, s); },
  clearSession() { localStorage.removeItem(MM.KEYS.SESSION); },
  getToken() {
    const s = MM.getSession();
    return s ? s.token : null;
  },

  requireAuth() {
    const s = MM.getSession();
    if (!s || !s.token) { 
      window.location.href = 'login.html'; 
      return null;
    }
    return s;
  },

  // ----- Data Getters (reading from Bootstrap Cache)
  getExpenses() { return MM._cache.expenses || []; },
  getIncomes() { return MM._cache.incomes || []; },
  getBudget() { return MM._cache.budget || { amount: 0 }; },
  getGoals() { return MM._cache.goals || []; },
  getPrefs() { return MM._cache.prefs || { currency: 'INR', dark: false, notifications: true }; },

  // ----- Data Savers (updating Cache & Syncing to Backend)
  saveExpenses(arr) {
    MM._cache.expenses = arr;
    MM._sync('/api/expenses/sync', arr);
  },
  saveIncomes(arr) {
    MM._cache.incomes = arr;
    MM._sync('/api/incomes/sync', arr);
  },
  saveBudget(b) {
    MM._cache.budget = b;
    MM._sync('/api/budget/sync', b);
  },
  saveGoals(arr) {
    MM._cache.goals = arr;
    MM._sync('/api/goals/sync', arr);
  },
  savePrefs(p) {
    MM._cache.prefs = p;
    MM.applyPrefs();
    MM._sync('/api/prefs/sync', p);
  },

  // ----- Backend Sync Helper
  _sync(url, data) {
    const token = MM.getToken();
    if (!token) return;

    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(data)
    })
    .then(async res => {
      if (!res.ok) {
        if (res.status === 403) {
          const body = await res.json().catch(() => ({}));
          MM.toast(body.error || 'Limit reached. Upgrade to Pro to unlock unlimited storage.', 'error');
          // Reloading the page or local sync is recommended to revert client-side state
          setTimeout(() => { window.location.reload(); }, 1500);
        } else {
          console.error(`Sync failed for ${url}: status ${res.status}`);
        }
      }
    })
    .catch(err => console.error(`Sync error for ${url}:`, err));
  },

  // ----- Formatting
  fmt(n) {
    const p = MM.getPrefs();
    const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };
    const sym = symbols[p.currency] || '₹';
    const v = Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    return `${sym}${v}`;
  },
  todayISO() { return new Date().toISOString().slice(0, 10); },
  monthOf(dateStr) { return (dateStr || '').slice(0, 7); },
  thisMonth() { return new Date().toISOString().slice(0, 7); },

  // ----- Prefs application
  applyPrefs() {
    const p = MM.getPrefs();
    document.body.classList.toggle('dark', !!p.dark);
  },

  // ----- Toast
  toast(msg, type = 'info') {
    let host = document.getElementById('mm-toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'mm-toast-host';
      host.style.cssText = 'position:fixed;top:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:10px;';
      document.body.appendChild(host);
    }
    const t = document.createElement('div');
    const bg = type === 'error' ? '#fee2e2' : type === 'success' ? '#ecfdf5' : '#eff4ff';
    const fg = type === 'error' ? '#991b1b' : type === 'success' ? '#065f46' : '#1d4ed8';
    t.style.cssText = `background:${bg};color:${fg};padding:12px 16px;border-radius:12px;font-size:14px;box-shadow:0 8px 24px rgba(15,23,42,.1);max-width:320px;animation:mmIn .2s ease;`;
    t.textContent = msg;
    host.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  },

  // ----- Sidebar toggle (mobile)
  initSidebar() {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('menuToggle');
    if (toggle && sidebar) toggle.addEventListener('click', () => sidebar.classList.toggle('open'));
    const logout = document.getElementById('logoutBtn');
    if (logout) logout.addEventListener('click', () => { MM.clearSession(); window.location.href = 'login.html'; });
  },

  uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },
};

// ----- Bootstrapping on Page Load -----
MM.initPromise = (async () => {
  const session = MM.getSession();
  // Don't bootstrap on public pages where auth token is not required or available
  const isPublicPage = ['login.html', 'register.html', 'index.html', ''].some(p => 
    window.location.pathname.endsWith(p) || window.location.pathname === '/'
  );

  if (session && session.token) {
    try {
      const res = await fetch('/api/bootstrap', {
        headers: { 'Authorization': `Bearer ${session.token}` }
      });
      if (res.ok) {
        MM._cache = await res.json();
        MM.applyPrefs();
      } else {
        // Token invalid or expired
        MM.clearSession();
        if (!isPublicPage) window.location.href = 'login.html';
      }
    } catch (e) {
      console.error('Failed to bootstrap data from backend:', e);
    }
  } else if (!isPublicPage) {
    window.location.href = 'login.html';
  }
})();

MM.ready = (cb) => {
  MM.initPromise.then(() => {
    try { cb(); } catch (err) { console.error('Error in ready callback:', err); }
  });
};

// Apply default/loaded prefs ASAP
MM.applyPrefs();

// Toggle password fields helper
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.toggle-pwd');
  if (!btn) return;
  const id = btn.dataset.target;
  const inp = document.getElementById(id);
  if (!inp) return;
  inp.type = inp.type === 'password' ? 'text' : 'password';
  btn.querySelector('i').className = inp.type === 'password' ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
});