/* FRENS docs: faces in the logo, the contents menu on phones, and the current section highlighted. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', function () {
    if (window.F) F.paintAvatars();
    var toc = document.getElementById('toc'), b = document.getElementById('burger');
    b.addEventListener('click', function () { var o = !toc.classList.contains('open'); toc.classList.toggle('open', o); b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
    toc.addEventListener('click', function (e) { if (e.target.closest('a')) { toc.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); } });
    var links = Array.prototype.slice.call(toc.querySelectorAll('a'));
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); }); } });
    }, { rootMargin: '-40% 0px -55% 0px' });
    document.querySelectorAll('.doc section[id]').forEach(function (s) { io.observe(s); });
  });
})();
