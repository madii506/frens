/* FRENS intro. No words: on black the fren draws itself, blinks and types; the crew pops in around it; then everyone
   flies into the logo while the silk ribbon sweeps in and the headline rises. About 4 s, once per visit (gate.js decides).
   Any click, key, wheel or touch fast-forwards it, and a fail-safe always hands the page back. */
(function () {
  'use strict';
  var d = document.documentElement, box = document.getElementById('intro'), F = window.F || {};
  var revealed = false, finished = false, tl = null, safety = 0, navEls = [], brandI = null, idle = [];

  // the hand-off: app.js plays the hero entrance and ribbon.js sweeps the silk in on this event
  function reveal() {
    if (revealed) return; revealed = true; window.__frensReveal = performance.now();
    try { document.dispatchEvent(new CustomEvent('frens:reveal')); } catch (e) {}
  }
  function navIn() {
    if (navIn.done || !window.gsap || !navEls.length) return; navIn.done = true;
    gsap.set(navEls, { transition: 'none' });   // the buttons' own CSS transitions would drag behind the tween
    gsap.fromTo(navEls, { autoAlpha: 0, y: -10 }, { autoAlpha: 1, y: 0, duration: .55, stagger: .045, ease: 'power3.out', overwrite: true,
      onComplete: function () { gsap.set(navEls, { clearProps: 'opacity,visibility,transform,transition' }); } });
  }
  function finish() {
    if (finished) return; finished = true; clearTimeout(safety); reveal(); unlisten();
    try { sessionStorage.setItem('frens:intro', '1'); } catch (e) {}
    if (tl) tl.kill();
    idle.forEach(function (t) { t.kill(); });
    if (brandI) brandI.style.visibility = '';
    navIn();
    d.classList.remove('intro-on');
    if (box && box.parentNode) box.parentNode.removeChild(box);
    try { document.dispatchEvent(new CustomEvent('frens:intro-done')); } catch (e) {}
  }

  // input fast-forwards the intro and never scrolls the page underneath it
  var KEYS = { ' ': 1, Spacebar: 1, ArrowDown: 1, ArrowUp: 1, PageDown: 1, PageUp: 1, Home: 1, End: 1 };
  var fast = false;
  function hurry(e) {
    if (e) { if (e.type === 'keydown') { if (KEYS[e.key]) e.preventDefault(); } else if (e.cancelable && e.type !== 'pointerdown') e.preventDefault(); }
    fast = true; if (tl && tl.timeScale() < 4) tl.timeScale(4.5);
  }
  var EV = [['wheel', window], ['touchmove', window], ['keydown', window], ['pointerdown', box]];
  function listen() { EV.forEach(function (x) { if (x[1]) x[1].addEventListener(x[0], hurry, { passive: false }); }); }
  function unlisten() { EV.forEach(function (x) { if (x[1]) x[1].removeEventListener(x[0], hurry, { passive: false }); }); }

  if (!box) { reveal(); return; }
  if (!d.classList.contains('intro-on')) { if (box.parentNode) box.parentNode.removeChild(box); reveal(); return; }
  if (!window.gsap || typeof F.av !== 'function') { finish(); return; }
  box.style.animation = 'none';                 // the CSS fail-safe is only for when this file never runs
  safety = setTimeout(finish, 9000);
  listen();

  // one fren: the same line art as the site, at any size; its eyes get their own class so the idle blink leaves them alone
  function fren(kind, size, stroke) {
    var el = document.createElement('div'); el.className = 'in-f';
    el.style.width = size + 'px'; el.style.height = (size * 160 / 188).toFixed(1) + 'px';
    el.innerHTML = F.av(kind, { stroke: stroke });
    var e = el.querySelector('.av-e'); if (e) e.setAttribute('class', 'in-eyes');
    box.appendChild(el); return el;
  }
  // a line that draws itself: dash = its whole length, hidden until its turn
  function prep(p) { if (!p) return; p.setAttribute('pathLength', '1'); p.style.strokeDasharray = '1 1'; p.style.strokeDashoffset = '1'; p.style.opacity = '0'; }

  function build() {
    if (finished) return;
    box.classList.add('go');
    var W = innerWidth, H = innerHeight, portrait = H > W * 1.15;
    var S = Math.round(Math.min(W * 0.42, H * 0.36, 380)), SH = S * 160 / 188, cx = W / 2, cy = H * 0.47;
    var m = Math.round(S * 0.46), mh = m * 160 / 188;
    var kx = Math.min(1, (W / 2 - 12 - m / 2) / (1.12 * S)), ky = portrait ? 1.22 : 1;

    brandI = document.querySelector('.nav .brand i');
    navEls = Array.prototype.slice.call(document.querySelectorAll('.nav .brand b, .nav .links a, .nav .nav-r > *'));
    if (brandI) brandI.style.visibility = 'hidden';
    gsap.set(navEls, { autoAlpha: 0 });
    var R = brandI ? brandI.getBoundingClientRect() : { left: 20, top: 19, width: 30, height: 26 };
    var T = { x: R.left + R.width / 2, y: R.top + R.height / 2, k: R.width / S };

    // ---- the fren, drawn by a pen of light
    var main = fren('brand', S, 6.5), paths = main.querySelectorAll('svg > path'), body = paths[0], shine = paths[1];
    var look = main.querySelector('.av-look'), eyes = main.querySelector('.in-eyes'), mouth = look && look.querySelector('path');
    gsap.set(main, { x: cx - S / 2, y: cy - SH / 2 });
    body.setAttribute('stroke-linecap', 'round');
    prep(body); prep(shine); prep(mouth);
    gsap.set(eyes, { scale: 0, transformOrigin: '50% 50%' });
    var pen = document.createElement('i'); pen.className = 'in-pen'; box.appendChild(pen);
    var L = body.getTotalLength(), k = S / 188, ox = cx - S / 2, oy = cy - SH / 2, ink = { f: 0 };
    var penAt = function (f) { var p = body.getPointAtLength(L * f); pen.style.transform = 'translate(' + (ox + (p.x - 6) * k).toFixed(1) + 'px,' + (oy + (p.y - 8) * k).toFixed(1) + 'px)'; };
    penAt(0);

    // ---- "typing…"
    var bw = Math.round(S * 0.36), bh = Math.round(S * 0.165);
    var bub = document.createElement('div'); bub.className = 'in-bub'; bub.innerHTML = '<i></i><i></i><i></i>';
    bub.style.width = bw + 'px'; bub.style.height = bh + 'px'; bub.style.boxShadow = 'inset 0 0 0 ' + Math.max(2, S * .009).toFixed(1) + 'px #fff';
    box.appendChild(bub);
    gsap.set(bub, { x: cx + S * 0.36, y: cy - SH / 2 - bh * 1.1, scale: 0, transformOrigin: '0% 100%' });

    // ---- the crew
    var CREW = [['analyst', -0.98, -0.62, -9], ['scout', 1.0, -0.6, 8], ['risk', -1.12, 0.4, 7], ['trader', 1.1, 0.44, -7], ['degen', 0.04, 1.0, 4]];
    var crew = CREW.map(function (c) {
      var el = fren(c[0], m, 8.5), ps = el.querySelectorAll('svg > path');
      gsap.set(el, { x: cx + c[1] * S * kx - m / 2, y: cy + c[2] * S * ky - mh / 2, scale: 0, rotation: c[3] * 3 });
      prep(ps[0]);
      var face = [el.querySelector('.av-look'), ps[1]];
      gsap.set(face, { opacity: 0 });
      return { el: el, body: ps[0], face: face, eyes: el.querySelector('.in-eyes'), r: c[3] };
    });

    var TG = 2.74, TF = TG + .5;   // the crew gathers into the fren, then the fren flies to the logo
    tl = gsap.timeline({ onComplete: finish });
    // 1 · a pen of light draws the fren, then its face
    tl.set([body, pen], { opacity: 1 }, .25)
      .to(ink, { f: 1, duration: .88, ease: 'power1.inOut', onUpdate: function () { body.style.strokeDashoffset = String(1 - ink.f); penAt(ink.f); } }, .25)
      .to(pen, { opacity: 0, duration: .22 }, 1.08)
      .set(body, { strokeDasharray: 'none' }, 1.14)
      .set(shine, { opacity: 1 }, .98).fromTo(shine, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .3, ease: 'power2.out' }, .98)
      .to(eyes, { scale: 1, duration: .42, ease: 'back.out(3)' }, 1.02)
      .set(mouth, { opacity: 1 }, 1.12).fromTo(mouth, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .3, ease: 'power2.out' }, 1.12)
      .call(function () { idle.push(gsap.to(main.firstChild, { y: -5, duration: 1.1, yoyo: true, repeat: -1, ease: 'sine.inOut' })); }, null, 1.2)
    // 2 · it blinks and starts typing
      .to(bub, { scale: 1, duration: .36, ease: 'back.out(2.4)' }, 1.32)
      .to(bub.children, { y: -bh * .17, duration: .2, ease: 'sine.inOut', stagger: .1, yoyo: true, repeat: 1 }, 1.42)
      .to(eyes, { scaleY: .1, duration: .07, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 1.58)
      .to(bub, { scale: 0, duration: .22, ease: 'back.in(2)' }, 1.98);

    // 3 · the crew pops in around it
    crew.forEach(function (o, i) {
      var t = 1.98 + i * .07;
      tl.to(o.el, { scale: 1, rotation: o.r, duration: .58, ease: 'back.out(2.1)' }, t)
        .set(o.body, { opacity: 1 }, t)
        .fromTo(o.body, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .42, ease: 'power2.out' }, t)
        .set(o.body, { strokeDasharray: 'none' }, t + .44)
        .to(o.face, { opacity: 1, duration: .28 }, t + .14)
        .call(function () { idle.push(gsap.to(o.el.firstChild, { y: -4, duration: .9 + i * .12, yoyo: true, repeat: -1, ease: 'sine.inOut' })); }, null, t + .58);
    });
    // the fren is happy to see them; then everyone blinks at once
    tl.to(main.firstChild, { scaleX: 1.07, scaleY: .94, duration: .12, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 2.02)
      .to([eyes].concat(crew.map(function (o) { return o.eyes; }).filter(Boolean)), { scaleY: .1, duration: .07, yoyo: true, repeat: 1, ease: 'power1.inOut', transformOrigin: '50% 50%' }, 2.52);

    // 4 · the crew jumps into the fren (it gulps), and the fren flies into the logo while the page comes up behind it
    tl.call(function () { idle.forEach(function (t) { t.kill(); }); gsap.set(crew.map(function (o) { return o.el.firstChild; }), { y: 0 }); }, null, TG);
    crew.forEach(function (o, i) {
      var t = TG + i * .04;
      tl.to(o.el, { x: cx - m / 2, y: cy - mh / 2, scale: .22, rotation: 0, duration: .34, ease: 'power2.in' }, t)
        .to(o.el, { opacity: 0, duration: .06, ease: 'none' }, t + .29);
    });
    tl.to(main.firstChild, { scaleX: 1.16, scaleY: .86, y: 0, duration: .1, ease: 'power2.out' }, TG + .38)
      .to(main.firstChild, { scaleX: 1, scaleY: 1, duration: .5, ease: 'elastic.out(1, .4)' }, TG + .48)
      .to(main, { x: T.x - S / 2, duration: .9, ease: 'power3.inOut' }, TF)
      .to(main, { y: T.y - SH / 2, duration: .9, ease: 'power2.in' }, TF)
      .to(main, { scale: T.k, duration: .9, ease: 'power3.inOut' }, TF)
      .to(main, { rotation: -10, duration: .45, ease: 'sine.out' }, TF).to(main, { rotation: 0, duration: .45, ease: 'sine.in' }, TF + .45)
      .call(reveal, null, TF)
      .to(box, { backgroundColor: 'rgba(0,0,0,0)', duration: .85, ease: 'power2.inOut' }, TF + .06)
      .call(navIn, null, TF + .7)
      .call(function () { if (brandI) brandI.style.visibility = ''; gsap.set(main, { opacity: 0 }); }, null, TF + .9)
      .call(finish, null, TF + .96);
    if (fast) tl.timeScale(4.5);
  }

  // start once the page's own setup (app.js, the ribbon's shader compile) is done, so the drawing never stutters
  function boot() { requestAnimationFrame(function () { requestAnimationFrame(function () { try { build(); } catch (e) { console.error('[frens] intro:', e); finish(); } }); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
