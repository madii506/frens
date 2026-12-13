/* FRENS core: helpers, the fren faces, the API client, and the live market (Jupiter via our API, pump.fun via PumpPortal). */
(function () {
  'use strict';
  var F = window.F = {};
  var C = F.cfg = window.FRENS_CONFIG || {};
  F.SOL = 'So11111111111111111111111111111111111111112';
  F.reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------- events
  var subs = {};
  F.on = function (ev, fn) { (subs[ev] = subs[ev] || []).push(fn); };
  F.emit = function (ev, d) { (subs[ev] || []).forEach(function (fn) { try { fn(d); } catch (e) { console.error(e); } }); };

  // ---------------------------------------------------------- formatting
  F.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  F.isMint = function (s) { return typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s); };
  F.short = function (s, a, b) { s = String(s || ''); a = a || 4; b = b || 4; return s.length > a + b + 1 ? s.slice(0, a) + '…' + s.slice(-b) : s; };
  F.usd = function (v, d) {
    if (v == null || !isFinite(v)) return '—';
    var a = Math.abs(v);
    if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
    if (a >= 1e4) return '$' + (v / 1e3).toFixed(1) + 'K';
    if (a >= 100) return '$' + Math.round(v).toLocaleString('en-US');
    if (a >= 1) return '$' + v.toFixed(d == null ? 2 : d);
    if (a === 0) return '$0';
    var s = v.toPrecision(3); if (/e/.test(s)) { var p = Math.max(0, -Math.floor(Math.log10(a))) + 2; s = v.toFixed(Math.min(p, 12)); }
    return '$' + s;
  };
  F.pct = function (v) { if (v == null || !isFinite(v)) return '—'; var s = (v > 0 ? '+' : '') + (Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(1)) + '%'; return s; };
  F.cls = function (v) { return v == null ? '' : v > 0 ? 'up' : v < 0 ? 'down' : ''; };
  F.num = function (v, d) { if (v == null || !isFinite(v)) return '—'; return Number(v).toLocaleString('en-US', { maximumFractionDigits: d == null ? 2 : d }); };
  F.time = function (t) { var d = new Date(t || Date.now()); return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
  F.ago = function (t) { if (!t) return ''; var s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? Math.round(s) + 's' : s < 3600 ? Math.round(s / 60) + 'm' : s < 86400 ? Math.round(s / 3600) + 'h' : Math.round(s / 86400) + 'd'; };
  F.img = function (src, alt) { return src ? '<img class="tk" src="' + F.esc(src) + '" alt="' + F.esc(alt || '') + '" loading="lazy" referrerpolicy="no-referrer">' : '<i class="ph"></i>'; };
  // a token logo that fails to load becomes a plain disc (no inline handlers: the CSP forbids them)
  document.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('tk')) { var i = document.createElement('i'); i.className = 'ph'; t.replaceWith(i); } }, true);

  // ---------------------------------------------------------- toast
  var tT = null;
  F.toast = function (msg) { var t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); clearTimeout(tT); tT = setTimeout(function () { t.classList.remove('on'); }, 2600); };
  F.copy = function (s, label) { (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(function () { F.toast((label || 'copied') + ' ✓'); }, function () { F.toast('copy failed: select it by hand'); }); };

  // ---------------------------------------------------------- the frens' faces (line art, white on black)
  var BODY = 'M 70 131 H 131 A 48 48 0 0 0 179 83 V 68 A 48 48 0 0 0 131 20 H 69 A 48 48 0 0 0 21 68 V 112 C 21 128 21 141 18 152 Q 16.5 160 24 157 C 36 151 50 137 70 131 Z';
  var FACES = {
    brand: '<g class="av-e"><ellipse cx="80" cy="69" rx="7" ry="9" fill="currentColor"/><ellipse cx="120" cy="69" rx="7" ry="9" fill="currentColor"/></g><path d="M 82 90 Q 100 106 118 90" fill="none" stroke="currentColor" stroke-width="S" stroke-linecap="round"/>',
    scout: '<g class="av-e"><circle cx="80" cy="68" r="9.5" fill="currentColor"/><circle cx="120" cy="68" r="9.5" fill="currentColor"/></g><ellipse cx="100" cy="98" rx="6.5" ry="8" fill="none" stroke="currentColor" stroke-width="S"/>',
    analyst: '<circle cx="79" cy="70" r="15" fill="none" stroke="currentColor" stroke-width="S"/><circle cx="121" cy="70" r="15" fill="none" stroke="currentColor" stroke-width="S"/><path d="M 94 70 H 106" stroke="currentColor" stroke-width="S"/><g class="av-e"><circle cx="79" cy="70" r="4.8" fill="currentColor"/><circle cx="121" cy="70" r="4.8" fill="currentColor"/></g><path d="M 88 99 Q 100 105 112 99" fill="none" stroke="currentColor" stroke-width="S" stroke-linecap="round"/>',
    risk: '<path d="M 66 52 L 90 59 M 134 52 L 110 59" stroke="currentColor" stroke-width="S" stroke-linecap="round"/><g class="av-e"><circle cx="80" cy="72" r="6.5" fill="currentColor"/><circle cx="120" cy="72" r="6.5" fill="currentColor"/></g><path d="M 87 98 H 113" stroke="currentColor" stroke-width="S" stroke-linecap="round"/>',
    trader: '<path d="M 110 52 L 131 47" stroke="currentColor" stroke-width="S" stroke-linecap="round"/><g class="av-e"><ellipse cx="80" cy="69" rx="7" ry="9" fill="currentColor"/><ellipse cx="120" cy="69" rx="7" ry="9" fill="currentColor"/></g><path d="M 82 94 Q 104 106 121 87" fill="none" stroke="currentColor" stroke-width="S" stroke-linecap="round"/>',
    degen: '<path d="M 72 72 Q 80 61 88 72 M 112 72 Q 120 61 128 72" fill="none" stroke="currentColor" stroke-width="S" stroke-linecap="round"/><path d="M 81 88 H 119 Q 117 112 100 112 Q 83 112 81 88 Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>'
  };
  F.av = function (kind, opt) {
    opt = opt || {}; var s = opt.stroke || 7.5; var face = (FACES[kind] || FACES.brand).replace(/stroke-width="S"/g, 'stroke-width="' + s + '"');
    var shine = opt.shine === false ? '' : '<path d="M 38 66 A 30 30 0 0 1 60 37" fill="none" stroke="currentColor" stroke-width="' + (s * 0.62).toFixed(2) + '" stroke-linecap="round"/>';
    return '<svg viewBox="6 8 188 160" width="100%" height="100%" aria-hidden="true"><path d="' + BODY + '" fill="' + (opt.fill || '#000') + '" stroke="currentColor" stroke-width="' + s + '" stroke-linejoin="round"/>' + shine + '<g class="av-look">' + face + '</g></svg>';
  };
  F.paintAvatars = function (root) {
    (root || document).querySelectorAll('[data-av]:not([data-done])').forEach(function (el) {
      el.innerHTML = F.av(el.getAttribute('data-av'), { stroke: el.closest('.f-av') ? 6 : 8 });
      el.setAttribute('data-done', '1');
      var e = el.querySelector('.av-e'); if (e) e.style.animationDelay = (-Math.random() * 6).toFixed(2) + 's';
    });
  };

  // ---------------------------------------------------------- API
  var BASE = '/api/frens';
  F.api = function (a, params) {
    var q = new URLSearchParams(Object.assign({ a: a }, params || {}));
    return fetch(BASE + '?' + q.toString(), { headers: { accept: 'application/json' } }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ('error ' + r.status)); return j; });
    });
  };
  F.post = function (a, body) {
    return fetch(BASE + '?a=' + a, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || ('error ' + r.status)); return j; });
    });
  };

  // ---------------------------------------------------------- live market (Jupiter, through our API, cached for everyone)
  var M = F.market = { sol: null, trending: [], at: 0, ok: null };
  var mBusy = false;
  function pull() {
    if (mBusy || document.hidden) return; mBusy = true;
    F.api('market').then(function (j) {
      M.sol = j.sol || M.sol; M.trending = (j.trending && j.trending.length) ? j.trending : M.trending; M.at = j.at || Date.now(); M.ok = !!j.ok;
      F.emit('market', M);
    }).catch(function () { M.ok = false; F.emit('market', M); }).then(function () { mBusy = false; });
  }
  F.startMarket = function () { pull(); setInterval(pull, 15000); document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); }); };

  // ---------------------------------------------------------- pump.fun launches (PumpPortal's free stream, straight from your browser)
  var BAD = /(n[i1]gg|f[a@]gg|r[e3]tard|k[i1]ke|ch[i1]nk|tr[a@]nny|cunt|wh[o0]re|rape|hitler|nazi|porn|nsfw|cock|pussy|sex)/i;
  var L = F.launches = { list: [], count: 0, status: 'off', since: Date.now() };
  var ws = null, retry = 0, wsT = null, hideT = null;
  var WSURL = (new URLSearchParams(location.search).get('ws')) || 'wss://pumpportal.fun/api/data';
  function clean(s, n) { return String(s || '').replace(/[^\x20-\x7e]/g, '').trim().slice(0, n || 16); }
  function status(s) { L.status = s; F.emit('launch:status', s); }
  function connect() {
    if (ws || !('WebSocket' in window)) return;
    status('connecting');
    try { ws = new WebSocket(WSURL); } catch (e) { ws = null; return again(); }
    ws.onopen = function () { retry = 0; status('live'); try { ws.send(JSON.stringify({ method: 'subscribeNewToken' })); } catch (e) {} };
    ws.onmessage = function (ev) {
      var d; try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (!d || d.txType !== 'create' || !F.isMint(d.mint)) return;
      var sym = clean(d.symbol, 12), name = clean(d.name, 32);
      if (!sym || BAD.test(sym + ' ' + name)) return;
      var c = { mint: d.mint, symbol: sym, name: name, t: Date.now(), mcapSol: Number(d.marketCapSol) || null, devSol: Number(d.solAmount) || 0 };
      L.count++; L.list.unshift(c); if (L.list.length > 40) L.list.length = 40;
      F.emit('launch', c);
    };
    ws.onclose = function () { ws = null; if (L.status !== 'paused') { status('reconnecting'); again(); } };
    ws.onerror = function () { try { ws.close(); } catch (e) {} };
  }
  function again() { clearTimeout(wsT); wsT = setTimeout(connect, Math.min(30000, 1500 * Math.pow(1.7, retry++))); }
  F.startLaunches = function () {
    connect();
    document.addEventListener('visibilitychange', function () {
      clearTimeout(hideT);
      if (document.hidden) hideT = setTimeout(function () { if (ws) { status('paused'); try { ws.close(); } catch (e) {} ws = null; } }, 90000);
      else if (!ws) connect();
    });
  };
})();
