const BASE = 'http://localhost:3000';
const authUrl = BASE + '/api/auth';
const apiUrl = BASE + '/api/expenses';

function $(id) { return document.getElementById(id); }

function show(msg, type='info') {
  const el = $('messages');
  el.innerText = msg;
  el.className = type;
  setTimeout(()=> { el.innerText=''; el.className=''; }, 4000);
}

function token() { return localStorage.getItem('token'); }

function setAuthState(user, tkn) {
  if (tkn) localStorage.setItem('token', tkn);
  if (user) {
    $('user-name').innerText = user.name || user.email;
    $('app').classList.remove('hidden');
    $('auth-forms').classList.add('hidden');
    loadExpenses();
  } else {
    localStorage.removeItem('token');
    $('app').classList.add('hidden');
    $('auth-forms').classList.remove('hidden');
  }
}

async function register() {
  const name = $('reg-name').value.trim();
  const email = $('reg-email').value.trim();
  const password = $('reg-password').value;
  if (!name || !email || password.length < 6) return show('Please provide name, email and password (min 6)', 'error');
  try {
    const res = await fetch(authUrl + '/register', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ name, email, password}) });
    const j = await res.json();
    if (!res.ok) return show(j.error || (j.errors && j.errors.map(e=>e.msg).join(', ')) || 'Registration failed','error');
    setAuthState(j.user, j.token);
    show('Registered and logged in', 'success');
  } catch (err) { show('Network error','error'); }
}

async function login() {
  const email = $('login-email').value.trim();
  const password = $('login-password').value;
  if (!email || !password) return show('Email and password required', 'error');
  try {
    const res = await fetch(authUrl + '/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ email, password}) });
    const j = await res.json();
    if (!res.ok) return show(j.error || 'Login failed', 'error');
    setAuthState(j.user, j.token);
    show('Signed in', 'success');
  } catch (err) { show('Network error', 'error'); }
}

let currentPage = 1;
let currentLimit = 10;
let currentFilters = {};

async function addExpense() {
  const title = $('title').value.trim();
  const amount = Number($('amount').value);
  const date = $('date').value ? new Date($('date').value).toISOString() : undefined;
  const category = $('category').value;
  const notes = $('notes').value.trim();
  if (!title || !amount) return show('Title and amount required', 'error');
  try {
    const res = await fetch(apiUrl, { method: 'POST', headers: { 'Content-Type':'application/json', 'Authorization': `Bearer ${token()}` }, body: JSON.stringify({ title, amount, date, category, notes}) });
    const j = await res.json();
    if (!res.ok) return show(j.error || 'Failed to add', 'error');
    $('title').value = '';
    $('amount').value = '';
    $('notes').value = '';
    loadExpenses();
  } catch (err) { show('Network error','error'); }
}

async function loadExpenses(page = currentPage) {
  try {
    currentPage = page;
    // build query
    const params = new URLSearchParams();
    params.set('page', String(currentPage));
    params.set('limit', String(currentLimit));
    if (currentFilters.category) params.set('category', currentFilters.category);
    if (currentFilters.from) params.set('from', currentFilters.from);
    if (currentFilters.to) params.set('to', currentFilters.to);

    const res = await fetch(apiUrl + '?' + params.toString(), { headers: { 'Authorization': `Bearer ${token()}` } });
    if (!res.ok) throw new Error('fetch failed');
    const { meta, data } = await res.json();
    const ul = $('expense-list');
    ul.innerHTML = '';
    if (!Array.isArray(data) || data.length === 0) return ul.innerHTML = '<li class="muted">No expenses found</li>';
    data.forEach(e => {
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>${e.title}</strong><br/><small>${e.category || ''} • ${new Date(e.date).toLocaleDateString()}</small></div><div class="right">₹${e.amount.toFixed(2)} <button data-id="${e._id}" class="del">X</button></div>`;
      ul.appendChild(li);
    });
    Array.from(document.querySelectorAll('.del')).forEach(b => b.addEventListener('click', async ev => { const id = ev.target.dataset.id; await deleteExpense(id); }));

    // pagination UI
    $('page-indicator').innerText = `Page ${meta.page} / ${meta.pages || 1} (total ${meta.total})`;
    $('prev-page').disabled = meta.page <= 1;
    $('next-page').disabled = meta.page >= (meta.pages || 1);
  } catch (err) { show('Failed to load expenses — are you signed in and connected to the API?', 'error'); }
}

async function deleteExpense(id) {
  try {
    const res = await fetch(apiUrl + '/' + id, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token()}` } });
    if (!res.ok) return show('Failed to delete', 'error');
    loadExpenses();
  } catch (err) { show('Network error', 'error'); }
}

function logout() { setAuthState(null); show('Signed out','info'); }

// profile & reset helpers
async function fetchProfile() {
  try {
    const res = await fetch(authUrl + '/me', { headers: { Authorization: `Bearer ${token()}` } });
    if (!res.ok) throw new Error('not authenticated');
    const j = await res.json();
    const u = j.user;
    if (u) {
      $('user-name').innerText = u.name || u.email;
      $('profile-name').value = u.name || '';
      $('profile-email').value = u.email || '';
    }
  } catch (err) {
    // token invalid -> sign out
    setAuthState(null);
  }
}

async function saveProfile() {
  const name = $('profile-name').value.trim();
  const email = $('profile-email').value.trim();
  const password = $('profile-password').value;
  try {
    const res = await fetch(authUrl + '/me', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body: JSON.stringify({ name, email, password }) });
    const j = await res.json();
    if (!res.ok) return show(j.error || 'Failed to update profile', 'error');
    $('user-name').innerText = j.user.name || j.user.email;
    show('Profile updated', 'success');
  } catch (err) { show('Network error', 'error'); }
}

async function requestForgot() {
  const email = $('forgot-email').value.trim();
  if (!email) return show('Enter your email', 'error');
  try {
    const res = await fetch(authUrl + '/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
    const j = await res.json();
    show(j.message || 'Requested', 'success');
  } catch (err) { show('Network error', 'error'); }
}

async function doReset() {
  const token_v = $('reset-token').value.trim();
  const pw = $('reset-new-password').value;
  if (!token_v || pw.length < 6) return show('Token and new password required (min 6)', 'error');
  try {
    const res = await fetch(authUrl + '/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token_v, password: pw }) });
    const j = await res.json();
    if (!res.ok) return show(j.error || 'Reset failed', 'error');
    show('Password reset — you can now sign in', 'success');
    // show login form
    $('reset-card').classList.add('hidden');
    $('login-card').classList.remove('hidden');
  } catch (err) { show('Network error', 'error'); }
}

function applyFilters() {
  const dateVal = $('filter-date').value || undefined;
  currentFilters = {
    // single date filter: match exact date (send as from/to same day)
    from: dateVal || undefined,
    to: dateVal || undefined,
    category: $('filter-category').value || undefined
  };
  currentPage = 1;
  loadExpenses();
}

function clearFilters() {
  $('filter-date').value = '';
  $('filter-category').value = '';
  currentFilters = {};
  currentPage = 1;
  loadExpenses();
}

// UI wiring
document.addEventListener('DOMContentLoaded', () => {
  $('login-button').addEventListener('click', login);
  $('register-button').addEventListener('click', register);
  $('add-expense').addEventListener('click', addExpense);
  $('logout').addEventListener('click', e=>{ e.preventDefault(); logout(); });
  $('show-register').addEventListener('click', e=>{ e.preventDefault(); $('login-card').classList.add('hidden'); $('register-card').classList.remove('hidden'); });
  $('show-login').addEventListener('click', e=>{ e.preventDefault(); $('register-card').classList.add('hidden'); $('login-card').classList.remove('hidden'); });

  // forgot/reset UI wiring
  $('show-forgot').addEventListener('click', e=>{ e.preventDefault(); $('login-card').classList.add('hidden'); $('forgot-card').classList.remove('hidden'); });
  $('show-reset').addEventListener('click', e=>{ e.preventDefault(); $('forgot-card').classList.add('hidden'); $('reset-card').classList.remove('hidden'); });
  $('forgot-button').addEventListener('click', requestForgot);
  $('reset-button').addEventListener('click', doReset);

  // profile
  $('show-profile').addEventListener('click', e=>{ e.preventDefault(); $('profile-card').classList.toggle('hidden'); fetchProfile(); });
  $('save-profile').addEventListener('click', saveProfile);

  // pagination and filters
  $('apply-filters').addEventListener('click', applyFilters);
  $('clear-filters').addEventListener('click', clearFilters);
  $('prev-page').addEventListener('click', ()=>{ if (currentPage > 1) loadExpenses(currentPage - 1); });
  $('next-page').addEventListener('click', ()=>{ loadExpenses(currentPage + 1); });

  // if there's a token we should attempt to use it and fetch user info via /api/expenses (or via token payload but keep simple)
  if (token()) {
    // attempt to load expenses which will implicitly confirm token validity
    $('auth-forms').classList.add('hidden');
    $('app').classList.remove('hidden');
    // try to fetch to confirm token / get user data
    fetchProfile();
    loadExpenses(1);
  }
});
