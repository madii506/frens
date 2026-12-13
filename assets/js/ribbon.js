// FRENS hero: the silk ribbon from the banner, alive. Two strands that keep turning, breathe, and lean toward the cursor.
// It sweeps in along its length when the hero is revealed (after the intro, or on load when there is none), a bright edge drawing it.
// Falls back to a soft gradient (html.no-gl) when WebGL is not available. Pauses when the hero is off screen or the tab is hidden.
import * as THREE from '/assets/vendor/three.module.min.js';

const canvas = document.getElementById('ribbon');
const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
// the sweep: wait for the intro's hand-off if it is still playing, otherwise start right away
let revealAt = (document.documentElement.classList.contains('intro-on') && !window.__frensReveal) ? null : performance.now() + 80;
document.addEventListener('frens:reveal', () => { if (revealAt == null) revealAt = performance.now(); });
setTimeout(() => { if (revealAt == null) revealAt = performance.now(); }, 10000);
const REV_MS = 2100, REV_HIDE = -0.14, REV_FULL = 1.3;
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
if (!renderer || !canvas) { document.documentElement.classList.add('no-gl'); }
else {
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.25; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();

  // a dark studio: only the soft boxes light the silk
  const studio = new THREE.Scene();
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.BackSide })));
  const box = (w, h, p, k, c = 0xffffff) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); studio.add(m); };
  box(30, 6, [0, 14, 8], 8.8); box(40, 1.2, [0, 9, 14], 14.4); box(10, 10, [-14, 4, 12], 5.1, 0xfff1dc); box(10, 10, [14, -2, 10], 3.8, 0xffe3ea); box(40, 6, [0, -14, 6], 0.8, 0xfff4e6);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(studio, 0.03).texture;
  const key = new THREE.DirectionalLight(0xffffff, 0.8); key.position.set(-6, 10, 12); scene.add(key);

  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200); cam.position.set(0, 0, 26);
  const group = new THREE.Group(); scene.add(group);

  const C = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-25, -12, -2), new THREE.Vector3(-17, -5.8, 1.5), new THREE.Vector3(-9, 1.0, 0),
    new THREE.Vector3(0, 3.7, -2), new THREE.Vector3(9, 2.9, 0), new THREE.Vector3(16.5, -0.8, 1.2), new THREE.Vector3(25, -8.5, -1)
  ], false, 'centripetal');
  const NS = 300, NV = 22, ZUP = new THREE.Vector3(0, 0, 1);
  // the centreline is fixed: sample it once (points, tangents, and the two directions across the band)
  const S = [];
  for (let i = 0; i <= NS; i++) {
    const s = i / NS, p = C.getPointAt(s), t = C.getTangentAt(s).normalize();
    const side = new THREE.Vector3().crossVectors(t, ZUP).normalize(), bi = new THREE.Vector3().crossVectors(t, side);
    S.push({ s, p, side, bi });
  }
  function grad(stops, s) { for (let i = 0; i < stops.length - 1; i++) { const [a, ca] = stops[i], [b, cb] = stops[i + 1]; if (s <= b) return new THREE.Color(ca).lerp(new THREE.Color(cb), (s - a) / (b - a)); } return new THREE.Color(stops[stops.length - 1][1]); }
  function strand(o) {
    const n = (NS + 1) * (NV + 1), pos = new Float32Array(n * 3), col = new Float32Array(n * 4), idx = [];
    for (let i = 0; i <= NS; i++) {
      const s = i / NS, base = grad(o.stops, s);
      for (let j = 0; j <= NV; j++) {
        const v = j / NV - 0.5, k = i * (NV + 1) + j;
        const c = base.clone().lerp(new THREE.Color(0xffffff), o.pearl * Math.pow(Math.cos(Math.PI * v), 2));
        const ea = Math.min(1, Math.max(0, (0.5 - Math.abs(v)) / 0.16)), sa = Math.min(1, s / 0.05, (1 - s) / 0.05);
        col.set([c.r, c.g, c.b, ea * ea * (3 - 2 * ea) * sa * o.a], k * 4);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const along = new Float32Array(n);   // how far along the ribbon each vertex sits (0 = left end, 1 = right end): drives the sweep
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NV; j++) along[i * (NV + 1) + j] = i / NS;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); g.setAttribute('aS', new THREE.BufferAttribute(along, 1)); g.setIndex(idx);
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.14, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05,
      sheen: 0.6, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.4, side: THREE.DoubleSide, iridescence: 0.5, iridescenceIOR: 1.3, iridescenceThicknessRange: [250, 420] });
    const u = { value: REV_HIDE };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uReveal = u;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;\nvarying float vS;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vS = aS;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uReveal;\nvarying float vS;')
        .replace('vec3 totalEmissiveRadiance = emissive;', 'float rvHead = smoothstep(uReveal - 0.17, uReveal - 0.035, vS) * (1.0 - smoothstep(uReveal - 0.035, uReveal, vS));\n  vec3 totalEmissiveRadiance = emissive + vColor.rgb * (0.32 + 1.5 * rvHead);')
        .replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.a *= 1.0 - smoothstep(uReveal - 0.09, uReveal, vS);');
    };
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = o.order; mesh.frustumCulled = false; group.add(mesh);
    return { o, g, pos, u };
  }
  const strands = [
    strand({ off: 0, dz: 0, ta: 1.25, tf: 0.9, tp: 0.3, t0: 0.2, w: 3.3, w0: 0.3, bil: 0.55, pearl: 0.55, a: 1, order: 1, sp: 0.22,
      stops: [[0.0, 0xEE9A28], [0.2, 0xF6BC62], [0.42, 0xFFE9CF], [0.6, 0xF8C6B4], [0.78, 0xEE98B2], [1.0, 0xCC7FA0]] }),
    strand({ off: -1.55, dz: 1.2, ta: 1.6, tf: 1.1, tp: 1.6, t0: 0.4, w: 0.95, w0: 0.08, bil: 0.2, pearl: 0.45, a: 0.95, order: 2, sp: -0.31,
      stops: [[0.0, 0xF4C46A], [0.4, 0xFFE7C6], [0.7, 0xF6B3C4], [1.0, 0xE29BB0]] }),
  ];
  const tmp = new THREE.Vector3(), q = new THREE.Vector3();
  function update(t) {
    for (const st of strands) {
      const o = st.o, pos = st.pos;
      for (let i = 0; i <= NS; i++) {
        const P = S[i], s = P.s;
        const th = o.ta * Math.sin(Math.PI * 2 * (s * o.tf) + o.tp + t * o.sp) + o.t0;
        const cs = Math.cos(th), sn = Math.sin(th);
        tmp.copy(P.side).multiplyScalar(cs).addScaledVector(P.bi, sn);              // the direction across the band, turned
        const wid = o.w * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (s - 0.02) / 0.96))), 0.55) + o.w0;
        const lift = o.off * Math.sin(Math.PI * s), breathe = 0.35 * Math.sin(Math.PI * s) * Math.sin(t * 0.45 + s * 2.0);
        for (let j = 0; j <= NV; j++) {
          const v = j / NV - 0.5;
          q.copy(P.p).addScaledVector(P.side, lift).addScaledVector(tmp, v * wid);
          q.y += breathe; q.z += o.dz + o.bil * Math.cos(Math.PI * v) * Math.sin(Math.PI * s * 2.2 + t * 0.35);
          const k = (i * (NV + 1) + j) * 3; pos[k] = q.x; pos[k + 1] = q.y; pos[k + 2] = q.z;
        }
      }
      st.g.attributes.position.needsUpdate = true; st.g.computeVertexNormals();
    }
  }

  // framing: the banner is 3:1, screens are not. Scale the sweep to the visible width and keep it in the upper half.
  let W = 0, H = 0;
  function resize() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, W < 760 ? 1.25 : 1.5));
    renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    const visW = 2 * 26 * Math.tan(THREE.MathUtils.degToRad(15)) * cam.aspect;
    const sx = Math.min(1.25, Math.max(0.42, visW / 41.8)), sy = Math.min(1.15, Math.max(0.62, sx * 1.15));
    group.scale.set(sx, sy, 1); baseX = cam.aspect < 1 ? 0.6 : 2.6; baseY = cam.aspect < 1 ? 4.2 : 2.3;   // up and right: the arc frames the headline instead of sitting on it
    group.position.set(baseX, baseY, 0);
  }
  let baseX = 0, baseY = 0;
  resize(); window.addEventListener('resize', resize);

  // the sweep: 0 → 1 over REV_MS after the reveal; the second strand trails the first; the whole arc settles into place as it draws
  function sweep(now) {
    const p = revealAt == null ? 0 : Math.min(1, Math.max(0, (now - revealAt) / REV_MS)), e = 1 - Math.pow(1 - p, 3);
    strands[0].u.value = REV_HIDE + e * (REV_FULL - REV_HIDE);
    strands[1].u.value = REV_HIDE + Math.max(0, e * (REV_FULL - REV_HIDE) - 0.16);
    const k = 1 - e; group.rotation.z = 0.07 * k; group.position.set(baseX + 0.6 * k, baseY + 1.1 * k, 0);
    return revealAt != null;
  }

  let mx = 0, my = 0, sc = 0, run = true, vis = true, last = performance.now(), T = Math.random() * 20;
  window.addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  window.addEventListener('scroll', () => { sc = Math.min(1, window.scrollY / Math.max(1, H)); }, { passive: true });
  new IntersectionObserver((es) => { vis = es[0].isIntersecting; if (vis && run && !reduced) loop(); }, { threshold: 0 }).observe(canvas);
  document.addEventListener('visibilitychange', () => { run = !document.hidden; if (run && vis && !reduced) { last = performance.now(); loop(); } });

  let raf = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    if (!sweep(now)) return;               // still behind the intro: nothing to draw yet
    update(T);
    cam.position.x += (mx * 2.2 - cam.position.x) * 0.04; cam.position.y += (-my * 1.4 - sc * 3 - cam.position.y) * 0.05;
    cam.lookAt(0, -sc * 2, 0);
    renderer.render(scene, cam);
  }
  function loop() { cancelAnimationFrame(raf); const step = (now) => { if (!run || !vis) return; frame(now); raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
  // compile the silk now (fully hidden), so the first visible frame does not stall the intro's hand-off
  try { update(T); renderer.compile(scene, cam); renderer.render(scene, cam); } catch (e) {}
  if (reduced) { strands.forEach((s) => { s.u.value = REV_FULL; }); group.position.set(baseX, baseY, 0); update(T); renderer.render(scene, cam); } else loop();
}
