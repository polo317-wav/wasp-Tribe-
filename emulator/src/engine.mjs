/**
 * The sound engine of the Wasptribe browser emulator: 16 mono parts, step sequencer, filters, insert and master effects.
 * It runs in an AudioWorklet, in a ScriptProcessor or in Node (tests). It is a model written by ear and textbook, not a
 * copy of the DSP: Korg's DSP code is not in here and was not measured for it.
 */
// Slots and names as on the device with Hacktribe: 1 to 18 Korg's own (without the two audio inputs), 19 to 274 Hacktribe's.
const FOUR = [["saw", "SAW", "SAW"], ["squ", "SQU", "SQUARE"], ["tri", "TRI", "TRI"], ["sin", "SINE", "SINE"]];
const X_STEPS = [-24, -20, -16, -12, -11, -10, -9, -8, -7, -6, -5, -2, -1, 0, 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 16, 20, 24];
const VPM_STEPS = [0.5, ...Array.from({ length: 32 }, (_, i) => i + 1)];
const bank = (first, prefix, mode) => FOUR.map(([w, n], i) => ({ name: `${prefix}-${n}`, slot: first + i, w, mode }));
export const OSCS = [
  { name: "SAW", slot: 1, w: "saw" }, { name: "PULSE", slot: 2, w: "squ" }, { name: "TRIANGLE", slot: 3, w: "tri" }, { name: "SINE", slot: 4, w: "sin" },
  ...bank(5, "UNI", "uni"), ...bank(9, "SYNC", "sync"),
  ...["HPF NOISE", "LPF NOISE", "LOFI NOISE", "REZ NOISE"].map((name, i) => ({ name, slot: 13 + i, w: "noi", mode: "noise", kind: i })),
  ...bank(19, "DUAL", "dual"), ...bank(23, "OCT", "oct"),
  { name: "CHIP-TRI 1", slot: 27, w: "tri", mode: "chip", bits: 4 }, { name: "CHIP-TRI 2", slot: 28, w: "tri", mode: "chip", bits: 3 },
  { name: "CHIP-PULSE", slot: 29, w: "pul", mode: "chip", bits: 4 }, { name: "CHIP-NOISE", slot: 30, w: "noi", mode: "chip", bits: 4 },
  ...bank(31, "RING", "ring"),
  ...FOUR.flatMap(([w, , n], i) => X_STEPS.map((s, k) => ({ name: `X-${n} ${s > 0 ? "+" : ""}${s}`, slot: 35 + i * 27 + k, w, mode: "x", ratio: 2 ** (s / 12) }))),
  ...FOUR.flatMap(([w, , n], i) => VPM_STEPS.map((r, k) => ({ name: `VPM-${n} ${r}`, slot: 143 + i * 33 + k, w, mode: "vpm", ratio: r }))),
];
// The 16 part filters in the firmware's order (type 1 to 16). m = the tap of the model, d = drive in the loop.
export const FILTER_TYPES = [
  { name: "OFF" },
  { name: "electribe LPF", k: "svf", m: "lp", d: 0.5 }, { name: "MS20 LPF", k: "svf", m: "lp", d: 3 }, { name: "MG LPF", k: "lad", m: "lp4", d: 1.4 },
  { name: "P5 LPF", k: "lad", m: "lp4", d: 0.6 }, { name: "OB LPF", k: "svf", m: "lp", d: 1 }, { name: "Acid LPF", k: "lad", m: "lp3", d: 1.8 },
  { name: "electribe HPF", k: "svf", m: "hp", d: 0.5 }, { name: "MS20 HPF", k: "svf", m: "hp", d: 3 }, { name: "P5 HPF", k: "lad", m: "hp4", d: 0.6 },
  { name: "OB HPF", k: "svf", m: "hp", d: 1 }, { name: "Acid HPF", k: "lad", m: "hp3", d: 1.8 },
  { name: "electribe BPF", k: "svf", m: "bp", d: 0.5 }, { name: "MS20 BPF", k: "svf", m: "bp", d: 3 }, { name: "P5 BPF", k: "lad", m: "bp4", d: 0.6 },
  { name: "OB BPF", k: "svf", m: "bp", d: 1 }, { name: "Acid BPF", k: "lad", m: "bp2", d: 1.8 },
];
/** What the LPF, HPF and BPF keys make of a type: the table of the synth-filters patch, 0 LPF, 1 HPF, 2 BPF. */
export function nextFilter(key, now) {
  const first = [1, 7, 12], last = [6, 11, 16], make = [0, 0, 1, 2, 3, 4, 5, 0, 1, 3, 4, 5, 0, 1, 3, 4, 5];
  const of = [[1, 2, 3, 4, 5, 6], [7, 8, 7, 9, 10, 11], [12, 13, 12, 14, 15, 16]];
  if (now === 0) return first[key];
  const family = now <= 6 ? 0 : now <= 11 ? 1 : 2;
  return family === key ? (now === last[key] ? 0 : now + 1) : of[key][make[now]];
}
export const MODS = [
  { name: "OFF" }, { name: "LFO TRI FILTER", w: "tri", to: "cut" }, { name: "LFO SAW FILTER", w: "saw", to: "cut" }, { name: "LFO SQU FILTER", w: "squ", to: "cut" },
  { name: "S&H FILTER", w: "sh", to: "cut" }, { name: "LFO TRI PITCH", w: "tri", to: "pit" }, { name: "LFO SQU PITCH", w: "squ", to: "pit" }, { name: "S&H PITCH", w: "sh", to: "pit" },
  { name: "LFO TRI LEVEL", w: "tri", to: "amp" }, { name: "LFO SQU LEVEL", w: "squ", to: "amp" }, { name: "EG PITCH", w: "eg", to: "pit" }, { name: "LFO TRI OSC", w: "tri", to: "osc" },
];
export const MFX = ["OFF", "Tap Delay Sync", "Big Hall", "XY Filter", "Beat Repeat", "Tube Drive"];
const TAP = { lp1: [0, 1, 0, 0, 0], lp2: [0, 0, 1, 0, 0], lp3: [0, 0, 0, 1, 0], lp4: [0, 0, 0, 0, 1], bp2: [0, 2, -2, 0, 0], bp4: [0, 0, 4, -8, 4], hp2: [1, -2, 1, 0, 0], hp3: [1, -3, 3, -1, 0], hp4: [1, -4, 6, -4, 1] };
const OUTS = ["lp4", "lp3", "lp2", "bp2", "hp2"];                      // the five outputs of I_filter
const hz = v => 18 * 2 ** (Math.max(0, Math.min(127, v)) / 127 * 9.9);
const tanh = x => (x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x));

/** Two integrators, 12 dB/oct. */
export class Svf {
  constructor() { this.a = 0; this.b = 0; }
  run(x, g, k, m, d) {
    // k = 2 is no resonance; what lifts it (2 - k) saturates, so a loud signal rings less, never more
    const lift = d > 1 ? tanh(this.a * d) / d - this.a : 0;
    const hp = (x - (g + k) * this.a + (2 - k) * lift - this.b) / (1 + g * (g + k));
    const bp = this.a + g * hp, lp = this.b + g * bp;
    this.a = tanh((bp + g * hp) / 4) * 4; this.b = lp + g * bp;
    return m === "lp" ? lp : m === "hp" ? hp : bp * (0.5 + k * 0.5);
  }
}
/** Four one-pole stages in a loop, the output mixed from the taps (12, 18, 24 dB/oct as LP, BP, HP). */
export class Ladder {
  constructor() { this.s = [0, 0, 0, 0]; this.y = 0; }
  run(x, g, res, m, d) {
    const G = g / (1 + g), s = this.s, G2 = G * G, S = (s[0] * G2 * G + s[1] * G2 + s[2] * G + s[3]) / (1 + g);
    const u = tanh((x * (1 + res * 0.25) - res * S) / (1 + res * G2 * G2) * d) / d;
    const c = TAP[m];
    let v = u, out = c[0] * u;
    for (let i = 0; i < 4; i++) { const t = (v - s[i]) * G, y = t + s[i]; s[i] = y + t; v = y; out += c[i + 1] * y; }
    return out;
  }
}

const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
function wave(w, p, dt, pw) {
  p -= Math.floor(p);
  if (w === "saw") return 2 * p - 1 - blep(p, dt);
  if (w === "sin") return Math.sin(p * 6.283185307);
  if (w === "tri") return 4 * Math.abs(p - 0.5) - 1;
  const h = w === "pul" ? pw : 0.5; let q = p - h; if (q < 0) q += 1;
  return (p < h ? 1 : -1) + blep(p, dt) - blep(q, dt);
}

export const newStep = () => ({ on: 0, note: 48, vel: 96, gate: 60 });
export const newPart = () => ({
  osc: 1, oscEdit: 0, filter: 0, cutoff: 127, reso: 20, egInt: 0, mod: 0, modSpeed: 60, modDepth: 0, attack: 0, decay: 64, ampEg: 1,
  level: 100, pan: 0, pitch: 0, glide: 0, ifx: 0, ifxOn: 0, ifxEdit: 100, send: 1, mute: 0, steps: Array.from({ length: 64 }, newStep),
});
export const newPattern = () => ({ name: "Init Pattern", tempo: 128, swing: 0, bars: 1, level: 100, mfx: 1, mfxOn: 0, x: 0.5, y: 0.4, parts: Array.from({ length: 16 }, newPart) });

/** The insert effect: one or two stages as in firmware/filters.mjs. EDIT 0 to 127 turns the mapped parameters. */
class Ifx {
  constructor(sr) { this.sr = sr; this.set(null); }
  set(fx) { this.fx = fx; this.f = [new Ladder(), new Ladder()]; this.c = [-1, -1]; this.g = [0, 0]; }
  /** The coefficients, once every 16 samples. */
  control(edit) {
    const fx = this.fx;
    for (let i = 0; i < 2; i++) {
      const s = fx.stages[i];
      if (s.unit === 10) {
        const map = fx.map.find(m => m.chain === i && m.param === 2);
        const want = map ? map.low + (map.high - map.low) * edit / 127 : s.params.frequency;
        this.c[i] = this.c[i] < 0 ? want : this.c[i] + (want - this.c[i]) * 0.04;
        this.g[i] = Math.tan(Math.PI * Math.min(hz(this.c[i]), this.sr * 0.45) / this.sr);
      }
    }
  }
  run(x) {
    const fx = this.fx;
    for (let i = 0; i < 2; i++) {
      const s = fx.stages[i];
      if (s.unit === 10) x = this.f[i].run(x, this.g[i], s.params.resonance * 0.0307, OUTS[s.params.output_select], 1);
      else if (s.unit === 16) x = tanh(x * (1 + s.params.drive / 9)) * (0.25 + s.params.output_level / 60);
    }
    return x;
  }
}

class Voice {
  constructor(sr) {
    this.sr = sr; this.ph = 0; this.ph2 = 0; this.ph3 = 0; this.nf = new Svf(); this.svf = new Svf(); this.lad = new Ladder(); this.ifx = new Ifx(sr);
    this.note = 48; this.to = 48; this.amp = 0; this.eg = 0; this.gate = 0; this.rise = 0; this.lfo = 0; this.sh = 0; this.pos = -1; this.vel = 0;
    this.cut = 60; this.lfsr = 1; this.noi = 0; this.acc = 0; this.first = true; this.peak = 0; this.lvl = 0; this.n = 0; this.g = 0; this.sliding = false; this.edit = 0; this.dt = 0; this.speed = 0; this.vca = 0; this.up = 0; this.relK = 0; this.decK = 0; this.pitch = 48;
  }
  on(note, vel, gate, slide, accent, part) {
    this.to = note;
    if (!slide || this.first) { this.note = note; this.rise = 1; this.eg = 1; this.pos = 0; this.first = false; if (this.amp < 1e-3) { this.ph = 0; this.ph2 = 0; } }
    this.n = 0; this.sliding = slide; this.vel = vel / 127; this.gate = gate; this.acc = accent;
    if (MODS[part.mod].w === "sh") this.sh = Math.random() * 2 - 1;
  }
  /** Envelope rates, modulation, pitch and filter coefficients, once every 16 samples. */
  control(part) {
    const sr = this.sr, glide = this.sliding ? Math.max(part.glide, 46) : part.glide;   // a slide takes its own time, else the GLIDE knob
    this.note += glide ? (this.to - this.note) * (1 - Math.exp(-16 / (sr * 0.0008 * 1.045 ** glide))) : this.to - this.note;
    const dec = 0.012 * 1.055 ** part.decay * (this.acc ? 0.6 : 1);
    this.up = 1 / (sr * (0.0006 + 0.00004 * 1.09 ** part.attack));
    this.relK = Math.exp(-1 / (sr * (part.ampEg ? Math.min(dec, 0.12) : 0.012)));
    this.decK = part.ampEg ? Math.exp(-1 / (sr * dec * 2)) : 1;
    this.eg *= Math.exp(-16 / (sr * dec));
    const mod = MODS[part.mod]; let mv = 0;
    if (mod.w) {
      this.lfo += 0.8 * 1.052 ** part.modSpeed / sr;
      if (this.lfo >= 1) { this.lfo -= 1; if (mod.w === "sh") this.sh = Math.random() * 2 - 1; }
      mv = (mod.w === "tri" ? 4 * Math.abs(this.lfo - 0.5) - 1 : mod.w === "saw" ? 1 - 2 * this.lfo : mod.w === "squ" ? (this.lfo < 0.5 ? 1 : -1) : mod.w === "eg" ? this.eg ** 3 : this.sh) * part.modDepth / 127;
    }
    this.pitch = this.note + part.pitch / 63 * 24 + (mod.to === "pit" ? mv * (mod.w === "eg" ? 36 : 12) : 0);
    this.dt = Math.min(440 * 2 ** ((this.pitch - 69) / 12) / sr, 0.45);
    this.speed = 2 ** ((this.pitch - 48) / 12) / sr;
    const edit = part.oscEdit / 127 + (mod.to === "osc" ? mv * 0.5 : 0); this.edit = edit < 0 ? 0 : edit > 1 ? 1 : edit;
    if (part.filter) {
      const c = part.cutoff + part.egInt / 63 * 90 * this.eg * (this.acc ? 1.45 : 1) + (mod.to === "cut" ? mv * 64 : 0);
      this.cut += (c - this.cut) * 0.28;
      this.g = Math.tan(Math.PI * Math.min(hz(this.cut), sr * 0.45) / sr);
    }
    this.vca = (0.35 + 0.65 * this.vel) * (mod.to === "amp" ? 1 + mv * 0.9 : 1) * (this.acc ? 1.2 : 1);
    if (part.ifxOn && this.ifx.fx) this.ifx.control(part.ifxEdit);
  }
  /** One sample. */
  run(part, osc, sample) {
    if ((this.n++ & 15) === 0) this.control(part);
    if (this.gate > 0) this.gate -= 1;
    if (this.rise) { this.amp += this.up; if (this.amp >= 1) { this.amp = 1; this.rise = 0; } }
    else this.amp *= this.gate > 0 ? this.decK : this.relK;
    if (this.amp < 1e-5 && !this.rise) { this.amp = 0; return 0; }
    const edit = this.edit;
    let x = 0;
    if (osc) {
      const dt = this.dt;
      this.ph += dt; if (this.ph >= 1) this.ph -= 1;
      const p = this.ph, w = osc.w;
      if (osc.mode === "dual" || osc.mode === "oct" || osc.mode === "ring") {
        const r = osc.mode === "dual" ? 1 + edit * 0.03 : osc.mode === "oct" ? 2 : 1 + Math.round(edit * 48) / 12;
        this.ph2 += dt * r; this.ph2 -= Math.floor(this.ph2);
        const a = wave(w, p, dt), b = wave(w, this.ph2, dt * r);
        x = osc.mode === "ring" ? a * (1 - edit) + a * b * edit * 1.4 : osc.mode === "dual" ? (a + b) * 0.55 : a * (1 - edit * 0.5) + b * edit * 0.7;
      } else if (osc.mode === "x") {
        this.ph2 += dt * osc.ratio; this.ph2 -= Math.floor(this.ph2);
        x = wave(w, p + wave("sin", this.ph2, dt) * edit * 0.5, dt) * (0.6 + 0.4 * wave(w, this.ph2, dt * osc.ratio));
      } else if (osc.mode === "vpm") {
        this.ph2 += dt * osc.ratio; this.ph2 -= Math.floor(this.ph2);
        x = wave(w, p + Math.sin(this.ph2 * 6.283185307) * edit * 1.2 * (0.3 + 0.7 * this.eg), dt);
      } else if (osc.mode === "uni") {
        this.ph2 += dt * (1 + edit * 0.012 + 0.002); this.ph2 -= Math.floor(this.ph2); this.ph3 += dt * (1 - edit * 0.012 - 0.0017); this.ph3 -= Math.floor(this.ph3);
        x = (wave(w, p, dt) + wave(w, this.ph2, dt) + wave(w, this.ph3, dt)) * 0.42;
      } else if (osc.mode === "sync") {
        x = wave(w, p * (1 + edit * 4), dt * (1 + edit * 4)) * 0.8;
      } else if (osc.mode === "noise") {
        const n = Math.random() * 2 - 1, c = 0.01 + edit * edit * 0.6, k = osc.kind;
        if (k === 2) { this.ph2 += c; if (this.ph2 >= 1) { this.ph2 -= 1; this.noi = n; } x = this.noi * 0.7; }
        else if (k === 3) x = this.nf.run(n, 0.02 + edit * 0.5, 0.08, "bp", 1) * 0.5;
        else { this.noi += (n - this.noi) * c; x = k ? this.noi * (1 + 1.2 / Math.sqrt(c) * 0.3) * 0.5 : (n - this.noi) * 0.6; }
      } else if (osc.mode === "chip") {
        if (w === "noi") { this.acc2 = (this.acc2 || 0) + dt * 16; while (this.acc2 >= 1) { this.acc2 -= 1; const b = (this.lfsr ^ this.lfsr >> (edit > 0.5 ? 6 : 1)) & 1; this.lfsr = this.lfsr >> 1 | b << 14; this.noi = this.lfsr & 1 ? 0.8 : -0.8; } x = this.noi; }
        else { const q = 2 ** (osc.bits - 1); x = Math.round(wave(w, p, dt, 0.5 - edit * 0.44) * q) / q; }
      } else x = wave(edit > 0.02 && w === "squ" ? "pul" : w, p, dt, 0.5 - edit * 0.45) * (w === "sin" || w === "tri" ? 1 : 0.8);
    } else if (sample && this.pos >= 0) {
      const from = edit * 0.95 * sample.data.length, at2 = from + this.pos, i = at2 | 0;
      if (i + 1 < sample.data.length) { const f = at2 - i; x = sample.data[i] * (1 - f) + sample.data[i + 1] * f; this.pos += sample.rate * this.speed; }
      else { this.pos = -1; this.amp = 0; this.rise = 0; }
    }
    const type = FILTER_TYPES[part.filter];                    // the part's filter
    if (part.filter) {
      const r = part.reso / 127;
      x = type.k === "svf" ? this.svf.run(x, this.g, 2 - r * 1.94, type.m, type.d) : this.lad.run(x, this.g, r * 4.05, type.m, type.d);
    }
    x *= this.amp * this.vca;
    if (part.ifxOn && this.ifx.fx) x = this.ifx.run(x);
    return x;
  }
}

/** Reads the MASTER FX and the touchpad. */
class Master {
  constructor(sr) {
    this.sr = sr; this.len = Math.ceil(sr * 2.2); this.d = [new Float32Array(this.len), new Float32Array(this.len)]; this.w = 0; this.mix = 0; this.lp = [0, 0];
    this.comb = [1557, 1617, 1491, 1422, 1277, 1356].map(n => ({ b: new Float32Array(Math.round(n * sr / 44100 * 1.6)), i: 0, s: 0 }));
    this.all = [225, 556, 441, 341].map(n => ({ b: new Float32Array(Math.round(n * sr / 44100)), i: 0 }));
    this.f = [new Svf(), new Svf()]; this.time = sr / 4; this.x = 0.5; this.y = 0.4; this.rep = -1; this.start = 0; this.g = 0.1;
  }
  run(l, r, p, out) {
    this.x += (p.x - this.x) * 0.002; this.y += (p.y - this.y) * 0.002;
    this.mix += ((p.mfxOn ? 1 : 0) - this.mix) * 0.002;
    const X = this.x, Y = this.y, m = this.mix, i = this.w, n = this.len, d = this.d, beat = this.sr * 60 / p.tempo;
    let a = l, b = r;
    if (p.mfx === 1) {
      const t = beat * [0.25, 0.5, 0.75, 1, 1.5][Math.min(4, X * 5 | 0)];
      this.time += (Math.min(t, n - 2) - this.time) * 0.0004;
      const q = (i - this.time + n) % n, k = q | 0, f = q - k, k1 = (k + 1) % n;
      const dl = d[0][k] * (1 - f) + d[0][k1] * f, dr = d[1][k] * (1 - f) + d[1][k1] * f;
      this.lp[0] += (dl - this.lp[0]) * 0.4; this.lp[1] += (dr - this.lp[1]) * 0.4;
      d[0][i] = tanh(l * m + this.lp[1] * Y * 0.92); d[1][i] = tanh(r * m * 0.7 + this.lp[0] * Y * 0.92);
      a = l + dl * 0.6; b = r + dr * 0.6;
    } else {
      d[0][i] = l; d[1][i] = r;
      if (p.mfx === 2) {
        const in1 = (l + r) * 0.06 * m, fb = 0.7 + X * 0.285; let sl = 0, sr2 = 0;
        this.comb.forEach((c, j) => { const y = c.b[c.i]; c.s += (y - c.s) * 0.55; c.b[c.i] = in1 + c.s * fb; if (++c.i >= c.b.length) c.i = 0; if (j & 1) sl += y; else sr2 += y; });
        let s = sl; this.all.forEach((c, j) => { if (j === 2) { sl = s; s = sr2; } const y = c.b[c.i]; c.b[c.i] = s + y * 0.5; s = y - s; if (++c.i >= c.b.length) c.i = 0; });
        a = l + sl * Y * 2.2; b = r + s * Y * 2.2;
      } else if (p.mfx === 3) {
        const low = X < 0.5, k = 2 - Y * 1.9; if ((i & 15) === 0) this.g = Math.tan(Math.PI * Math.min(hz(low ? 20 + X * 214 : (X - 0.5) * 220), this.sr * 0.45) / this.sr); const g = this.g;
        const fl = this.f[0].run(l, g, k, low ? "lp" : "hp", 1.2), fr = this.f[1].run(r, g, k, low ? "lp" : "hp", 1.2);
        a = l + (fl - l) * m; b = r + (fr - r) * m;
      } else if (p.mfx === 4) {
        const len = Math.max(64, beat * [0.5, 0.25, 0.125, 0.0625][Math.min(3, X * 4 | 0)] | 0);
        if (p.mfxOn && this.rep < 0) { this.rep = 0; this.start = i; }
        if (!p.mfxOn) this.rep = -1;
        if (this.rep >= 0 && this.rep < n - len) { const q = (this.start - len + this.rep % len + n * 2) % n; a = l * (1 - m) + d[0][q] * m; b = r * (1 - m) + d[1][q] * m; this.rep++; if (this.rep >= n - len * 2) this.rep = -1; }
      } else if (p.mfx === 5) { const g = 1 + X * 14, v = (0.4 + Y * 0.6) / (1 + X * 1.2); a = l + (tanh(l * g + 0.12 * X) * v - l) * m; b = r + (tanh(r * g + 0.12 * X) * v - r) * m; }
    }
    if (++this.w >= n) this.w = 0;
    out[0] = a; out[1] = b;
  }
}

/** Drums of our own for slots 501 to 516, made by formula. */
export function drumKit(sr = 48000) {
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

export class Engine {
  constructor(sr, effects = []) {
    this.sr = sr; this.effects = effects; this.pattern = newPattern(); this.samples = new Map(); this.playing = false; this.step = -1; this.left = 0; this.report = () => {};
    this.voices = Array.from({ length: 16 }, () => new Voice(sr)); this.master = new Master(sr); this.out = [0, 0]; this.fxOf = new Array(16).fill(0); this.duck = 0;
    this.oscs = new Map(OSCS.map(o => [o.slot, o])); this.metro = 0;
  }
  load(p) { this.pattern = p; this.fxOf.fill(-1); this.bind(); }
  bind() { this.pattern.parts.forEach((p, i) => { if (this.fxOf[i] !== p.ifx) { this.fxOf[i] = p.ifx; this.voices[i].ifx.set(this.effects[p.ifx - 1] ?? null); } }); }
  set(part, key, value) { if (part < 0) this.pattern[key] = value; else { this.pattern.parts[part][key] = value; if (key === "ifx") this.bind(); } }
  setStep(part, i, s) { this.pattern.parts[part].steps[i] = { ...s }; }
  sample(slot, rate, data) { if (data) this.samples.set(slot, { rate, data }); else this.samples.delete(slot); }
  play() { this.playing = true; this.step = -1; this.left = 0; }
  stop() { this.playing = false; this.step = -1; this.voices.forEach(v => { v.gate = 0; }); this.report({ step: -1 }); }
  trigger(part, note, vel, hold = 0.25) { this.voices[part].on(note, vel, this.sr * hold, false, false, this.pattern.parts[part]); }
  release(part) { this.voices[part].gate = 0; }
  stepLength(i) { const s = this.sr * 15 / this.pattern.tempo, w = this.pattern.swing / 100; return s * (i % 2 ? 1 - w : 1 + w); }
  advance() {
    const p = this.pattern, count = p.bars * 16;
    this.step = (this.step + 1) % count;
    const len = this.stepLength(this.step);
    this.left += len;
    p.parts.forEach((part, i) => {
      const s = part.steps[this.step]; if (!s.on || part.mute) return;
      const before = part.steps[(this.step + count - 1) % count], tied = before.on && before.gate > 96;
      // TIE holds into the next step; a tied step slides, velocity above 96 is an accent (as in the plugin WASP 303)
      this.voices[i].on(s.note, s.vel, s.gate > 96 ? len * 1.05 : len * Math.max(4, s.gate) / 96, tied && this.voices[i].amp > 0.001, part.acid && s.vel > 96, part);
    });
    this.report({ step: this.step });
  }
  process(L, R) {
    const p = this.pattern, n = L.length, vol = p.level / 127;
    for (let i = 0; i < n; i++) {
      if (this.playing) { if (this.left <= 0) this.advance(); this.left -= 1; }
      let l = 0, r = 0, dl = 0, dr = 0;
      for (let k = 0; k < 16; k++) {
        const v = this.voices[k]; if (v.amp === 0 && !v.rise) continue;
        const part = p.parts[k], osc = this.oscs.get(part.osc);
        const g = part.mute ? 0 : part.level / 127; v.lvl += (g - v.lvl) * 0.01;
        const x = v.run(part, osc, osc ? null : this.samples.get(part.osc)) * v.lvl;
        const a = (part.pan / 63 + 1) * 0.5, y = x * Math.SQRT2 * Math.sqrt(1 - a), z = x * Math.SQRT2 * Math.sqrt(a);
        if (part.send) { l += y; r += z; } else { dl += y; dr += z; }
        const q = x < 0 ? -x : x; if (q > v.peak) v.peak = q;
      }
      this.master.run(l * 0.5, r * 0.5, p, this.out);
      L[i] = tanh((this.out[0] + dl * 0.5) * vol * 1.3); R[i] = tanh((this.out[1] + dr * 0.5) * vol * 1.3);
    }
  }
}
