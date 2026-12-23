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
  scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .2;
  const sun = new THREE.DirectionalLight(0xffffff, 1.25); sun.position.set(-4, 7, 8); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffe2a0, .9); rim.position.set(6, 5, -3); scene.add(rim);
  const mat = (c, r = .55, m = .1, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const box = new THREE.Group(); scene.add(box);
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.radius = 4; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  const put = (g, m, x, y, z, into = box) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; into.add(o); return o; };
  // the machine is a wasp from above: a body with cut corners, two facet eyes, wings, stripes, a comb of 16 cells
  const shape = pts => { const q = new THREE.Shape(); pts.forEach(([x, y], i) => q[i ? "lineTo" : "moveTo"](x, y)); q.closePath(); return q; };
  const solid = (pts, d, bev = .04, seg = 3) => new THREE.ExtrudeGeometry(shape(pts), { depth: d, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: seg });
  const hex = r => Array.from({ length: 6 }, (_, k) => [r * Math.sin(k * Math.PI / 3), r * Math.cos(k * Math.PI / 3)]);
  const outline = (g = 0) => [[-3.7, 3.3], [3.7, 3.3], [5.1, 2.1], [5.3, -.6], [4.1, -2.75], [2.6, -3.4], [-2.6, -3.4], [-4.1, -2.75], [-5.3, -.6], [-5.1, 2.1]].map(([x, y]) => [x * (1 - g / 5.2), y * (1 - g / 3.3)]);
  const shell = new THREE.MeshPhysicalMaterial({ color: 0x0d0d0e, roughness: .5, metalness: .05, clearcoat: .3, clearcoatRoughness: .45 });
  const rubber = mat(0x141415, .7, .05), well = mat(0x050505, .8), yellow = mat(0xfbc800, .42, 0, { emissive: 0x2a1f00 }), key = mat(0x2a2a2c, .5, .1);
  put(solid(outline(.18), .5, .08), rubber, 0, 0, -1.02); put(solid(outline(), .32, .1, 5), shell, 0, 0, -.42);
  put(solid(outline(.42), .02, .01), mat(0x101011, .78, 0), 0, 0, -.02);
  // stripes run around the abdomen, the lower half of the side
  { const o = outline(.1); for (let i = 3; i < 8; i++) { const [x, y] = o[i], [u, v] = o[i + 1], len = Math.hypot(u - x, v - y), n = Math.max(2, Math.round(len / .62)), w = Math.atan2(v - y, u - x);
    for (let k = 0; k < n; k += 1) { const t = (k + .5) / n, m = put(new THREE.BoxGeometry(len / n * .52, .1, .36), yellow, x + (u - x) * t, y + (v - y) * t, -.76); m.rotation.z = w; } } }
  // wings: thin, veined, they buzz a little
  const vein = document.createElement("canvas"); vein.width = 1024; vein.height = 512;
  { const c = vein.getContext("2d"); c.fillStyle = "rgba(255,214,90,.2)"; c.fillRect(0, 0, 1024, 512); c.strokeStyle = "rgba(255,208,60,.8)"; c.lineWidth = 5; c.lineCap = "round";
    const curve = (...q) => { c.beginPath(); c.moveTo(q[0], q[1]); c.bezierCurveTo(...q.slice(2)); c.stroke(); };
    curve(0, 300, 300, 120, 640, 60, 1000, 200); curve(0, 310, 320, 230, 640, 190, 960, 300); curve(0, 320, 300, 330, 560, 360, 860, 400); curve(0, 330, 160, 400, 330, 450, 560, 470);
    c.lineWidth = 3; for (const [x, y, u, v] of [[300, 178, 330, 245], [520, 122, 560, 215], [730, 112, 770, 228], [400, 240, 380, 335], [620, 218, 600, 362], [800, 240, 760, 384], [260, 322, 300, 425], [470, 350, 480, 462]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke(); } }
  const vt = new THREE.CanvasTexture(vein); vt.colorSpace = THREE.SRGBColorSpace; vt.anisotropy = 8;
  const wingMat = new THREE.MeshPhysicalMaterial({ map: vt, transparent: true, opacity: .95, roughness: .2, side: THREE.DoubleSide, depthWrite: false, iridescence: 1, iridescenceIOR: 1.5 });
  const wing = (len, wide) => { const q = new THREE.Shape(); q.moveTo(0, 0); q.bezierCurveTo(len * .3, wide * .75, len * .75, wide * .9, len, wide * .35); q.bezierCurveTo(len * 1.04, -wide * .1, len * .6, -wide * .55, 0, 0);
    const g = new THREE.ShapeGeometry(q, 24), u = g.attributes.uv, v = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, v.getX(i) / len, .4 + v.getY(i) / wide * .62); return g; };
  const wings = []; for (const side of [-1, 1]) for (const [len, wide, tilt, y, z] of [[4.3, 2.5, .62, 2.3, -.95], [3.1, 1.7, .16, 1.5, -1.05]]) {
    const g = new THREE.Group(); g.position.set(side * 3.9, y, z); g.scale.x = side; const m = put(wing(len, wide), wingMat, 0, 0, 0, g); m.castShadow = false; g.rotation.z = side * tilt; box.add(g); wings.push([g, side]); }
  // what is printed on the panel
  const print = document.createElement("canvas"); print.width = 2048; print.height = 1328;
  const lt = new THREE.CanvasTexture(print); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
  const KX = [-4.35, -3.45, -2.55, 2.55, 3.45, 4.35], names = ["Reso", "Cutoff", "EG", "Decay", "Glide", "Accent"];
  const word = () => { const c = print.getContext("2d"), X = x => 1024 + x * 192, Y = y => 664 - y * 192; c.clearRect(0, 0, 2048, 1328); c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = "#fbd200"; c.font = '64px "Dela Gothic One","Arial Black",sans-serif'; c.fillText("WASPTRIBE", X(0), Y(2.88));
    c.fillStyle = "#d8d3c4"; c.font = '600 25px "Hanken Grotesk",sans-serif'; names.forEach((n, i) => c.fillText(n, X(KX[i]), Y(-.12)));
    ["LPF", "HPF", "BPF"].forEach((n, i) => c.fillText(n, X(-1.1 + i * 1.1), Y(-.02))); lt.needsUpdate = true; };
  Promise.all([document.fonts.load('64px "Dela Gothic One"'), document.fonts.load('600 25px "Hanken Grotesk"')]).then(word, word);
  const plane = (w, h, t, x, y, z) => put(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }), x, y, z);
  plane(2048 / 192, 1328 / 192, lt, 0, 0, .022);
  // display between the eyes, live
  put(solid([[-1.75, .98], [1.75, .98], [2, .5], [2, -.5], [1.75, -.98], [-1.75, -.98], [-2, -.5], [-2, .5]], .05, .05), well, 0, 1.6, 0);
  const screen = new THREE.CanvasTexture(wasp.lcd); screen.colorSpace = THREE.SRGBColorSpace; screen.magFilter = THREE.NearestFilter;
  plane(3.4, 1.7, screen, 0, 1.6, .115);
  // the eyes: two big domes of facets, the left one is VALUE, the right one SAMPLE
  const eyeG = new THREE.IcosahedronGeometry(.82, 3); eyeG.scale(1, 1, .72); const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x1b1408, roughness: .16, metalness: .55, flatShading: true, clearcoat: 1, clearcoatRoughness: .12 });
  const eyes = [-1, 1].map(side => { put(solid(hex(1), .05, .04), well, side * 3.2, 1.62, 0); put(new THREE.TorusGeometry(.88, .045, 12, 60), new THREE.MeshBasicMaterial({ color: 0xfbc800 }), side * 3.2, 1.62, .1); return put(eyeG, eyeM, side * 3.2, 1.62, .06); });
  // six hexagonal knobs, three filter keys
  const knobs = [], body = new THREE.CylinderGeometry(.27, .35, .4, 6), grip = new THREE.CylinderGeometry(.2, .25, .05, 6), mark = new THREE.BoxGeometry(.055, .2, .02); body.rotateX(Math.PI / 2); grip.rotateX(Math.PI / 2);
  KX.forEach((x, i) => { const k = new THREE.Group(); k.position.set(x, .32, .22); put(body, key, 0, 0, 0, k); put(grip, rubber, 0, 0, .22, k); put(mark, yellow, 0, .1, .25, k); k.rotation.z = 2 - i * .7 % 4; box.add(k); knobs.push(k); });
  const long = [[-.42, .13], [-.34, .19], [.34, .19], [.42, .13], [.42, -.13], [.34, -.19], [-.34, -.19], [-.42, -.13]];
  const keys = [-1.1, 0, 1.1].map(x => put(solid(long, .08, .03), key.clone(), x, .32, 0));
  // 16 pads: cells of a comb, the second row sits in the gaps of the first
  const padG = solid(hex(.5), .12, .04, 4), pads = [];
  for (let i = 0; i < 16; i++) pads.push(put(padG, mat(0x242426, .55, .02, { emissive: 0x000000 }), -4.02 + (i % 8) * 1.02 + (i < 8 ? 0 : .51) + .19 - (i < 8 ? 0 : 0), i < 8 ? -.78 : -1.67, .02));
  // touch field with a comb in it, transport at both sides
  const field = [[-1.75, .38], [1.75, .38], [2, 0], [1.75, -.38], [-1.75, -.38], [-2, 0]]; put(solid(field, .02, .03), well, 0, -2.68, 0);
  const comb = document.createElement("canvas"); comb.width = 1024; comb.height = 210;
  { const c = comb.getContext("2d"), q = 25, w = q * Math.sqrt(3); c.beginPath(); field.forEach(([x, y]) => c.lineTo(512 + x * 250, 105 - y * 250)); c.clip(); c.strokeStyle = "#fbc800"; c.lineWidth = 2.5; c.globalAlpha = .5;
    for (let j = -1; j < 7; j++) for (let i = -1; i < 25; i++) { const x = i * w + (j & 1) * w / 2, y = j * q * 1.5; c.beginPath(); hex(q * .9).forEach(([a, b]) => c.lineTo(x + a, y + b)); c.closePath(); c.stroke(); } }
  const ct = new THREE.CanvasTexture(comb); ct.colorSpace = THREE.SRGBColorSpace; plane(1024 / 250, 210 / 250, ct, 0, -2.68, .055);
  const dot = put(new THREE.CircleGeometry(.12, 6), new THREE.MeshBasicMaterial({ color: 0xfbd200, toneMapped: false }), 0, -2.68, .065);
  const moves = [[-2.55, 0xe2401b, [[.1, 0], [.05, .09], [-.05, .09], [-.1, 0], [-.05, -.09], [.05, -.09]]], [2.55, 0xfbc800, [[-.08, .11], [.12, 0], [-.08, -.11]]], [3.3, 0xd8d3c4, [[-.09, .09], [.09, .09], [.09, -.09], [-.09, -.09]]]];
  for (const [x, c, sign] of moves) { put(solid(hex(.32), .1, .03), key, x, -2.62, 0); put(new THREE.ShapeGeometry(shape(sign)), new THREE.MeshBasicMaterial({ color: c }), x, -2.62, .135); }
  put(solid(hex(.32), .1, .03), key, -3.3, -2.62, 0);

  // four stops: rotation x, y, z, position x, y, distance; `n` the same for narrow screens
  const STOPS = [
    { r: [-.72, .42, .2], p: [4.3, -1], d: 24, n: { r: [-.66, .3, .14], p: [0, .4], d: 46 } },
    { r: [-.5, -.32, -.05], p: [4.2, -.2], d: 23, n: { r: [-.45, -.25, 0], p: [0, 2.6], d: 46 } },
    { r: [-.35, -.5, .04], p: [4, -.9], d: 19, n: { r: [-.3, -.35, 0], p: [.6, 2.2], d: 39 } },
    { r: [-.95, .3, .12], p: [4.3, .1], d: 23, n: { r: [-.85, .2, .06], p: [0, 2.6], d: 46 } },
    { r: [-.15, .28, 0], p: [4.2, -.4], d: 23, n: { r: [-.15, .15, 0], p: [0, 2.6], d: 46 } },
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
    if (key2 !== shown) { shown = key2; pads.forEach((q, k) => { const on = p.parts[k].steps[Math.max(0, beat)].on && !p.parts[k].mute; q.material.emissive.set(on ? 0xffb000 : k === s.part ? 0x8a8372 : 0); q.material.emissiveIntensity = on ? 1.2 : 1; q.position.z = on ? -.05 : .02; }); }
    knobs[1].rotation.z = 2.35 - p.parts[s.part].cutoff / 127 * 4.7 - (calm || s.playing ? 0 : Math.max(0, 1 - Math.abs(at - 2)) * (Math.sin(now / 700) * 1.2));
    dot.position.set((p.x - .5) * 3.3, -2.68 + (p.y - .5) * .6, .065);
    eyes.forEach((e, k) => { e.rotation.z = (k ? -1 : 1) * (calm ? .4 : now / 9000) + at * .6; });
    const lit = [6, 11, 16].findIndex(n => p.parts[s.part].filter <= n); keys.forEach((k, i) => { k.material.emissive.set(i === Math.max(0, lit) ? 0xb07a00 : 0); });
    wings.forEach(([w, side], k) => { w.rotation.y = side * (-.16 - (calm ? 0 : Math.sin(now / (s.playing ? 34 : 900) + k) * (s.playing ? .09 : .05))); });
    gl.render(scene, cam);
  };
  requestAnimationFrame(frame);
}
