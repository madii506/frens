/* FRENS page: smooth scroll, the thread that types itself in, the members rail, the pinned "how it works",
   the live market board, the trade panel, the wallet, the token cards and the extension builder. */
(function () {
  'use strict';
  var F = window.F, C = F.cfg, lenis = null, hasGsap = !!(window.gsap && window.ScrollTrigger);
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var NAVH = 64;
  var INTRO = document.documentElement.classList.contains('intro-on');   // gate.js decided the intro plays (intro.js runs it)

  // ------------------------------------------------------------ smooth scroll + anchors
  F.scrollTo = function (t) {
    var el = typeof t === 'string' ? $(t) : t; if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -(NAVH + 12), duration: 1.25 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (NAVH + 12), behavior: F.reduced ? 'auto' : 'smooth' });
  };
  function initScroll() {
    if (hasGsap) gsap.registerPlugin(ScrollTrigger);
    if (!F.reduced && window.Lenis) {
      lenis = new Lenis({ duration: 1.1, smoothWheel: true, wheelMultiplier: 1 }); F.lenis = lenis;
      if (hasGsap) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(function (t) { lenis.raf(t * 1000); }); gsap.ticker.lagSmoothing(0); }
      else (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })();
      if (INTRO) {   // the page holds still under the intro, then scrolls again
        lenis.stop();
        var free = function () { lenis.start(); };
        document.addEventListener('frens:intro-done', free); setTimeout(free, 9500);
      }
    }
    if (INTRO) { try { history.scrollRestoration = 'manual'; } catch (e) {} window.scrollTo(0, 0); }
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]'); if (!a) return;
      var id = a.getAttribute('href'); if (id.length < 2) return;
      var t = $(id); if (!t) return;
      e.preventDefault(); sheet(false); F.scrollTo(t);
      try { history.replaceState(null, '', id); } catch (er) {}
    });
  }

  // ------------------------------------------------------------ nav
  function sheet(open) {
    var s = $('#sheet'), b = $('#burger'); if (!s) return;
    if (open == null) open = s.hidden;
    s.hidden = !open; b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function initNav() {
    var nav = $('#nav');
    var onS = function () { nav.classList.toggle('solid', window.scrollY > 24); };
    window.addEventListener('scroll', onS, { passive: true }); onS();
    $('#burger').addEventListener('click', function () { sheet(); });
    $('#sheet').addEventListener('click', function (e) { if (e.target.closest('a')) sheet(false); });
    var links = $$('.links a[href^="#"]');
    if (hasGsap) links.forEach(function (a) {
      var t = $(a.getAttribute('href')); if (!t) return;
      ScrollTrigger.create({ trigger: t, start: 'top 50%', end: 'bottom 50%', onToggle: function (s) { if (s.isActive) { links.forEach(function (x) { x.classList.remove('on'); }); a.classList.add('on'); } else a.classList.remove('on'); } });
    });
  }

  // ------------------------------------------------------------ hero: words rise, strip fades in
  function splitWords(h) {
    var out = [];
    Array.prototype.slice.call(h.childNodes).forEach(function (n) {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(function (w) { if (!w) return; out.push(/^\s+$/.test(w) ? w : '<span class="w"><span>' + F.esc(w) + '</span></span>'); });
      else out.push('<span class="w"><span>' + n.outerHTML + '</span></span>');
    });
    h.innerHTML = out.join('');
  }
  function initHero() {
    var h = $('[data-split]'); if (!h) return;
    if (F.reduced || !hasGsap) return;
    splitWords(h);
    // built paused (the from-states apply now, so nothing flashes under the intro); it plays when the hero is revealed
    var tl = gsap.timeline({ id: 'hero', paused: true, defaults: { ease: 'power4.out' } });
    tl.from('.h-xl .w>span', { yPercent: 115, rotate: 4, duration: 1.15, stagger: .055 }, .08)
      .from('.lead', { y: 24, autoAlpha: 0, duration: .9 }, .5)
      .from('.cta .btn', { y: 18, autoAlpha: 0, duration: .8, stagger: .08 }, .66)
      .from('.strip .cell', { y: 20, autoAlpha: 0, duration: .8, stagger: .1 }, .8)
      .from('.scroll-cue', { autoAlpha: 0, duration: .8 }, 1.15);
    gsap.set('.cta .btn', { transition: 'none' });   // their hover transitions would drag behind the entrance
    // safety net: whatever interrupts the entrance (a slow first frame, a refresh), the hero always ends fully visible
    var settle = function () { gsap.set('.lead,.cta .btn,.strip .cell,.scroll-cue,.h-xl .w>span', { clearProps: 'opacity,visibility,transform,transition' }); };
    tl.eventCallback('onComplete', settle);
    var started = false;
    var go = function () { if (started) return; started = true; tl.play(0); setTimeout(function () { if (tl.progress() < 1) tl.progress(1); settle(); }, 3200); };
    if (INTRO && !window.__frensReveal) { document.addEventListener('frens:reveal', go); setTimeout(go, 9500); } else go();
    gsap.to('.hero-in', { yPercent: -10, autoAlpha: .25, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }

  // ------------------------------------------------------------ the frens look at your cursor (mouse and trackpad only)
  function initLook() {
    if (F.reduced || !window.matchMedia || !matchMedia('(hover: hover) and (pointer: fine)').matches || !('IntersectionObserver' in window)) return;
    var on = new Set(), px = innerWidth / 2, py = innerHeight / 3, pend = false;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) on.add(e.target); else on.delete(e.target); }); });
    var watch = function () { $$('[data-av][data-done]').forEach(function (el) { if (el.__look) return; var g = el.querySelector('.av-look'); if (!g) return; el.__look = g; io.observe(el); }); };
    var paint = F.paintAvatars; F.paintAvatars = function (r) { paint(r); watch(); };
    watch();
    var tick = function () {
      pend = false;
      on.forEach(function (el) {
        var r = el.getBoundingClientRect(), dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 220);
        el.__look.style.transform = 'translate(' + (dx / d * 9 * k).toFixed(2) + 'px,' + (dy / d * 6.5 * k).toFixed(2) + 'px)';
      });
    };
    window.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; if (!pend) { pend = true; requestAnimationFrame(tick); } }, { passive: true });
  }

  // ------------------------------------------------------------ the thread: each section is a message that types itself in
  var KIDS = '.card,.fren,.tr,.rr,.sr,.nevers>div,.road .col,.faq details,.tcard,.pcard,.facts li,.board-main,.board-side,.swap,.t-info,.app';
  function initThread() {
    var secs = $$('.thread .msg, .thread .how');
    if (F.reduced || !hasGsap) return;
    secs.forEach(function (sec) {
      var bub = sec.querySelector('.bubble, .how-pin'); if (!bub) return;
      var ty = document.createElement('div'); ty.className = 'typing'; ty.setAttribute('aria-hidden', 'true'); ty.innerHTML = '<i></i><i></i><i></i>';
      var by = sec.querySelector('.by'); sec.insertBefore(ty, by ? by.nextSibling : sec.firstChild);   // after the header: the pin may have wrapped the bubble
      gsap.set(bub, { autoAlpha: 0, y: 46 }); gsap.set(ty, { autoAlpha: 0, scale: .8, transformOrigin: 'left center' });
      var kids = $$(KIDS, bub).slice(0, 24);
      ScrollTrigger.create({ trigger: sec, start: 'top 86%', once: true, onEnter: function () {
        var tl = gsap.timeline();
        tl.to(ty, { autoAlpha: 1, scale: 1, duration: .25, ease: 'back.out(2)' })
          .to(ty, { autoAlpha: 0, scale: .9, duration: .2, ease: 'power2.in' }, '+=.45')
          .to(bub, { autoAlpha: 1, y: 0, duration: .9, ease: 'power4.out', clearProps: 'transform' }, '-=.1');
        if (kids.length) tl.from(kids, { y: 26, autoAlpha: 0, duration: .7, stagger: .045, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }, '-=.6');
        // safety net, as in the hero: the section always ends fully visible
        setTimeout(function () { if (tl.progress() < 1) tl.progress(1); gsap.set([bub].concat(kids), { clearProps: 'opacity,visibility,transform' }); }, 2600);
      } });
    });
    // the speaker in the members rail follows the section on screen
    var lis = $$('#members li');
    function speak(f) { lis.forEach(function (li) { var on = li.getAttribute('data-m') === f; li.classList.toggle('speak', on); var st = li.querySelector('.st'); if (st) st.textContent = on ? (f === 'you' ? 'typing' : 'speaking') : (li.classList.contains('me') ? 'here' : 'watching'); }); }
    secs.forEach(function (sec) { ScrollTrigger.create({ trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: function (s) { if (s.isActive) speak(sec.getAttribute('data-by')); } }); });
    // the frens tilt toward the cursor
    $$('.fren').forEach(function (c) {
      c.addEventListener('mousemove', function (e) { var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; gsap.to(c, { rotateY: x * 8, rotateX: -y * 8, transformPerspective: 800, duration: .4, ease: 'power2.out' }); });
      c.addEventListener('mouseleave', function () { gsap.to(c, { rotateY: 0, rotateX: 0, duration: .6, ease: 'power3.out' }); });
    });
  }

  // ------------------------------------------------------------ how it works: pinned, the example chat plays as you scroll
  function initHow() {
    var steps = $$('#steps li'), mm = $$('#miniLog .mm'), p = $('#miniP'), logEl = $('#miniLog'), cur = -1;
    function set(i) {
      if (i === cur) return; cur = i;
      steps.forEach(function (li, k) { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
      mm.forEach(function (m) { m.classList.toggle('show', +m.getAttribute('data-at') <= i); });
      if (p) p.textContent = 'step ' + (i + 1) + ' / 6';
    }
    if (!hasGsap || F.reduced) { set(5); return; }
    set(0);
    var wide = window.matchMedia('(min-width: 900px)').matches;
    ScrollTrigger.create({ trigger: '#howPin', start: wide ? 'top ' + (NAVH + 24) + 'px' : 'top 70%', end: wide ? '+=1700' : 'bottom 30%', pin: wide, scrub: wide ? .4 : false,
      onUpdate: function (s) { set(Math.min(5, Math.floor(s.progress * 6.2))); }, onLeave: function () { set(5); } });
    void logEl;
  }

  // ------------------------------------------------------------ live market: marquee, hero strip, the board
  var lastMq = 0;
  function marquee(M) {
    var tr = $('#mq'); if (!tr || !M.trending.length) return;
    if (Date.now() - lastMq < 60000 && tr.children.length > 1) return; lastMq = Date.now();
    var items = M.trending.slice(0, 16).map(function (t) { return '<span class="mq-it">' + F.img(t.icon, t.symbol) + '<b>$' + F.esc(t.symbol) + '</b><span>' + F.usd(t.price) + '</span><span class="' + F.cls(t.ch5m) + '">' + F.pct(t.ch5m) + '</span></span>'; }).join('');
    tr.innerHTML = items + items;
    tr.classList.remove('run'); void tr.offsetWidth;
    tr.style.setProperty('--d', Math.max(30, tr.scrollWidth / 2 / 70) + 's'); tr.classList.add('run');
  }
  function heroStrip(M) {
    if (M.sol && M.sol.price != null) { $('#hSol').textContent = F.usd(M.sol.price); var c = $('#hSolCh'); c.textContent = F.pct(M.sol.ch24h) + ' 24h'; c.className = 'mono ' + F.cls(M.sol.ch24h); }
    var t = M.trending[0];
    if (t) { $('#hHot').textContent = '$' + t.symbol; var h = $('#hHotCh'); h.textContent = F.pct(t.ch5m) + ' 5m'; h.className = 'mono ' + F.cls(t.ch5m); }
  }
  var prevPx = {};
  function board(M) {
    var tb = $('#trend'), at = $('#trAt');
    if (!M.trending.length) { if (M.ok === false) { $('#trEmpty').textContent = 'jupiter did not answer just now. trying again in 15 seconds.'; at.textContent = 'jupiter · retrying'; } return; }
    at.textContent = 'jupiter · updated ' + F.time(M.at);
    var rows = M.trending.slice(0, 12).map(function (t, i) {
      var v = t.verdict || 'unknown';
      return '<div class="tr" role="row" data-mint="' + t.mint + '"><span class="rk">' + (i + 1) + '</span><span class="nm">' + F.img(t.icon, t.symbol) + '<span><b>$' + F.esc(t.symbol) + '</b><em>' + F.esc(t.name) + '</em></span></span>' +
        '<span>' + F.usd(t.price) + '</span><span class="' + F.cls(t.ch5m) + '">' + F.pct(t.ch5m) + '</span><span class="' + F.cls(t.ch1h) + '">' + F.pct(t.ch1h) + '</span><span>' + F.usd(t.mcap) + '</span><span>' + F.usd(t.liq) + '</span>' +
        '<span><span class="v ' + v + '">' + (v === 'ok' ? 'clear' : v) + '</span></span><span><button class="ask" type="button" data-ask="' + t.mint + '" data-sym="' + F.esc(t.symbol) + '">ask</button></span></div>';
    }).join('');
    tb.innerHTML = '<div class="tr th mono" role="row"><span>#</span><span>coin</span><span>price</span><span>5m</span><span>1h</span><span>mcap</span><span>liq</span><span>risk</span><span></span></div>' + rows;
    M.trending.slice(0, 12).forEach(function (t) { if (prevPx[t.mint] != null && prevPx[t.mint] !== t.price) { var r = tb.querySelector('[data-mint="' + t.mint + '"]'); if (r) r.classList.add('flash'); } prevPx[t.mint] = t.price; });
    pickers(M);
  }
  function launches() {
    var box = $('#launches'), cnt = $('#lnCount'), st = $('#lnSt'), hl = $('#hLaunch'), hw = $('#hWs');
    F.on('launch:status', function (s) { var txt = s === 'live' ? 'live' : s; st.textContent = 'pumpportal · ' + txt; hw.textContent = 'pumpportal · ' + txt; });
    F.on('launch', function (c) {
      var e = box.querySelector('.empty'); if (e) e.remove();
      var n = document.createElement('div'); n.className = 'ln';
      n.innerHTML = '<time>' + F.time(c.t) + '</time><span><b>$' + F.esc(c.symbol) + '</b><em>' + F.esc(c.name) + (c.mcapSol ? ' · mcap ' + F.num(c.mcapSol, 1) + ' SOL' : '') + '</em></span><button class="ask" type="button" data-ask="' + c.mint + '" data-sym="' + F.esc(c.symbol) + '">ask</button>';
      box.insertBefore(n, box.firstChild);
      while (box.children.length > 12) box.removeChild(box.lastChild);
      cnt.textContent = F.launches.count; hl.textContent = F.launches.count;
      if (hasGsap && !F.reduced) gsap.fromTo(hl, { scale: 1.12 }, { scale: 1, duration: .4, ease: 'power2.out' });
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ask]'); if (!b) return;
      var m = b.getAttribute('data-ask'), s = b.getAttribute('data-sym');
      F.chat.ask('check $' + s + ' ' + m, { mint: m });
    });
  }

  // ------------------------------------------------------------ health of the sources (and whether the AI is on)
  function health() {
    F.api('health').then(function (h) {
      var el = $('#health');
      el.innerHTML = (h.upstreams || []).map(function (u) { return '<span class="' + (u.ok ? 'ok' : 'no') + '">' + F.esc(u.name) + (u.ok ? ' · ' + u.ms + ' ms' : ' · down') + '</span>'; }).join('') +
        '<span class="' + (h.ai ? 'ok' : 'no') + '">ai gateway · ' + (h.ai ? 'connected' : 'not connected on this deploy') + '</span><span>checked ' + F.time(h.at) + '</span>';
      F.chat.setAi(!!h.ai);
    }).catch(function () { $('#health').innerHTML = '<span class="no">the frens api did not answer</span>'; });
  }

  // ------------------------------------------------------------ trade panel
  var out = null, slip = 100, lastQ = null, dir = 'buy', bagData = null;
  function pickers(M) {
    var box = $('#swPick'); if (!box || box.getAttribute('data-n') === String(M.at)) return;
    box.setAttribute('data-n', String(M.at));
    box.innerHTML = M.trending.slice(0, 6).map(function (t) { return '<button type="button" data-pick="' + t.mint + '">' + F.img(t.icon, t.symbol) + '$' + F.esc(t.symbol) + '</button>'; }).join('');
  }
  function setOut(t) {
    out = t || null; lastQ = null;
    $('#swSym').textContent = t ? '$' + t.symbol : '—';
    if (dir === 'sell') $('#swUnit').textContent = t ? '$' + t.symbol : 'coins';
    $('#swQ').innerHTML = '<p class="mono empty">' + (t ? 'ready: get a quote for $' + F.esc(t.symbol) + '.' : 'pick a coin and get a quote. quotes are live from Jupiter.') + '</p>';
    signLabel();
  }
  function signLabel() {
    var b = $('#swSign');
    if (!window.MW || !MW.address) { b.disabled = false; b.textContent = 'connect wallet to sign'; return; }
    b.disabled = !lastQ; b.textContent = lastQ ? 'sign swap' : 'get a quote first';
  }
  function resolve(q) {
    q = String(q || '').trim(); if (!q) return setOut(null);
    if (!(F.isMint(q) || /^\$?[A-Za-z0-9]{1,12}$/.test(q))) { $('#swSym').textContent = '?'; return; }
    $('#swSym').textContent = '…';
    F.api('token', { q: q }).then(setOut, function () { $('#swSym').textContent = 'not found'; out = null; });
  }
  function setDir(d) {
    dir = d; lastQ = null;
    $$('.sw-dir [data-dir]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-dir') === d); });
    $('#swAmtLab').textContent = d === 'buy' ? 'you pay' : 'you sell';
    $('#swUnit').textContent = d === 'buy' ? 'SOL' : (out ? '$' + out.symbol : 'coins');
    $('#swMax').hidden = d === 'buy';
    if (d === 'sell') $('#swAmt').value = '';
    else if (!$('#swAmt').value) $('#swAmt').value = '0.1';
    $('#swQ').innerHTML = '<p class="mono empty">' + (d === 'sell' ? 'pick a coin from your bag (or paste it), set how many to sell, get a quote.' : 'pick a coin and get a quote. quotes are live from Jupiter.') + '</p>';
    signLabel();
  }
  function quoteNow() {
    var amt = parseFloat(String($('#swAmt').value).replace(',', '.'));
    if (!out) { F.toast('pick a coin first'); return Promise.resolve(null); }
    if (dir === 'buy' && (!(amt > 0) || amt > 50)) { F.toast('enter an amount between 0 and 50 SOL'); return Promise.resolve(null); }
    if (dir === 'sell' && !(amt > 0)) { F.toast('enter how many $' + out.symbol + ' to sell'); return Promise.resolve(null); }
    var dec = out.decimals == null ? 6 : out.decimals, q = $('#swQ'); q.innerHTML = '<p class="mono empty">asking jupiter…</p>';
    var params = dir === 'buy' ? { in: F.SOL, out: out.mint, amount: Math.round(amt * 1e9), slip: slip } : { in: out.mint, out: F.SOL, amount: BigInt(Math.round(amt * 1e6)) * BigInt(Math.pow(10, Math.max(0, dec - 6))) + '', slip: slip };
    if (dir === 'sell' && dec < 6) params.amount = String(Math.round(amt * Math.pow(10, dec)));
    return F.api('quote', params).then(function (j) {
      lastQ = j;
      var o = dir === 'buy' ? (+j.outAmount) / Math.pow(10, dec) : (+j.outAmount) / 1e9, mn = dir === 'buy' ? (+j.otherAmountThreshold) / Math.pow(10, dec) : (+j.otherAmountThreshold) / 1e9, imp = (+j.priceImpactPct || 0) * 100;
      var route = (j.routePlan || []).map(function (r) { return r && r.swapInfo && r.swapInfo.label; }).filter(Boolean);
      var payTxt = dir === 'buy' ? amt + ' SOL' : F.num(amt, 4) + ' $' + F.esc(out.symbol), getTxt = dir === 'buy' ? F.num(o, 4) + ' $' + F.esc(out.symbol) : F.num(o, 5) + ' SOL';
      q.innerHTML = '<div><span>you pay</span><span>' + payTxt + '</span></div><div><span>you get (est.)</span><span>' + getTxt + '</span></div>' +
        '<div><span>minimum after ' + (slip / 100) + '% slippage</span><span>' + F.num(mn, dir === 'buy' ? 4 : 5) + '</span></div><div><span>price impact</span><span class="' + (imp > 3 ? 'down' : '') + '">' + imp.toFixed(2) + '%</span></div>' +
        '<div><span>route</span><span>' + F.esc(route.join(' → ') || 'jupiter') + '</span></div><div><span>risk</span><span><span class="v ' + (out.verdict || 'unknown') + '">' + (out.verdict === 'ok' ? 'no red flags' : out.verdict || 'unknown') + '</span></span></div>';
      signLabel(); return j;
    }).catch(function (e) { lastQ = null; q.innerHTML = '<p class="mono empty">no quote: ' + F.esc(e.message) + '</p>'; signLabel(); return null; });
  }
  function initTrade() {
    $('#swOut').addEventListener('input', debounce(function () { resolve($('#swOut').value); }, 450));
    $('#swPick').addEventListener('click', function (e) { var b = e.target.closest('[data-pick]'); if (!b) return; var t = F.market.trending.find(function (x) { return x.mint === b.getAttribute('data-pick'); }); if (t) { $('#swOut').value = '$' + t.symbol; setOut(t); } });
    $$('.sw-slip [data-slip]').forEach(function (b) { b.addEventListener('click', function () { $$('.sw-slip [data-slip]').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); slip = +b.getAttribute('data-slip'); if (lastQ) quoteNow(); }); });
    $('#swap').addEventListener('submit', function (e) { e.preventDefault(); quoteNow(); });
    $$('.sw-dir [data-dir]').forEach(function (b) { b.addEventListener('click', function () { setDir(b.getAttribute('data-dir')); }); });
    $('#swMax').addEventListener('click', function () { var h = bagData && out && bagData.tokens.find(function (t) { return t.mint === out.mint; }); if (h) $('#swAmt').value = String(h.amount); else F.toast(MW.address ? 'you hold none of this coin' : 'connect a wallet to see your bag'); });
    $('#bagList').addEventListener('click', function (e) { var r = e.target.closest('[data-sell]'); if (!r) return; setDir('sell'); $('#swOut').value = r.getAttribute('data-sym') ? '$' + r.getAttribute('data-sym') : r.getAttribute('data-sell'); resolve(r.getAttribute('data-sell')); $('#swAmt').value = r.getAttribute('data-amt'); });
    $('#swSign').addEventListener('click', function () {
      if (!window.MW || !MW.address) { if (window.MW) MW.picker(); return; }
      var b = $('#swSign'), msg = $('#swMsg'); b.disabled = true; b.textContent = 'fresh quote…';
      quoteNow().then(function (j) { if (!j) throw new Error('no quote'); b.textContent = 'building…'; return F.post('swap', { quote: j, user: MW.address }); })
        .then(function (s) { b.textContent = 'check your wallet'; return MW.signAndSend(MW.unb64(s.tx)); })
        .then(function (r) { return r.sig ? r.sig : F.post('send', { tx: r.signed }).then(function (x) { return x.sig; }); })
        .then(function (sig) { msg.innerHTML = 'sent ✓ <a href="https://solscan.io/tx/' + sig + '" target="_blank" rel="noopener" style="text-decoration:underline">view on solscan</a>'; F.toast('sent'); signLabel(); bag(); })
        .catch(function (e) { signLabel(); F.toast(/reject|denied|cancel/i.test(String(e && e.message)) ? 'you said no in the wallet. nothing was sent.' : 'not sent: ' + ((e && e.message) || 'error')); });
    });
    F.on('trade:pick', function (t) { setDir(t.side === 'sell' ? 'sell' : 'buy'); $('#swOut').value = t.symbol ? '$' + t.symbol : t.mint; if (t.decimals != null && t.price !== undefined) setOut(t); else resolve(t.mint); F.scrollTo('#trade'); });
  }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  // ------------------------------------------------------------ wallet: button, menu, bag
  function bag() {
    if (!window.MW || !MW.address) { $('#bag').hidden = true; return; }
    $('#bag').hidden = false; $('#bagList').innerHTML = '<p class="empty mono">reading your wallet…</p>';
    F.api('wallet', { addr: MW.address }).then(function (w) {
      bagData = w;
      var rows = '<div class="bag-row"><i class="ph"></i><b>SOL</b><span>' + F.num(w.sol, 4) + ' · ' + F.usd(w.solUsd) + '</span></div>' +
        w.tokens.slice(0, 8).map(function (t) { return '<div class="bag-row sel" title="sell this" data-sell="' + t.mint + '" data-sym="' + F.esc(t.symbol || '') + '" data-amt="' + t.amount + '">' + F.img(t.icon, t.symbol) + '<b>' + (t.symbol ? '$' + F.esc(t.symbol) : F.short(t.mint)) + '</b><span>' + F.num(t.amount, 2) + ' · ' + F.usd(t.usd) + '</span></div>'; }).join('');
      $('#bagList').innerHTML = rows + '<div class="bag-tot"><span>total</span><span>' + F.usd(w.total) + '</span></div>';
      $('#bagAt').textContent = 'jupiter · ' + F.time(w.at);
    }).catch(function (e) { $('#bagList').innerHTML = '<p class="empty mono">could not read the wallet: ' + F.esc(e.message) + '</p>'; });
  }
  function walletUi() {
    var btn = $('#walletBtn'), lab = btn.querySelector('.wl');
    function paint() { var a = window.MW && MW.address; btn.classList.toggle('on', !!a); lab.textContent = a ? F.short(a, 4, 4) : 'connect'; signLabel(); bag(); }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!MW.address) return MW.picker();
      var m = $('.wmenu'); if (m) { m.remove(); return; }
      m = document.createElement('div'); m.className = 'wmenu';
      m.innerHTML = '<p>' + F.esc(MW.name || 'wallet') + ' · ' + F.esc(MW.address) + '</p><button type="button" data-k="copy">copy address</button><a href="https://solscan.io/account/' + MW.address + '" target="_blank" rel="noopener">view on solscan</a><button type="button" data-k="bag">show my bag</button><button type="button" data-k="out">disconnect</button>';
      document.body.appendChild(m);
      m.addEventListener('click', function (ev) { var k = ev.target.getAttribute('data-k'); if (k === 'copy') F.copy(MW.address, 'address copied'); if (k === 'bag') F.scrollTo('#trade'); if (k === 'out') MW.disconnect(); m.remove(); });
    });
    document.addEventListener('click', function (e) { var m = $('.wmenu'); if (m && !e.target.closest('.wmenu')) m.remove(); });
    $$('[data-connect]').forEach(function (b) { b.addEventListener('click', function () { if (MW.address) F.scrollTo('#trade'); else MW.picker(); }); });
    MW.on(paint); F.on('wallet:refresh', bag); paint();
  }

  // ------------------------------------------------------------ $FRENS cards
  function token() {
    if (C.ca && F.isMint(C.ca)) {
      $('#caTxt').textContent = C.ca; var cp = $('#caCopy'); cp.hidden = false; cp.addEventListener('click', function () { F.copy(C.ca, 'CA copied'); });
      var p = $('#pumpLink'); p.hidden = false; p.href = 'https://pump.fun/coin/' + C.ca;
    }
    if (C.buildWallet && F.isMint(C.buildWallet)) {
      $('#bwTxt').textContent = C.buildWallet;
      var read = function () { F.api('wallet', { addr: C.buildWallet }).then(function (w) { $('#bwBal').textContent = F.num(w.sol, 3) + ' SOL · ' + F.usd(w.total) + ' total · ' + F.time(w.at); }).catch(function () { $('#bwBal').textContent = 'balance unavailable right now'; }); };
      read(); setInterval(read, 60000);
    }
    if (C.x && /^https:\/\//.test(C.x)) { var x = $('#xLink'); x.hidden = false; x.href = C.x; }
  }

  // ------------------------------------------------------------ the extension, built for this site on download
  var CRC = (function () { var t = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = f.data, crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0, true); h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x5A21, true);
      h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0, true); c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x5A21, true);
      c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint16(30, 0, true); c.setUint16(32, 0, true);
      c.setUint16(34, 0, true); c.setUint16(36, 0, true); c.setUint32(38, 0, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (s, p) { return s + p.length; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: 'application/zip' });
  }
  function buildExtension() {
    var site = location.origin, enc = new TextEncoder();
    var manifest = { manifest_version: 3, name: 'FRENS', version: '0.1.0', description: 'Ask the frens about the coin on this page.',
      action: { default_popup: 'popup.html', default_title: 'Ask the frens', default_icon: { 16: 'icon16.png', 48: 'icon48.png', 128: 'icon128.png' } },
      icons: { 16: 'icon16.png', 48: 'icon48.png', 128: 'icon128.png' }, permissions: ['activeTab'] };
    var popup = '<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;width:300px;background:#000;color:#fff;font:14px/1.45 system-ui,sans-serif}main{padding:16px}h1{font-size:18px;margin:0 0 6px;letter-spacing:-.02em}p{margin:0 0 12px;color:#aaa;font-size:13px}code{display:block;font:12px ui-monospace,monospace;word-break:break-all;color:#F7D9A8;margin:0 0 12px}a{display:block;text-align:center;background:#fff;color:#000;border-radius:999px;padding:10px;font-weight:600;text-decoration:none;margin-top:8px}a.g{background:transparent;color:#fff;box-shadow:inset 0 0 0 1.5px #444}</style></head><body><main><h1>frens</h1><p id="s">looking for a coin on this page…</p><code id="m" hidden></code><a id="ask" href="#" hidden>ask the frens</a><a class="g" id="open" href="#">open frens</a></main><script src="popup.js"></script></body></html>';
    var js = "var SITE=" + JSON.stringify(site) + ";\n" +
      "var RX=[/pump\\.fun\\/(?:coin\\/)?([1-9A-HJ-NP-Za-km-z]{32,44})/,/dexscreener\\.com\\/solana\\/([1-9A-HJ-NP-Za-km-z]{32,44})/,/jup\\.ag\\/(?:swap\\/[^-]+-|tokens\\/)([1-9A-HJ-NP-Za-km-z]{32,44})/,/solscan\\.io\\/token\\/([1-9A-HJ-NP-Za-km-z]{32,44})/,/birdeye\\.so\\/token\\/([1-9A-HJ-NP-Za-km-z]{32,44})/,/gmgn\\.ai\\/sol\\/token\\/(?:[^_/]+_)?([1-9A-HJ-NP-Za-km-z]{32,44})/,/axiom\\.trade\\/meme\\/([1-9A-HJ-NP-Za-km-z]{32,44})/,/[?&](?:mint|token|address)=([1-9A-HJ-NP-Za-km-z]{32,44})/];\n" +
      "document.getElementById('open').href=SITE+'/#chat';document.getElementById('open').target='_blank';\n" +
      "chrome.tabs.query({active:true,currentWindow:true},function(t){var u=(t&&t[0]&&t[0].url)||'',m=null;for(var i=0;i<RX.length&&!m;i++){var x=u.match(RX[i]);if(x)m=x[1];}\n" +
      "var s=document.getElementById('s');if(!m){s.textContent='no coin found on this page. open a coin on pump.fun, dexscreener, jupiter, solscan or birdeye.';return;}\n" +
      "s.textContent='found this coin:';var c=document.getElementById('m');c.hidden=false;c.textContent=m;var a=document.getElementById('ask');a.hidden=false;a.href=SITE+'/?ask='+m+'#chat';a.target='_blank';});\n";
    var icons = [16, 48, 128];
    return Promise.all(icons.map(function (s) { return fetch('/assets/img/ext-' + s + '.png').then(function (r) { if (!r.ok) throw new Error('icon missing'); return r.arrayBuffer(); }); })).then(function (bufs) {
      var files = [{ name: 'manifest.json', data: enc.encode(JSON.stringify(manifest, null, 2)) }, { name: 'popup.html', data: enc.encode(popup) }, { name: 'popup.js', data: enc.encode(js) }]
        .concat(icons.map(function (s, i) { return { name: 'icon' + s + '.png', data: new Uint8Array(bufs[i]) }; }));
      var url = URL.createObjectURL(zip(files)), a = document.createElement('a');
      a.href = url; a.download = 'frens-extension.zip'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      F.toast('frens-extension.zip downloaded. unzip it, then load it unpacked');
    }).catch(function (e) { F.toast('could not build it: ' + e.message); });
  }

  // ------------------------------------------------------------ go
  document.addEventListener('DOMContentLoaded', function () {
    // each part starts on its own: one failing part never takes the others down
    var run = function (name, fn) { try { fn(); } catch (e) { console.error('[frens] ' + name + ':', e); } };
    run('avatars', function () { F.paintAvatars(); }); run('look', initLook);
    run('scroll', initScroll); run('hero', initHero);
    run('how', initHow); run('thread', initThread); run('nav', initNav);   // the pin first, so later triggers measure with its spacer
    F.on('market', function (M) { run('marquee', function () { marquee(M); }); run('strip', function () { heroStrip(M); }); run('board', function () { board(M); }); });
    run('market', F.startMarket); run('launches', launches); run('stream', F.startLaunches); run('health', health);
    run('trade', initTrade); run('token', token);
    if (window.MW) run('wallet', walletUi);
    run('extension', function () { $('#extBtn').addEventListener('click', buildExtension); });
    window.addEventListener('load', function () { if (hasGsap) ScrollTrigger.refresh(); });
    // live content (the board, launches, the chat) changes the page height: re-measure the scroll triggers when it settles
    if (hasGsap && 'ResizeObserver' in window) {
      var lastH = 0, rT = null, th = $('.thread');
      new ResizeObserver(function () { var h = th.offsetHeight; if (Math.abs(h - lastH) < 4) return; lastH = h; clearTimeout(rT); rT = setTimeout(function () { ScrollTrigger.refresh(); }, 350); }).observe(th);
    }
  });
})();
