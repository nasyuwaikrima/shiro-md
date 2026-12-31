// Dashboard Owner Center (M16) — satu halaman HTML self-contained.
// Prinsip UI repo: permukaan solid & flat, kontras jelas, tanpa
// glassmorphism/gradasi/animasi berlebihan. Vanilla JS, tanpa aset
// eksternal (CSP melarang sumber luar). Semua nilai dinamis di-escape.

export function buildDashboard() {
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>SHIRO Owner Center</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0f1115; color: #e6e6e6;
    font: 14px/1.5 system-ui, -apple-system, sans-serif; }
  header { padding: 14px 20px; border-bottom: 1px solid #23262e;
    display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  h1 { font-size: 17px; margin: 0; }
  .sub { color: #9aa3ad; font-size: 12px; }
  main { padding: 16px 20px; display: grid; gap: 14px; }
  section { background: #161920; border: 1px solid #23262e; border-radius: 8px;
    padding: 12px 16px; }
  h2 { font-size: 13px; margin: 0 0 10px; color: #c9d1d9;
    text-transform: uppercase; letter-spacing: .04em; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid #23262e;
    vertical-align: top; }
  th { color: #8b949e; font-weight: 600; white-space: nowrap; }
  tr:last-child td { border-bottom: none; }
  .pill { display: inline-block; padding: 1px 8px; border-radius: 10px;
    font-size: 12px; white-space: nowrap; }
  .ok { background: #1c3527; color: #57d99a; }
  .warn { background: #3a2f16; color: #e8c56a; }
  .bad { background: #3d1f22; color: #f27d88; }
  .mut { background: #23262e; color: #9aa3ad; }
  .muted { color: #8b949e; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  button { background: #21262d; color: #e6e6e6; border: 1px solid #30363d;
    border-radius: 6px; padding: 5px 12px; cursor: pointer; font: inherit; }
  button:hover { background: #2b313b; }
  #err { color: #f27d88; }
  code { font-size: 12px; color: #c9d1d9; }
</style>
</head>
<body>
<header>
  <div>
    <h1>🛡️ SHIRO Owner Center</h1>
    <div class="sub">read-only · data live dari core engine</div>
  </div>
  <div>
    <span class="sub" id="meta">memuat…</span>
    <button id="refresh" type="button">Muat ulang</button>
  </div>
</header>
<main>
  <div id="err"></div>
  <section><h2>Status Bot</h2><div id="status" class="muted">—</div></section>
  <section id="proxySec" hidden><h2>Jalankan Command <span class="sub" style="text-transform:none">— jalur tulis, ter-audit</span></h2>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <input id="cmdText" placeholder=".command argumen…" autocomplete="off" spellcheck="false"
        style="flex:2;min-width:220px;background:#0f1115;border:1px solid #30363d;border-radius:6px;color:#e6e6e6;padding:6px 10px;font:inherit">
      <input id="cmdGroup" placeholder="grup (opsional) 1203639…@g.us" autocomplete="off" spellcheck="false"
        style="flex:1;min-width:180px;background:#0f1115;border:1px solid #30363d;border-radius:6px;color:#e6e6e6;padding:6px 10px;font:inherit">
      <button id="cmdRun" type="button">Eksekusi</button>
    </div>
    <div id="cmdOut" class="muted" style="margin-top:8px;white-space:pre-wrap"></div>
  </section>
  <section><h2>Grup</h2><div id="groups" class="muted">—</div></section>
  <section><h2>Langganan &amp; Order</h2><div id="subs" class="muted">—</div></section>
  <section><h2>Insiden Terbaru</h2><div id="inc" class="muted">—</div></section>
  <section><h2>Analytics 7 Hari</h2><div id="an" class="muted">—</div></section>
</main>
<script>
(function () {
  var q = new URLSearchParams(location.search);
  var token = q.get('token') || sessionStorage.getItem('ocToken') || '';
  if (token) {
    sessionStorage.setItem('ocToken', token);
    // Bersihkan token dari URL (history + address bar).
    history.replaceState(null, '', location.pathname);
  }
  function el(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pill(kind, text) { return '<span class="pill ' + kind + '">' + esc(text) + '</span>'; }
  function pillStatus(s) {
    var map = { active: ['ok', 'aktif'], grace: ['warn', 'grace'], pending: ['mut', 'pending'],
      expired: ['bad', 'expired'], cancelled: ['bad', 'batal'] };
    var m = map[s] || ['mut', s || '?'];
    return pill(m[0], m[1]);
  }
  function short(jid) { return String(jid || '').split('@')[0]; }
  function waktu(ms) {
    if (!ms) return '—';
    try { return new Date(ms).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }); }
    catch (e) { return String(ms); }
  }
  function fmt(n) { return Number(n || 0).toLocaleString('id-ID'); }
  function api(path) {
    return fetch(path, { headers: { authorization: 'Bearer ' + token } })
      .then(function (r) {
        if (!r.ok) throw new Error(path + ' → HTTP ' + r.status);
        return r.json();
      });
  }
  function table(headers, rows) {
    var h = headers.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('');
    var b = rows.map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<table><thead><tr>' + h + '</tr></thead><tbody>' + b + '</tbody></table>';
  }
  function muat() {
    if (!token) {
      el('err').textContent = 'Token tidak ada — buka halaman dengan /?token=<OWNER_CENTER_TOKEN>.';
      return;
    }
    el('err').textContent = '';
    Promise.all([
      api('/api/status'), api('/api/groups'), api('/api/subscriptions'),
      api('/api/incidents?limit=30'), api('/api/analytics?days=7'),
    ]).then(function (res) {
      var st = res[0], gr = res[1], su = res[2], ic = res[3], an = res[4];
      el('meta').textContent = 'v' + (st.version || '?') + ' · node ' + (st.node || '?') +
        ' · up ' + Math.floor(st.uptimeSec / 3600) + 'j ' + Math.floor((st.uptimeSec % 3600) / 60) + 'm';
      el('proxySec').hidden = !(st.proxy && st.proxy.enabled);
      var conn = st.connection || {};
      el('status').innerHTML =
        'Koneksi: ' + pill(conn.state === 'online' ? 'ok' : 'bad', conn.state || '?') +
        ' · reconnect ' + fmt(conn.reconnects) +
        ' · queue diproses ' + fmt((st.queue || {}).processed) +
        ' · drop ' + fmt((st.queue || {}).dropped) +
        ' · memori ' + st.memoryRssMB + ' MB';
      el('groups').innerHTML = gr.groups.length
        ? table(['Grup', 'Tier', 'Proteksi', 'Health', 'Guardian'], gr.groups.map(function (g) {
            var p = g.protections || {};
            var n = (p.antilink ? 1 : 0) + (p.antispam ? 1 : 0) + (p.antiflood ? 1 : 0) +
              (p.mediaControl.length ? 1 : 0) + (p.smartModeration ? 1 : 0);
            var h = g.health
              ? pill(g.health.score >= 75 ? 'ok' : g.health.score >= 50 ? 'warn' : 'bad',
                g.health.score + ' ' + g.health.level)
              : pill('mut', 'no data');
            return ['<code>' + esc(g.shiroId || short(g.id)) + '</code>',
              g.premiumActive ? pill('ok', 'pro') : pill('mut', g.tier || 'free'),
              n + '/5', h,
              (g.guardian || {}).active ? pill('ok', 'aktif') : pill('mut', 'off') +
                ' · mute ' + fmt((g.guardian || {}).mutes) + ' · ban ' + fmt((g.guardian || {}).bans)];
          }))
        : '<span class="muted">Belum ada grup tercatat.</span>';
      el('subs').innerHTML =
        (su.subscriptions.length
          ? table(['Subject', 'Paket', 'Status', 'Kedaluwarsa'], su.subscriptions.map(function (s) {
              return ['<code>' + esc(short(s.subjectId)) + '</code>', esc(s.planId),
                pillStatus(s.status), waktu(s.expiresAt)];
            }))
          : '<span class="muted">Belum ada langganan.</span>') +
        (su.pendingOrders && su.pendingOrders.length
          ? '<div class="muted" style="margin-top:8px">Order pending: ' + su.pendingOrders.length + '</div>'
          : '');
      el('inc').innerHTML = ic.incidents.length
        ? table(['Waktu', 'Tipe', 'Detail', 'Target'], ic.incidents.map(function (i) {
            return ['<span class="muted">' + esc(waktu(i.at)) + '</span>',
              '<code>' + esc(i.type) + '</code>', esc(i.detail || '—'),
              '<code>' + esc(short(i.target)) + '</code>'];
          }))
        : '<span class="muted">Belum ada insiden.</span>';
      el('an').innerHTML = an.groups.length
        ? table(['Grup', 'Pesan', 'Cmd', 'Join/Keluar', 'Insiden', 'Hari aktif'], an.groups.map(function (a) {
            return ['<code>' + esc(short(a.id)) + '</code>',
              '<span class="num">' + fmt(a.messages) + '</span>',
              '<span class="num">' + fmt(a.commands) + '</span>',
              '+' + fmt(a.joins) + ' / -' + fmt(a.leaves),
              '<span class="num">' + fmt(a.incidents) + '</span>',
              a.activeDays + '/' + a.days];
          }))
        : '<span class="muted">Belum ada data analitik (pencatatan sejak bot aktif).</span>';
    }).catch(function (e) {
      el('err').textContent = 'Gagal memuat: ' + e.message;
    });
  }
  el('refresh').addEventListener('click', muat);
  el('cmdRun').addEventListener('click', function () {
    var text = el('cmdText').value.trim();
    var group = el('cmdGroup').value.trim();
    var out = el('cmdOut');
    if (!text) { out.textContent = 'Command kosong.'; return; }
    out.textContent = 'menjalankan…';
    fetch('/api/command', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ text: text, group: group }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
        out.textContent = data.replies && data.replies.length
          ? '✓ dieksekusi (result juga terkirim ke WhatsApp):\n' + data.replies.join('\n---\n')
          : '✓ dieksekusi — hasil terkirim ke WhatsApp.';
      });
    }).catch(function (e) { out.textContent = 'Gagal: ' + e.message; });
  });
  muat();
  setInterval(muat, 30000);
})();
</script>
</body>
</html>`;
}
