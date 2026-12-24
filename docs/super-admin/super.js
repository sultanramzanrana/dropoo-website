const SUPER_API = 'https://dropoo-super-admin-api.somber-stream.workers.dev';
const SERVICES = ['customer', 'vendor', 'rider', 'admin', 'super-admin'];
const $ = (id) => document.getElementById(id);
async function health() {
  const rows = [];
  for (const s of SERVICES) {
    try {
      const r = await fetch(`https://dropoo-${s}-api.somber-stream.workers.dev/health`);
      const j = await r.json();
      rows.push(`<p class="${r.ok ? 'ok' : 'bad'}">${s}: ${r.ok ? 'live' : 'down'} · database ${j.database || 'unknown'} · tables ${j.pgTables ?? '—'}</p>`);
    } catch { rows.push(`<p class="bad">${s}: unreachable</p>`); }
  }
  $('health').innerHTML = rows.join('');
}
health();
$('login').onclick = async () => {
  $('msg').textContent = 'Signing in…';
  try {
    const r = await fetch(SUPER_API + '/api/v1/admin/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: $('email').value, password: $('password').value }) });
    const j = await r.json();
    if (!r.ok || !j.accessToken) throw new Error(j.error?.message || 'Login failed.');
    sessionStorage.setItem('dropoo_super_token', j.accessToken);
    $('password').value = '';
    $('msg').textContent = 'Signed in as Super Admin.';
    load();
  } catch (e) { $('msg').textContent = e.message; }
};
async function load() {
  const token = sessionStorage.getItem('dropoo_super_token');
  if (!token) { $('overview').textContent = 'Sign in first.'; return; }
  const out = {};
  for (const [name, path] of [['overview', '/api/v1/super/overview'], ['audit', '/api/v1/super/audit'], ['tax', '/api/v1/super/tax-config'], ['fees', '/api/v1/super/fee-rules']]) {
    try {
      const r = await fetch(SUPER_API + path, { headers: { Authorization: 'Bearer ' + token } });
      out[name] = await r.json();
    } catch (e) { out[name] = { error: String(e) }; }
  }
  $('overview').textContent = JSON.stringify(out, null, 2);
}
$('load').onclick = load;
