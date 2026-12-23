/* The groovebox of the hero: an own design in 3D (three.js, MIT), its display is the emulator's, its pads light with it.
 * Four stops while scrolling. Bundled to docs/lib/stage.js by tools/build-emulator.mjs. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, canvas = document.getElementById("box"), tour = document.getElementById("start");
const steps = [...document.querySelectorAll("#steps li")], copy = document.getElementById("copy"), head = document.getElementById("head");
let gl = null;
try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { /* the page stands without it */ }
if (gl) {
  document.documentElement.classList.add("has3d");
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 100), pm = new THREE.PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .3;
  const sun = new THREE.DirectionalLight(0xffffff, 1.25); sun.position.set(-4, 7, 8); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffffff, 2.2); rim.position.set(6, 5, -3); scene.add(rim);
  const mat = (c, r = .55, m = .1, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const slab = (w, h, r, d, b = .05) => {
    const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b, q = Math.max(.01, r - b);
    s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, b); return g;
  };
  const box = new THREE.Group(); scene.add(box);
  const put = (g, m, x, y, z, into = box) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); into.add(o); return o; };
  const black = mat(0x121213, .42, .35), base = mat(0x0b0b0c, .6, .2), dark = mat(0x070707, .75), grey = mat(0x2b2b2d, .5, .25), white = mat(0xe9e6dc, .5), field = mat(0x1a1a1c, .6, .15);
  // all black: a base, a thin seam, the panel; darker fields group the controls
  put(slab(10.3, 6.4, .42, .42, .08), base, 0, 0, -.93); put(slab(10.16, 6.26, .4, .1, .03), dark, 0, 0, -.52); put(slab(10.4, 6.5, .45, .44, .1), black, 0, 0, -.44);
  put(slab(6.05, 2.15, .16, .03, .01), field, 1.95, .9, -.015);
  // a wasp's stripes all around the base
  const wasped = new THREE.MeshStandardMaterial({ color: 0xfbc800, roughness: .45, emissive: 0x3a2c00 });
  for (let i = 0; i < 10; i++) for (const y of [-1, 1]) put(new THREE.BoxGeometry(.5, .05, .34), wasped, -4.5 + i, y * 3.19, -.72);
  for (let i = 0; i < 6; i++) for (const x of [-1, 1]) put(new THREE.BoxGeometry(.05, .5, .34), wasped, x * 5.14, -2.5 + i, -.72);
  // the word, printed small on the panel
  const label = document.createElement("canvas"); label.width = 1024; label.height = 128;
  const word = () => { const c = label.getContext("2d"); c.clearRect(0, 0, 1024, 128); c.fillStyle = "#fbd200"; c.font = '92px "Dela Gothic One","Arial Black",sans-serif'; c.textBaseline = "middle"; c.fillText("WASPTRIBE", 10, 68); lt.needsUpdate = true; };
  const lt = new THREE.CanvasTexture(label); lt.colorSpace = THREE.SRGBColorSpace; document.fonts.load('92px "Dela Gothic One"').then(word, word);
  const plane = (w, h, t, x, y, z) => put(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), x, y, z);
  plane(3.6, .45, lt, -2.95, 2.45, .02);
  for (let i = 0; i < 4; i++) put(slab(.62, .42, .1, .1, .03), grey, 2.35 + i * .78, 2.45, -.02);          // transport
  put(new THREE.CircleGeometry(.09, 24), new THREE.MeshBasicMaterial({ color: 0xe2401b }), 2.35, 2.45, .09);
  // display, live
  put(slab(3.7, 1.95, .16, .12, .04), dark, -2.95, .88, -.04);
  const screen = new THREE.CanvasTexture(wasp.lcd); screen.colorSpace = THREE.SRGBColorSpace; screen.magFilter = THREE.NearestFilter;
  plane(3.4, 1.7, screen, -2.95, .88, .09);
  // knobs
  const knobs = [], cyl = new THREE.CylinderGeometry(.3, .36, .42, 6), cap = new THREE.BoxGeometry(.06, .22, .03); cyl.rotateX(Math.PI / 2);
  for (let i = 0; i < 10; i++) { const k = new THREE.Group(); k.position.set(-.45 + (i % 5) * 1.17, i < 5 ? 1.35 : .4, .2); put(cyl, grey, 0, 0, 0, k); put(cap, wasped, 0, .15, .215, k); k.rotation.z = 2 - i * .55 % 4; box.add(k); knobs.push(k); }
  // touch field on the right, filter keys above the pads, 16 pads
  put(slab(2.2, 2.35, .14, .06, .02), dark, 3.8, -1.75, -.02);
  const comb = document.createElement("canvas"); comb.width = comb.height = 512;
  { const c = comb.getContext("2d"), q = 36, w = q * Math.sqrt(3); c.strokeStyle = "#fbc800"; c.lineWidth = 3; c.globalAlpha = .55;
    for (let j = -1; j < 11; j++) for (let i = -1; i < 10; i++) { const x = i * w + (j & 1) * w / 2, y = j * q * 1.5; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x + q * .9 * Math.sin(k * Math.PI / 3), y + q * .9 * Math.cos(k * Math.PI / 3)); c.closePath(); c.stroke(); } }
  const ct = new THREE.CanvasTexture(comb); ct.colorSpace = THREE.SRGBColorSpace; plane(2, 2.15, ct, 3.8, -1.75, .045);
  const dot = put(new THREE.CircleGeometry(.14, 32), new THREE.MeshBasicMaterial({ color: 0xfbd200, toneMapped: false }), 3.8, -1.75, .06);
  const key = slab(.72, .3, .08, .14, .03); for (let i = 0; i < 7; i++) put(key, grey, -4.4 + i * 1.02, -.62, -.02);
  // the pads are cells of a comb, the second row sits in the gaps of the first
  const cell = new THREE.Shape(); for (let k = 0; k < 6; k++) cell[k ? "lineTo" : "moveTo"](.46 * Math.sin(k * Math.PI / 3), .46 * Math.cos(k * Math.PI / 3));
  const padG = new THREE.ExtrudeGeometry(cell, { depth: .12, bevelEnabled: true, bevelSize: .035, bevelThickness: .04, bevelSegments: 3 }), pads = [];
  for (let i = 0; i < 16; i++) pads.push(put(padG, mat(0x222224, .5, .05, { emissive: 0x000000 }), -4.5 + (i % 8) * .88 + (i < 8 ? 0 : .44), i < 8 ? -1.55 : -2.34, .02));

  // four stops: rotation x, y, z, position x, y, distance; `n` the same for narrow screens
  const STOPS = [
    { r: [-.72, .42, .2], p: [4.1, -.5], d: 21, n: { r: [-.66, .3, .14], p: [0, .2], d: 42 } },
    { r: [-.5, -.32, -.05], p: [3.6, .1], d: 18.5, n: { r: [-.45, -.25, 0], p: [0, 3], d: 41 } },
    { r: [-.35, -.5, .04], p: [2.6, -.6], d: 14.5, n: { r: [-.3, -.35, 0], p: [-1, 2.6], d: 33 } },
    { r: [-.95, .3, .12], p: [3.8, .4], d: 17.5, n: { r: [-.85, .2, .06], p: [0, 3], d: 41 } },
    { r: [-.15, .28, 0], p: [3.6, 0], d: 18, n: { r: [-.15, .15, 0], p: [0, 3], d: 41 } },
  ];
  const mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
  let at = 0, dragX = 0, dragY = 0, hold = null, shown = "", seen = true, tick = 0;
  canvas.onpointerdown = e => { hold = [e.clientX, e.clientY, dragX, dragY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (hold) { dragY = hold[3] + (e.clientX - hold[0]) * .006; dragX = hold[2] + (e.clientY - hold[1]) * .004; } };
  canvas.onpointerup = canvas.onpointercancel = () => { hold = null; };
  const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; }); io.observe(tour);
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(canvas); size();
  const frame = now => {
    requestAnimationFrame(frame); if (!seen) return;
    const range = tour.offsetHeight - innerHeight, want = Math.max(0, Math.min(4, (scrollY - tour.offsetTop) / range * 4.35));
    at = calm ? want : at + (want - at) * .12;
    const i = Math.min(3, at | 0), t = ease(at - i), narrow = innerWidth < 820, A = narrow ? STOPS[i].n : STOPS[i], B = narrow ? STOPS[i + 1].n : STOPS[i + 1];
    if (!hold) { dragX *= .94; dragY *= .94; }
    const sway = calm ? 0 : Math.sin(now / 2600) * .04;
    box.rotation.set(mix(A.r[0], B.r[0], t) + dragX, mix(A.r[1], B.r[1], t) + dragY + sway, mix(A.r[2], B.r[2], t)); box.position.set(mix(A.p[0], B.p[0], t), mix(A.p[1], B.p[1], t), 0); cam.position.z = mix(A.d, B.d, t);
    const hero = Math.max(0, 1 - at * 2.6); copy.style.opacity = hero; copy.style.visibility = hero ? "" : "hidden"; head.style.opacity = hero;
    steps.forEach((s, k) => { const o = Math.max(0, Math.min(1, 1.9 - Math.abs(at - k - 1) * 3.4)); s.style.opacity = o; s.style.visibility = o ? "visible" : "hidden"; });
    const s = wasp.state, p = s.pattern;
    if (++tick % 2 === 0) screen.needsUpdate = true;
    // at rest the machine shows a run of its own, playing it shows the pattern
    const beat = s.playing ? s.step : (calm ? 0 : (now / 140 | 0) % 16), key2 = beat + (s.playing ? "p" : "") + s.part;
    if (key2 !== shown) { shown = key2; pads.forEach((q, k) => { const on = p.parts[k].steps[Math.max(0, beat)].on && !p.parts[k].mute; q.material.emissive.set(on ? 0xffb000 : k === s.part ? 0x8a8372 : 0); q.material.emissiveIntensity = on ? 1.2 : 1; q.position.z = on ? -.04 : .02; }); }
    knobs[1].rotation.z = 2.35 - p.parts[s.part].cutoff / 127 * 4.7 - (calm || s.playing ? 0 : Math.max(0, 1 - Math.abs(at - 2)) * (Math.sin(now / 700) * 1.2));
    dot.position.set(3.8 + (p.x - .5) * 1.7, -1.75 + (p.y - .5) * 1.9, .06);
    gl.render(scene, cam);
  };
  requestAnimationFrame(frame);
}
