/** Drums of our own for slots 501 to 516, made by formula. */
export function drumKit(sr = 48000) {
  const tanh = x => (x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x));
  let seed = 23; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const make = (s, f) => { const d = new Float32Array(Math.round(sr * s)); let ph = 0; for (let i = 0; i < d.length; i++) d[i] = f(i / sr, dp => (ph += dp / sr, Math.sin(ph * 6.283185307)), i); return d; };
  const fade = (d) => { const n = Math.min(400, d.length); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= 0.95 / m; return d; };
  const hp = () => { let a = 0; return (x, c) => { a += (x - a) * c; return x - a; }; };
  const metal = (s, dec) => { const h = hp(), h2 = hp(); return make(s, t => { let x = 0; for (const f of [2050, 3073, 3690, 4431, 5400, 8010]) x += (t * f) % 1 < 0.5 ? 1 : -1; return h2(h(x / 6 + rnd() * 0.5, 0.75), 0.6) * Math.exp(-t / dec); }); };
  const kits = [
    ["W-KICK HARD", make(0.45, (t, o) => tanh(o(48 + 330 * Math.exp(-t * 38)) * 4.5 * Math.exp(-t * 5)) + rnd() * 0.3 * Math.exp(-t * 400))],
    ["W-KICK DEEP", make(0.6, (t, o) => o(43 + 130 * Math.exp(-t * 26)) * Math.exp(-t * 5.5))],
    ["W-KICK GABBER", make(0.5, (t, o) => tanh(o(52 + 520 * Math.exp(-t * 30)) * 14 * Math.exp(-t * 2.2)) * Math.min(1, (0.5 - t) * 12))],
    ["W-SNARE", (() => { const h = hp(); return make(0.3, (t, o) => o(185 + 90 * Math.exp(-t * 60)) * 0.6 * Math.exp(-t * 22) + h(rnd(), 0.25) * Math.exp(-t * 15)); })()],
    ["W-SNARE TEK", (() => { const h = hp(); return make(0.22, (t, o) => tanh((o(240 + 200 * Math.exp(-t * 90)) + h(rnd(), 0.4) * 1.4) * 2.5 * Math.exp(-t * 20))); })()],
    ["W-CLAP", (() => { const h = hp(); return make(0.35, t => h(rnd(), 0.12) * (t < 0.03 ? Math.exp(-(t % 0.01) * 260) : Math.exp(-(t - 0.03) * 17))); })()],
    ["W-HAT CLOSED", metal(0.09, 0.02)], ["W-HAT OPEN", metal(0.45, 0.13)], ["W-RIDE", metal(0.9, 0.3)],
    ["W-RIM", make(0.06, (t, o) => o(1720) * Math.exp(-t * 90))],
    ["W-TOM LOW", make(0.4, (t, o) => o(80 + 60 * Math.exp(-t * 20)) * Math.exp(-t * 8))], ["W-TOM HIGH", make(0.32, (t, o) => o(150 + 90 * Math.exp(-t * 20)) * Math.exp(-t * 10))],
    ["W-COWBELL", make(0.3, t => ((t * 562) % 1 < 0.5 ? 0.5 : -0.5) + ((t * 845) % 1 < 0.5 ? 0.5 : -0.5)).map((v, i) => v * Math.exp(-i / sr * 12))],
    ["W-NOISE HIT", make(0.5, t => rnd() * Math.exp(-t * 7))],
    ["W-ZAP", make(0.25, (t, o) => o(90 + 3800 * Math.exp(-t * 28)) * Math.exp(-t * 12))],
    ["W-HORN STAB", make(0.7, t => { let x = 0; for (const f of [220, 261.6, 329.6, 440]) x += (t * f * 1.003) % 1 + (t * f * 0.996) % 1 - 1; return tanh(x) * Math.exp(-t * 4.5); })],
  ];
  return kits.map(([name, d], i) => ({ slot: 501 + i, name, rate: sr, data: fade(d) }));
}
