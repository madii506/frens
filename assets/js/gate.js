/* FRENS: decides before the first paint whether the intro plays.
   Once per visit (sessionStorage); ?intro replays it, ?nointro skips it; deep links (#section, ?ask=) and reduced motion go straight in. */
(function () {
  try {
    var d = document.documentElement, q = location.search;
    if (/[?&]nointro\b/.test(q)) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var force = /[?&]intro\b/.test(q), seen = false;
    try { seen = sessionStorage.getItem('frens:intro') === '1'; } catch (e) {}
    var deep = (location.hash.length > 1 && location.hash !== '#top') || /[?&]ask=/.test(q);
    if (force || (!seen && !deep)) d.classList.add('intro-on');
  } catch (e) {}
})();
