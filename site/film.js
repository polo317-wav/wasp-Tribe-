/* The film on top: one swarm of 3D pixels, WebGL without a library. It is the wasp's head of the start image, then pads, a
 * filter's curve, an acid line, a memory card and the dancing wasp, as far as you have scrolled. Without WebGL 2, or when
 * less motion is asked for, the page keeps its still hero and the four steps under each other. */
{
const tour = document.getElementById("start"), cv = document.getElementById("swarm"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const gl = calm ? null : cv.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
// the wasp dancing in lib/wespe.gif: four pictures, 48 x 64, 12 hex digits a row
const DANCE = ["000000000000000000000000000000000000000000000000000c00003000000fe003f00000001004000000001004000000000808000000000410000000001ffc000000007ffe000000007fff000000003ffe000000001ffc0000000107f0400000c123e24180032107f042600c10c7f184183008effb880614047bef101413023dde206408821e3c208808411ffc4108043080008610040840010810030623e2306000c11ffc41800030980c860000087c1f080000065c1f300000013e3ec0000000ee3e000000078f7f8000001c3f7cf00000183ffe1e0000181ffc060000180ff80600001803e0060000303006030000303ffe030000707fff070000700000070000700000070000007fff00000000ffff80000000ffff800000000000000000000000000000007fff000000007ffe00000001bfff000000070000c00000060000780000061ffc180000060ff81800000607f01800000603e01800000603e01800000601c01800000600801800003e00801800003e00801e00000000801e00", "00000000000000c00000000000fe003000000001004f00000001004300000000808000000000410000000001ffc000000007ffe000000007fff000000003ffe000000001ffc0000000107f04000000123e24000000107f040000006c7f180300018effb804c00787bef008301b83dde0100c0b81e3c020280981ffc040c805800000831004d04001041002cc23e2182002c21ffc20600061980cc18000607c1f060000301c1f1800003ffe3e600000003e3e000000005f7f800000007f7cf00000003ffe1e0000001ffc060000000ff80600000003e0060000000007e300000003ffe300000007fff700000000000700000000000700000007fff00000000ffff80000000ffff80000000000000000000000000000007ffff000000063ffe000000063fff000000060000c00000060000780000061ffc180000060ff81800000607f01800003e03e01800003e03e01800000001c01800000000801800000000801800000000801800000000801800000000001800000000001e00000000001e0", "000000000000000000000000000000000000000000000000000c00003000000fe003f00000001004000000001004000000000808000000000410000000001ffc000000007ffe000000007fff000000003ffe000000001ffc0000000107f04000000123e24000000107f040000000c7f180000000effb800003807bef00e003803dde00e003981e3c0ce001a61ffc318001810000418006c08000833002c063e3032002c81ffc0b200166180c36400161fc1fc64000b01c1f0c8000bffe3c0d8000003e3ffc0000005f7e000000007f7d000000003ffe000000001ffc000000000ff80000000003e0000000003006000000003ffe000000007fff000000000000000000000000000000007fff00000000ffff80000000ffff800000000000000000000000000000007fff000000007ffe00000001bfff000000070000c00000060000780000061ffc180000060ff81800000607f01800000603e01800000603e01800000601c01800000600801800003e00801800003e00801e00000000801e00", "000000000000000000000300000006003f000000d90040000000e1004000000000808000000000410000000001ffc000000007ffe000000007fff000000003ffe000000001ffc0000000107f04000000123e24000000107f040000600c7f1b0001900effb8c0060807bef0f0180403dde0ec0a0201e3c0e8098101ffc188046080000190041040010310020c23e21b2003021ffc236000c1980cc60000307c1f0600000c5c1f0c0000033e3c0c000000ee3ffc0000078f7e0000001c3f7d000000183ffe000000181ffc000000180ff80000001803e000000033f00000000033ffe000000077fff000000070000000000070000000000007fff00000000ffff80000000ffff800000000000000000000000000000007fff000000007ffff8000001bffe180000070000180000060000180000061ffc180000060ff81800000607f01800000603e01800000603e01e00000601c01e00000600800000000600800000000600800000000600800000003e00000000003e000000000000000000000"];
const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 at; layout(location=3) in vec2 lk;
uniform mat3 rot; uniform vec4 view; uniform vec2 asp; out vec3 col; out float far;
void main() { vec3 w = rot * (at.xyz + p * at.w), m = rot * n; w = w * view.w + view.xyz;
  float z = 300. - w.z; gl_Position = vec4(w.xy * asp, z * 1.004 - 2., z);
  vec3 hot = lk.y < .5 ? vec3(.985, .74, 0.) : lk.y < 1.5 ? vec3(1., .3, .06) : vec3(1., .93, .74);
  float d = max(dot(m, normalize(vec3(-.35, .6, .8))), 0.), r = pow(max(dot(m, normalize(vec3(.8, -.1, -.35))), 0.), 1.5);
  col = hot * lk.x * (.2 + 1.2 * d) + vec3(1., .3, .06) * r * .6 * min(1., lk.x); far = clamp((z - 230.) / 190., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec3 col; in float far; out vec4 o; void main() { o = vec4(pow(col * (1. - far * .8), vec3(1. / 2.2)), 1.); }`;

function film() {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }, prog = gl.createProgram();
  make(gl.VERTEX_SHADER, VS); make(gl.FRAGMENT_SHADER, FS); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog); const U = n => gl.getUniformLocation(prog, n), uRot = U("rot"), uView = U("view"), uAsp = U("asp");
  // a cube a little smaller than its place: a gap between the pixels
  const cube = []; for (let a = 0; a < 3; a++) for (const s of [-1, 1]) { const n = [0, 0, 0]; n[a] = s; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[a] = s * .44; q[(a + 1) % 3] = u * .44 * s; q[(a + 2) % 3] = v * .44; cube.push(...q, ...n); } }
  const N = 1800, data = new Float32Array(N * 6);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW);
  for (const [i, o] of [[0, 0], [1, 12]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, o); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  for (const [i, k, o] of [[2, 4, 0], [3, 2, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(i, 1); }
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 1);

  let seed = 23; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const S = Array.from({ length: N }, () => [rnd(), rnd(), rnd(), rnd()]), out = [0, 0, 0, 0, 0, 0], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), soft = v => v * v * (3 - 2 * v);
  const put = (x, y, z, s, c, h) => { out[0] = x; out[1] = y; out[2] = z; out[3] = s; out[4] = c; out[5] = h; };
  const dust = (i, t) => { const [a, b, c, d] = S[i]; put((a - .5) * 260 + Math.sin(t * .2 + d * 40) * 6, (b - .5) * 170 + Math.sin(t * .27 + a * 50) * 6, (c - .5) * 200 - 20, .35 + d * .5, .3 + d * .3, 0); };

  /* the shapes: where pixel i belongs at time t. One unit is one pixel of the wasp's head */
  const head = []; for (let p = 0; p < 8; p++) for (let x = 0; x < 128; x++) { const b = parseInt(SPLASH.substr((p * 128 + x) * 2, 2), 16); for (let r = 0; r < 8; r++) if (!(b >> (7 - r) & 1)) head.push([x - 63.5, 31.5 - p * 8 - r]); }
  const wasps = DANCE.map(f => { const l = []; for (let y = 0; y < 64; y++) { const row = parseInt(f.substr(y * 12, 12), 16); for (let x = 0; x < 48; x++) if (Math.floor(row / 2 ** (47 - x)) % 2) l.push([x - 24, 31.5 - y]); } return l; });
  const KICK = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0], HAT = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], STEP = 60 / 160 / 4;
  const LINE = [0, 0, 12, 0, 3, 0, 10, 12, 0, 0, 15, 12, 3, 5, 0, 7], SLIDE = [0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1], ACCENT = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0];
  const SHAPES = [
    (i, t) => { const q = head[i]; if (!q) return dust(i, t); const [x, y] = q, dome = 13 * Math.sqrt(Math.max(0, 1 - (x / 34) ** 2 - ((y + 1) / 34) ** 2)), feel = y > 18 && Math.abs(x) > 12 ? (Math.abs(x) - 12) / 33 : 0;
      put(x, y + feel * Math.sin(t * 2.1 + (x > 0 ? .9 : 0)) * 2.4, dome + feel * (8 + Math.sin(t * 1.7 + (x > 0 ? 2 : 0)) * 5), 1, 1, 0); },
    (i, t) => { if (i >= 1600) return dust(i, t); const pad = i / 100 | 0, k = i % 100, beat = t / STEP, now = Math.floor(beat) % 16, age = ((beat - pad) % 16 + 16) % 16, hit = KICK[pad] || HAT[pad], pop = hit ? Math.exp(-age * .75) : 0;
      put((pad % 4 - 1.5) * 14 + k % 10 * 1.12 - 5, (1.5 - (pad >> 2)) * 14 + 5 - (k / 10 | 0) * 1.12, pop * 11, 1.12, pad === now ? 1.3 : hit ? .75 + pop * .6 : .045, pad === now && !hit ? 2 : KICK[pad] ? 0 : hit ? 1 : 2); },
    (i, t) => { const c = i % 50, r = i / 50 | 0, f = c / 49, cut = .5 + .27 * Math.sin(t * .8), q = f / cut, gain = 1 / Math.sqrt((1 - q ** 4) ** 2 + (q * q / 2.6) ** 2), wob = 1 + .16 * Math.sin(t * 9 + c * 1.7) * Math.sin(t * 5.3 + c * .6), h = clamp(gain * 13 * wob, .6, 35), on = r < h, top = h > 2 && r + 1 >= h;
      put(c * 2.2 - 54, r * 1.6 - 27, 0, on ? 1.5 : 0, top ? 1.3 : .35 + .65 * r / h, top ? 1 : 0); },
    (i, t) => { const k = i / 9 | 0, a = i % 9, u = k / 199 * 15.999, s = u | 0, f = u - s, next = LINE[(s + 1) % 16], y = LINE[s] + (SLIDE[s] ? (next - LINE[s]) * soft(clamp((f - .1) / .9)) : 0), on = SLIDE[s] || f < .74, play = t / (STEP * 1.25) % 16, d = play - u, lit = d > 0 ? Math.exp(-d * .9) : 0, acc = ACCENT[s];
      const w = acc ? 2.5 : 1.75; put(u * 7.4 - 59, y * 3.6 - 25 + (a % 3 - 1) * w, (a / 3 | 0) * w - w + lit * 9 + Math.sin(u * .8 + t) * 5, on ? w * 1.02 : 0, .7 + lit * .8, acc ? 1 : lit > .75 ? 2 : 0); },
    (i, t) => { if (i >= 1716) return dust(i, t); const c = i % 39, r = i / 39 | 0, e = c === 0 || r === 0 || c === 38 || r === 43 || c + (43 - r) < 9, cutoff = c > 38 - 8 && r < 8 && (c - 30) + (7 - r) > 7, pin = r > 1 && r < 8 && c > 2 && c < 29 && c % 4 !== 2, amp = r > 14 && r < 38 && c > 3 && c < 35 ? 11.5 * Math.abs(Math.sin(c * .9 + 2) * Math.cos(c * .37) * (.72 + .28 * Math.sin(t * 5 + c))) + .5 : 0, wave = Math.abs(r - 26) < amp;
      put((c - 19) * 1.42, (21.5 - r) * 1.42, wave ? 3 : pin ? 1.5 : 0, cutoff ? 0 : 1.42, wave ? 1.15 : pin ? 1 : e ? .45 : .035, wave ? 0 : pin ? 1 : 2); },
    (i, t) => { const f = wasps[Math.floor(t / (STEP * 4) * 2) % 4], n = f.length, l = i / n | 0, q = f[i % n]; if (l > 1) return dust(i, t); put(q[0] * 1.08, q[1] * 1.08, l * -1.08 + 6 * (1 - Math.abs(q[0]) / 24), 1.08, l ? .5 : 1.05, 0); },
  ];
  /* how it is looked at, by shape: turn up, turn round, where on the screen (halves of it), its size against the view */
  const wide = () => innerWidth > 820, LOOK = [
    [[-.12, -.36, .42, .3, 1.32], [-.86, -.52, .42, -.02, .98], [-.16, -.42, .42, 0, 1.18], [-.3, -.5, .42, .04, 1.14], [-.2, -.52, .42, -.04, .86], [-.06, -.3, 0, .2, .7]],
    [[-.1, -.32, 0, .42, 1.42], [-.8, -.45, 0, .36, .98], [-.16, -.42, 0, .36, 1.3], [-.3, -.4, 0, .38, 1.26], [-.2, -.5, 0, .36, .92], [-.06, -.3, 0, .3, .98]]];
  const SIZE = [128, 60, 112, 122, 60, 54];
  let W = 1, H = 1, seen = true, now = 0, born = 0, last = 0; const mouse = [0, 0], ease = [0, 0];
  const copy = document.getElementById("copy"), steps = [...document.querySelectorAll("#steps li")];
  function size() { const r = Math.min(devicePixelRatio, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; gl.viewport(0, 0, cv.width, cv.height); }
  const LAST = SHAPES.length - 1, show = (e, o, y) => { e.style.opacity = o; e.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; e.style.visibility = o < .01 ? "hidden" : "visible"; };
  function frame(ms) {
    if (!seen) return; requestAnimationFrame(frame);
    const t = ms / 1000, dt = Math.min(.05, t - last); last = t; born ||= t;
    const goal = clamp((scrollY - tour.offsetTop) / Math.max(1, tour.offsetHeight - innerHeight)) * LAST; now += (goal - now) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - now) > 1.6) now = goal;
    const a = Math.min(LAST - 1, Math.floor(now)), f = clamp((now - a - .3) / .62), come = clamp((t - born - .15) / 2.1);
    for (let i = 0; i < N; i++) {
      const [r0, r1, r2, r3] = S[i], m = soft(clamp(f * 1.55 - r0 * .55)), o = i * 6; let x, y, z, s, c, h;
      if (m < 1) { SHAPES[a](i, t); [x, y, z, s, c, h] = out; }
      if (m > 0) { SHAPES[a + 1](i, t); if (m >= 1) [x, y, z, s, c, h] = out; else { x += (out[0] - x) * m; y += (out[1] - y) * m; z += (out[2] - z) * m; s += (out[3] - s) * m; c += (out[4] - c) * m; if (m > .5) h = out[5]; } }
      // under way it is a swarm: every pixel on its own curve, buzzing
      const fly = Math.sin(Math.PI * m), q = 1 - soft(clamp(come * 1.5 - r3 * .5)), b = fly + q * 2.2;
      if (b > .002) { const w = t * (1.3 + r1) + r2 * 6.28; x += b * (Math.sin(w) * 26 + (r1 - .5) * 62); y += b * (Math.cos(w * 1.2) * 18 + (r2 - .5) * 46); z += b * (Math.sin(w * .8 + r0 * 6) * 40 + r3 * 34); s = Math.max(s, .5 * Math.min(1, b)) * (1 - .3 * Math.min(1, b)); }
      data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = s; data[o + 4] = c * soft(come); data[o + 5] = h;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    ease[0] += (mouse[0] - ease[0]) * Math.min(1, dt * 4); ease[1] += (mouse[1] - ease[1]) * Math.min(1, dt * 4);
    const k = soft(f), L = LOOK[wide() ? 0 : 1], v = L[a].map((q, j) => q + (L[a + 1][j] - q) * k), px = SIZE[a] + (SIZE[a + 1] - SIZE[a]) * k, asp = W / H;
    const half = 300 * .24, room = wide() ? Math.min(half * asp * 1.02, half * 1.7 * px / 62) : Math.min(half * asp * 1.86, half * .92 * px / 62), sc = room * v[4] / px;
    const rx = v[0] + ease[1] * .12, ry = v[1] + ease[0] * .28 + Math.sin(t * .35) * .1 + Math.sin(Math.PI * k) * .9, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry);
    gl.uniformMatrix3fv(uRot, false, [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]); gl.uniform4f(uView, v[2] * half * asp, v[3] * half, 0, sc); gl.uniform2f(uAsp, 1 / (.24 * asp), 1 / .24);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, N);
    show(copy, 1 - clamp(now / .32), -now * 150);
    steps.forEach((e, i) => { const d = now - (i + 1), o = d < 0 ? clamp(1 + (d + .08) / .24) : i === LAST - 1 ? 1 : clamp(1 - (d - .2) / .2); show(e, o, d < 0 ? (1 - o) * 60 : (o - 1) * 60); });
  }
  document.documentElement.classList.add("film"); size(); new ResizeObserver(size).observe(cv);
  addEventListener("pointermove", e => { if (e.pointerType !== "touch") { mouse[0] = e.clientX / W * 2 - 1; mouse[1] = e.clientY / H * 2 - 1; } }, { passive: true });
  cv.addEventListener("webglcontextlost", () => { seen = false; document.documentElement.classList.remove("film"); for (const e of [copy, ...steps]) e.removeAttribute("style"); });
  seen = false; new IntersectionObserver(e => { const was = seen; seen = e[e.length - 1].isIntersecting; if (seen && !was) { last = performance.now() / 1000; requestAnimationFrame(frame); } }).observe(tour);
}
if (gl) try { film(); } catch (e) { console.warn("Film:", e); document.documentElement.classList.remove("film"); }
}
