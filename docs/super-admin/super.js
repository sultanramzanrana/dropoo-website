const SUPER_API = 'https://dropoo-super-admin-api.somber-stream.workers.dev';
const SERVICES = ['customer', 'vendor', 'rider', 'admin', 'super-admin'];
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '—').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (paisa) => 'Rs ' + Math.round((paisa || 0) / 100).toLocaleString('en-PK');
async function health() {
  const rows = [];
  for (const s of SERVICES) {
    try {
      const r = await fetch(`https://dropoo-${s}-api.somber-stream.workers.dev/health`);
      const j = await r.json();
      rows.push(`<p class="${r.ok ? 'ok' : 'bad'}">${esc(s)}: ${r.ok ? 'live' : 'down'} · database ${esc(j.database || 'unknown')} · tables ${esc(j.pgTables ?? '—')}</p>`);
    } catch { rows.push(`<p class="bad">${esc(s)}: unreachable</p>`); }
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
function statCards(o) {
  if (!o || o.error) return `<p class="bad">Overview unavailable${o?.error?.message ? ': ' + esc(o.error.message) : ''}.</p>`;
  const cards = [['Orders today', o.ordersToday], ['Live orders', o.liveOrders], ['COD pending', o.codPending],
    ['Delivered', o.delivered], ['Failed / refused', (o.failedRefusedPct ?? 0) + '%'], ['Contribution', money(o.contributionEstimatePaisa)]];
  return '<div class="stat-grid">' + cards.map(([k, v]) => `<div class="stat"><span>${esc(k)}</span><strong>${esc(v ?? '—')}</strong></div>`).join('') + '</div>';
}
function auditList(a) {
  const rows = a?.data;
  if (!Array.isArray(rows)) return '<p class="bad">Audit unavailable.</p>';
  if (!rows.length) return '<p>No audit entries yet.</p>';
  return '<ul class="rows">' + rows.slice(0, 10).map((r) =>
    `<li><strong>${esc(r.action)}</strong><span>${esc(r.entityType)} ${esc(r.entityId)} · ${esc(r.actor)} · ${esc(r.createdAt ? new Date(r.createdAt).toLocaleString() : '')}</span></li>`).join('') + '</ul>';
}
function taxFees(tax, fees) {
  const t = tax?.data?.praRestaurantSalesTax, f = tax?.data?.fbrEcommerceWithholding;
  const c = fees?.rates?.commissionBps, sf = fees?.rates?.serviceFee;
  if (!t && !c) return '<p class="bad">Tax and fee config unavailable.</p>';
  const pct = (bps) => (bps == null ? '—' : (bps / 100) + '%');
  const rows = [
    ['PRA sales tax (COD / cash)', pct(t?.cashOrCodRateBps)],
    ['PRA sales tax (card / wallet / QR)', pct(t?.cardWalletQrRateBps)],
    ['FBR withholding COD (ATL / non-ATL)', pct(f?.codAtlRateBps) + ' / ' + pct(f?.codNonAtlRateBps)],
    ['FBR withholding digital (ATL / non-ATL)', pct(f?.digitalAtlRateBps) + ' / ' + pct(f?.digitalNonAtlRateBps)],
    ['Commission home kitchen / bakery', pct(c?.home_kitchen) + ' / ' + pct(c?.bakery)],
    ['Commission small restaurant / meal plan', pct(c?.small_restaurant) + ' / ' + pct(c?.meal_plan)],
    ['Service fee', sf ? `${pct(sf.bps)} (min ${money(sf.minPaisa)}, max ${money(sf.maxPaisa)})` : '—']];
  return '<ul class="rows">' + rows.map(([k, v]) => `<li><span>${esc(k)}</span><strong>${esc(v)}</strong></li>`).join('') +
    '</ul><p>Changes are admin-only with MSR 4096 approval and an audit log.</p>';
}
async function load() {
  const token = sessionStorage.getItem('dropoo_super_token');
  if (!token) { $('overview').innerHTML = '<p>Sign in first.</p>'; return; }
  $('overview').innerHTML = '<p>Loading…</p>';
  const get = async (path) => {
    try { const r = await fetch(SUPER_API + path, { headers: { Authorization: 'Bearer ' + token } }); return await r.json(); }
    catch { return { error: { message: 'unreachable' } }; }
  };
  const [overview, audit, tax, fees] = await Promise.all([
    get('/api/v1/super/overview'), get('/api/v1/super/audit'), get('/api/v1/super/tax-config'), get('/api/v1/super/fee-rules')]);
  $('overview').innerHTML = '<h3>Counts (live database)</h3>' + statCards(overview) +
    '<h3>Recent audit</h3>' + auditList(audit) + '<h3>Tax and fees</h3>' + taxFees(tax, fees);
}
$('load').onclick = load;
