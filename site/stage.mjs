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
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .4;
  const sun = new THREE.DirectionalLight(0xfff1cf, 1.7); sun.position.set(-4, 7, 8); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xfbd200, 1.2); rim.position.set(7, -3, 2); scene.add(rim);
  const mat = (c, r = .55, m = .1, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const slab = (w, h, r, d, b = .05) => {
    const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b, q = Math.max(.01, r - b);
    s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y); s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 8 }); g.translate(0, 0, b); return g;
  };
  const box = new THREE.Group(); scene.add(box);
  const put = (g, m, x, y, z, into = box) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); into.add(o); return o; };
  const black = mat(0x1b1a17, .5, .35), yellow = mat(0xfbc800, .42, .1), dark = mat(0x0c0c0b, .7), grey = mat(0x35332c, .5, .2), cream = mat(0xf3e9c9, .5);
  // a body of wasp stripes: yellow and black slices, the panel on top
  put(slab(10.4, 6.5, .5, .34, .08), black, 0, 0, -.95); put(slab(10.5, 6.6, .55, .2, .06), yellow, 0, 0, -.64); put(slab(10.4, 6.5, .5, .4, .08), black, 0, 0, -.42);
  put(slab(10, 1.05, .28, .05, .02), yellow, 0, 2.5, -.03);
  // the word on the yellow field, drawn, no font file needed in the scene
  const label = document.createElement("canvas"); label.width = 1024; label.height = 128;
  const word = () => { const c = label.getContext("2d"); c.clearRect(0, 0, 1024, 128); c.fillStyle = "#14120a"; c.font = '92px "Dela Gothic One","Arial Black",sans-serif'; c.textBaseline = "middle"; c.fillText("WASPTRIBE", 10, 68); lt.needsUpdate = true; };
  const lt = new THREE.CanvasTexture(label); lt.colorSpace = THREE.SRGBColorSpace; document.fonts.load('92px "Dela Gothic One"').then(word, word);
  const plane = (w, h, t, x, y, z) => put(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), x, y, z);
  plane(5.6, .7, lt, -1.95, 2.5, .03);
  // display, live
  put(slab(3.7, 1.95, .16, .12, .04), dark, -2.95, .88, -.04);
  const screen = new THREE.CanvasTexture(wasp.lcd); screen.colorSpace = THREE.SRGBColorSpace; screen.magFilter = THREE.NearestFilter;
  plane(3.4, 1.7, screen, -2.95, .88, .09);
  // knobs
  const knobs = [], cyl = new THREE.CylinderGeometry(.29, .33, .42, 40), cap = new THREE.BoxGeometry(.06, .22, .03); cyl.rotateX(Math.PI / 2);
  for (let i = 0; i < 10; i++) { const k = new THREE.Group(); k.position.set(-.45 + (i % 5) * 1.17, i < 5 ? 1.35 : .4, .2); put(cyl, i === 1 ? yellow : grey, 0, 0, 0, k); put(cap, i === 1 ? dark : cream, 0, .15, .215, k); k.rotation.z = 2 - i * .55 % 4; box.add(k); knobs.push(k); }
  // touch field on the right, filter keys above the pads, 16 pads in two rows
  put(slab(2.5, 2.35, .14, .06, .02), dark, 3.65, -1.75, -.02);
  const dot = put(new THREE.CircleGeometry(.14, 32), new THREE.MeshBasicMaterial({ color: 0xfbd200, toneMapped: false }), 3.65, -1.75, .05);
  const key = slab(.72, .3, .08, .14, .03); for (let i = 0; i < 7; i++) put(key, i === 1 ? yellow : grey, -4.4 + i * 1.02, -.62, -.02);
  const padG = slab(.8, 1, .12, .2, .05), pads = [];
  for (let i = 0; i < 16; i++) pads.push(put(padG, mat(0x3b382f, .6, 0, { emissive: 0x000000 }), -4.42 + (i % 8) * .915, i < 8 ? -1.42 : -2.52, -.02));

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
    if (key2 !== shown) { shown = key2; pads.forEach((q, k) => { const on = p.parts[k].steps[Math.max(0, beat)].on && !p.parts[k].mute; q.material.emissive.set(on ? 0xff5a1f : k === s.part ? 0x6a5600 : 0); q.material.emissiveIntensity = on ? 1.5 : 1; q.position.z = on ? -.07 : -.02; }); }
    knobs[1].rotation.z = 2.35 - p.parts[s.part].cutoff / 127 * 4.7 - (calm || s.playing ? 0 : Math.max(0, 1 - Math.abs(at - 2)) * (Math.sin(now / 700) * 1.2));
    dot.position.set(3.65 + (p.x - .5) * 2, -1.75 + (p.y - .5) * 1.9, .05);
    gl.render(scene, cam);
  };
  requestAnimationFrame(frame);
}
