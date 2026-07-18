// Thin wrapper around fetch() that attaches the JWT and normalizes errors.
const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('pulse_token');
}

function setToken(token) {
  localStorage.setItem('pulse_token', token);
}

function clearToken() {
  localStorage.removeItem('pulse_token');
  localStorage.removeItem('pulse_user');
}

function getStoredUser() {
  const raw = localStorage.getItem('pulse_user');
  return raw ? JSON.parse(raw) : null;
}

function setStoredUser(user) {
  localStorage.setItem('pulse_user', JSON.stringify(user));
}

async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  if (res.status === 204) return null;

  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

// Redirects to the login page if there's no token. Call at the top of protected pages.
function requireAuthOrRedirect() {
  if (!getToken()) {
    window.location.href = '/index.html';
    return false;
  }
  return true;
}

function timeAgo(dateString) {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  const units = [
    ['y', 31536000], ['mo', 2592000], ['d', 86400], ['h', 3600], ['m', 60]
  ];
  for (const [label, secs] of units) {
    const val = Math.floor(seconds / secs);
    if (val >= 1) return `${val}${label}`;
  }
  return 'just now';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function initials(displayName) {
  return displayName
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function avatarHtml(user, size = 38) {
  const color = user.avatarColor || '#8AFFC1';
  return `<div class="avatar" style="width:${size}px;height:${size}px;background:${color};font-size:${size * 0.4}px">${initials(user.displayName || user.username)}</div>`;
}
