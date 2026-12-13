/* FRENS chat: you and five AI frens. Each message goes to /api/frens, which fetches live data first and then lets
   the model write the frens' replies from that data only. History lives in this browser (localStorage), nowhere else. */
(function () {
  'use strict';
  var F = window.F, LS = 'frens:chat';
  var log, form, input, sendBtn, stateEl, hist = [], busy = false, aiOn = null;

  function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
  function down() { if (log) log.scrollTop = log.scrollHeight; }
  function save() { try { localStorage.setItem(LS, JSON.stringify(hist.slice(-40))); } catch (e) {} }
  function load() { try { var h = JSON.parse(localStorage.getItem(LS) || '[]'); if (Array.isArray(h)) hist = h.filter(function (m) { return m && m.who && m.text; }).slice(-40); } catch (e) { hist = []; } }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function addMe(text) { log.appendChild(el('<div class="m me">' + F.esc(text) + '</div>')); down(); }
  function addFren(f, text) { var n = el('<div class="m fr" data-f="' + f + '"><i data-av="' + f + '"></i><div class="mb"><b>' + f + '</b><p>' + F.esc(text) + '</p></div></div>'); log.appendChild(n); F.paintAvatars(n); down(); return n; }
  function typing(f) { var n = el('<div class="m fr tp" data-f="' + f + '"><i data-av="' + f + '"></i><div class="mb"><i></i><i></i><i></i></div></div>'); log.appendChild(n); F.paintAvatars(n); down(); return n; }
  function sys(text, cls) { var n = el('<div class="m ' + (cls || 'sys') + ' mono">' + text + '</div>'); log.appendChild(n); down(); return n; }

  // ------------------------------------------------------------ a coin the frens talked about
  function coinCard(t) {
    var chips = (t.checks || []).map(function (c) { return '<span class="' + c.level + '">' + F.esc(c.text) + '</span>'; }).join('');
    var sub = [t.name, t.launchpad, t.created ? F.ago(t.created) + ' old' : null].filter(Boolean).map(F.esc).join(' · ');
    var n = el('<div class="coin">' +
      '<div class="coin-h">' + F.img(t.icon, t.symbol) + '<span style="display:grid;min-width:0"><b>$' + F.esc(t.symbol) + '</b><span>' + sub + '</span></span><span class="v ' + (t.verdict || 'unknown') + '">' + (t.verdict === 'ok' ? 'no red flags' : t.verdict || 'unknown') + '</span></div>' +
      '<div class="coin-g">' +
        '<div><em>price</em><b>' + F.usd(t.price) + '</b></div><div><em>mcap</em><b>' + F.usd(t.mcap) + '</b></div><div><em>liquidity</em><b>' + F.usd(t.liq) + '</b></div><div><em>holders</em><b>' + F.num(t.holders, 0) + '</b></div>' +
        '<div><em>5m</em><b class="' + F.cls(t.ch5m) + '">' + F.pct(t.ch5m) + '</b></div><div><em>1h</em><b class="' + F.cls(t.ch1h) + '">' + F.pct(t.ch1h) + '</b></div><div><em>1h volume</em><b>' + F.usd(t.vol1h) + '</b></div><div><em>organic</em><b>' + (t.organic == null ? '—' : t.organic + '/100') + '</b></div>' +
      '</div>' + (chips ? '<div class="chips">' + chips + '</div>' : '') +
      '<div class="coin-a"><button class="btn xs" type="button" data-draft>draft 0.1 sol buy</button><button class="btn xs ghost" type="button" data-trade>open in trade</button><a class="btn xs ghost" href="https://solscan.io/token/' + t.mint + '" target="_blank" rel="noopener">solscan</a></div></div>');
    n.querySelector('[data-draft]').addEventListener('click', function () { ask('trader, draft a 0.1 sol buy of $' + t.symbol + ' ' + t.mint, { mint: t.mint }); });
    n.querySelector('[data-trade]').addEventListener('click', function () { F.emit('trade:pick', t); });
    log.appendChild(n); down();
  }

  // ------------------------------------------------------------ the trader's draft: a live Jupiter quote you can sign
  function draftCard(tr) {
    var n = el('<div class="draft"><div class="draft-h"><b>draft · ' + tr.side + ' $' + F.esc(tr.symbol) + '</b><span class="v ' + (tr.verdict || 'unknown') + '" style="margin-left:auto">' + (tr.verdict === 'ok' ? 'no red flags' : tr.verdict || 'unknown') + '</span></div>' +
      '<div class="draft-q mono"><div><span>getting a live quote from jupiter…</span><span></span></div></div>' +
      '<div class="coin-a"><button class="btn xs" type="button" data-sign>sign in wallet</button><button class="btn xs ghost" type="button" data-re>refresh quote</button></div>' +
      '<p class="fine mono">a draft is a suggestion. check the coin, the size and the minimum you get before you sign.</p></div>');
    log.appendChild(n); down();
    var q = n.querySelector('.draft-q'), signB = n.querySelector('[data-sign]'), last = null;
    if (tr.side === 'sell') {
      q.innerHTML = '<div><span>sells start from your bag: the trade panel opens in sell mode with this coin. set the amount and get a quote.</span><span></span></div>';
      signB.textContent = 'open trade panel'; signB.addEventListener('click', function () { F.emit('trade:pick', { mint: tr.mint, symbol: tr.symbol, side: 'sell' }); });
      n.querySelector('[data-re]').remove(); return;
    }
    function quote() {
      q.innerHTML = '<div><span>getting a live quote from jupiter…</span><span></span></div>';
      return F.api('quote', { in: F.SOL, out: tr.mint, amount: Math.round(tr.sol * 1e9), slip: 100 }).then(function (j) {
        last = j; var dec = tr.decimals == null ? 6 : tr.decimals;
        var outA = (+j.outAmount) / Math.pow(10, dec), minA = (+j.otherAmountThreshold) / Math.pow(10, dec), imp = (+j.priceImpactPct || 0) * 100;
        var route = (j.routePlan || []).map(function (r) { return r && r.swapInfo && r.swapInfo.label; }).filter(Boolean);
        q.innerHTML = '<div><span>you pay</span><span>' + tr.sol + ' SOL</span></div><div><span>you get (est.)</span><span>' + F.num(outA, 4) + ' $' + F.esc(tr.symbol) + '</span></div>' +
          '<div><span>minimum after 1% slippage</span><span>' + F.num(minA, 4) + '</span></div><div><span>price impact</span><span class="' + (imp > 3 ? 'down' : '') + '">' + imp.toFixed(2) + '%</span></div>' +
          '<div><span>route</span><span>' + F.esc(route.join(' → ') || 'jupiter') + '</span></div><div><span>quoted</span><span>' + F.time() + '</span></div>';
        return j;
      }).catch(function (e) { q.innerHTML = '<div><span>no quote right now: ' + F.esc(e.message) + '</span><span></span></div>'; last = null; });
    }
    quote();
    n.querySelector('[data-re]').addEventListener('click', quote);
    signB.addEventListener('click', function () {
      if (!window.MW || !MW.address) { if (window.MW) MW.picker(); F.toast('connect a wallet to sign'); return; }
      signB.disabled = true; signB.textContent = 'fresh quote…';
      quote().then(function (j) {
        if (!j) throw new Error('no quote');
        signB.textContent = 'building…';
        return F.post('swap', { quote: j, user: MW.address });
      }).then(function (s) {
        signB.textContent = 'check your wallet';
        return MW.signAndSend(MW.unb64(s.tx));
      }).then(function (r) {
        if (r.sig) return r.sig;
        return F.post('send', { tx: r.signed }).then(function (x) { return x.sig; });
      }).then(function (sig) {
        signB.textContent = 'sent ✓';
        var a = el('<a class="btn xs ghost" target="_blank" rel="noopener" href="https://solscan.io/tx/' + sig + '">view on solscan</a>');
        signB.parentNode.appendChild(a); F.toast('sent. watch it land on solscan');
        F.emit('wallet:refresh');
      }).catch(function (e) {
        signB.disabled = false; signB.textContent = 'sign in wallet';
        F.toast(/reject|denied|cancel/i.test(String(e && e.message)) ? 'you said no in the wallet. nothing was sent.' : 'not sent: ' + ((e && e.message) || 'error'));
      });
    });
  }

  // ------------------------------------------------------------ one message, end to end
  function ask(text, opt) {
    text = String(text || '').trim().slice(0, 400);
    if (!text || busy) return Promise.resolve();
    busy = true; sendBtn.disabled = true;
    hist.push({ who: 'you', text: text }); addMe(text); save();
    var tps = [typing('scout')], t2 = setTimeout(function () { tps.push(typing('analyst')); }, 650);
    function clearT() { clearTimeout(t2); tps.forEach(function (t) { t.remove(); }); tps = []; }
    return F.post('chat', { messages: hist.slice(-10).map(function (m) { return { who: m.who, text: m.text }; }), mint: opt && opt.mint }).then(function (r) {
      clearT();
      var D = r.data || {};
      if (r.offline) {
        setAi(false);
        sys('<b>the frens are quiet:</b> ' + F.esc(r.reason || 'the ai did not answer') + ' here is the live data they would read.', 'off');
        (D.coins || []).slice(0, 2).forEach(coinCard);
        if (!(D.coins || []).length && (D.trending || []).length) sys('trending now · ' + D.trending.slice(0, 5).map(function (t) { return '$' + F.esc(t.symbol) + ' <span class="' + F.cls(t.ch5m) + '">' + F.pct(t.ch5m) + '</span>'; }).join(' · '), 'off');
        return;
      }
      if (r.model) setAi(true);
      var chain = Promise.resolve();
      (r.messages || []).forEach(function (m, i) {
        chain = chain.then(function () {
          var tp = typing(m.fren);
          return wait(Math.min(1400, 380 + m.text.length * 9) + (i ? 120 : 0)).then(function () { tp.remove(); addFren(m.fren, m.text); hist.push({ who: m.fren, text: m.text }); });
        });
      });
      return chain.then(function () {
        (D.coins || []).slice(0, 2).forEach(coinCard);
        if (r.trade) draftCard(r.trade);
        if ((D.sources || []).length) sys('sources: ' + D.sources.map(F.esc).join(' · ') + ' · fetched ' + F.time(D.at) + (r.model ? ' · model ' + F.esc(r.model) : ''), 'src');
        save();
      });
    }).catch(function (e) {
      clearT(); sys('the frens could not answer: ' + F.esc(e.message || 'network error'));
    }).then(function () { busy = false; sendBtn.disabled = false; });
  }

  function setAi(on) {
    aiOn = on;
    if (!stateEl) return;
    stateEl.className = 'mono ' + (on ? 'on' : 'off');
    stateEl.textContent = on ? '5 frens · ai on · live data' : '5 frens · ai off on this deploy · live data only';
  }

  F.chat = {
    ask: function (text, opt) { var c = document.getElementById('chat'); if (c) F.scrollTo(c); return ask(text, opt); },
    setAi: setAi
  };

  document.addEventListener('DOMContentLoaded', function () {
    log = document.getElementById('log'); form = document.getElementById('form'); input = document.getElementById('input');
    sendBtn = form && form.querySelector('.send'); stateEl = document.getElementById('appState');
    if (!log || !form) return;
    log.setAttribute('data-lenis-prevent', '');
    load();
    if (hist.length) { sys('earlier in this chat'); hist.forEach(function (m) { if (m.who === 'you') addMe(m.text); else addFren(m.who, m.text); }); }
    else {
      addFren('scout', 'gm fren. ask about any coin: paste a mint, type a $ticker, or ask what\'s moving.');
      addFren('risk', 'i check every coin you bring up for red flags. the trader only drafts when you ask, and you sign.');
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); var t = input.value; input.value = ''; ask(t); });
    document.getElementById('quick').addEventListener('click', function (e) { var b = e.target.closest('[data-q]'); if (b) ask(b.getAttribute('data-q')); });
    document.getElementById('appClear').addEventListener('click', function () { hist = []; save(); log.innerHTML = ''; sys('chat cleared. it only ever lived in this browser.'); });
    // the extension (or a shared link) can open a coin straight in the chat: /?ask=<mint>
    var askQ = new URLSearchParams(location.search).get('ask');
    if (askQ && (F.isMint(askQ) || /^\$?[A-Za-z0-9]{1,12}$/.test(askQ))) setTimeout(function () { F.chat.ask('check this coin: ' + askQ, F.isMint(askQ) ? { mint: askQ } : null); }, 900);
  });
})();
