// Wasptribe, AGPL-3.0-only: emulator/src/engine.mjs and live.mjs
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
const OSCS = [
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
const FILTER_TYPES = [
  { name: "OFF" },
  { name: "electribe LPF", k: "svf", m: "lp", d: 0.5 }, { name: "MS20 LPF", k: "svf", m: "lp", d: 3 }, { name: "MG LPF", k: "lad", m: "lp4", d: 1.4 },
  { name: "P5 LPF", k: "lad", m: "lp4", d: 0.6 }, { name: "OB LPF", k: "svf", m: "lp", d: 1 }, { name: "Acid LPF", k: "lad", m: "lp3", d: 1.8 },
  { name: "electribe HPF", k: "svf", m: "hp", d: 0.5 }, { name: "MS20 HPF", k: "svf", m: "hp", d: 3 }, { name: "P5 HPF", k: "lad", m: "hp4", d: 0.6 },
  { name: "OB HPF", k: "svf", m: "hp", d: 1 }, { name: "Acid HPF", k: "lad", m: "hp3", d: 1.8 },
  { name: "electribe BPF", k: "svf", m: "bp", d: 0.5 }, { name: "MS20 BPF", k: "svf", m: "bp", d: 3 }, { name: "P5 BPF", k: "lad", m: "bp4", d: 0.6 },
  { name: "OB BPF", k: "svf", m: "bp", d: 1 }, { name: "Acid BPF", k: "lad", m: "bp2", d: 1.8 },
  // 17 to 25, firmware/filter_types.s: the same filters, the firmware sets their range of cutoff and resonance
  { name: "GABBER LPF", k: "svf", m: "lp", d: 3 }, { name: "TRIBE LPF", k: "lad", m: "lp4", d: 1.4 }, { name: "FRENCH LPF", k: "lad", m: "lp3", d: 1.8 },
  { name: "GABBER HPF", k: "svf", m: "hp", d: 3 }, { name: "TRIBE HPF", k: "lad", m: "hp4", d: 0.6 }, { name: "FRENCH HPF", k: "lad", m: "hp3", d: 1.8 },
  { name: "GABBER BPF", k: "svf", m: "bp", d: 3 }, { name: "TRIBE BPF", k: "lad", m: "bp4", d: 0.6 }, { name: "FRENCH BPF", k: "lad", m: "bp2", d: 1.8 },
];
/** What the LPF, HPF and BPF keys make of a type: the table of the synth-filters patch, 0 LPF, 1 HPF, 2 BPF. */
function nextFilter(key, now) {
  const first = [1, 7, 12], last = [6, 11, 16], make = [0, 0, 1, 2, 3, 4, 5, 0, 1, 3, 4, 5, 0, 1, 3, 4, 5];
  const of = [[1, 2, 3, 4, 5, 6], [7, 8, 7, 9, 10, 11], [12, 13, 12, 14, 15, 16]];
  if (now === 0) return first[key];
  const family = now <= 6 ? 0 : now <= 11 ? 1 : 2;
  return family === key ? (now === last[key] ? 0 : now + 1) : of[key][make[now]];
}
const MODS = [
  { name: "OFF" }, { name: "LFO TRI FILTER", w: "tri", to: "cut" }, { name: "LFO SAW FILTER", w: "saw", to: "cut" }, { name: "LFO SQU FILTER", w: "squ", to: "cut" },
  { name: "S&H FILTER", w: "sh", to: "cut" }, { name: "LFO TRI PITCH", w: "tri", to: "pit" }, { name: "LFO SQU PITCH", w: "squ", to: "pit" }, { name: "S&H PITCH", w: "sh", to: "pit" },
  { name: "LFO TRI LEVEL", w: "tri", to: "amp" }, { name: "LFO SQU LEVEL", w: "squ", to: "amp" }, { name: "EG PITCH", w: "eg", to: "pit" }, { name: "LFO TRI OSC", w: "tri", to: "osc" },
];
const MFX = ["OFF", "Tap Delay Sync", "Big Hall", "XY Filter", "Beat Repeat", "Tube Drive", "Flanger", "Phaser", "Decimator", "Vinyl Break", "Reverse", "Ring Mod"];
/** The insert effects of the model. EDIT turns the amount or the rate. */
const INSERTS = ["Punch", "Overdrive", "Wave Folder", "Bit Crusher", "Decimator", "Ring Mod", "Chorus", "Flanger", "Phaser", "Short Delay", "Slicer", "Tilt EQ"].map((name, kind) => ({ name, group: "MEHR", kind }));
const BEATS = [["16", 15], ["32", 7.5], ["8 Tri", 20], ["16 Tri", 10], ["8", 30]];
/** Groove templates: how late a step comes (parts of a step) and how loud it is. */
const GROOVES = [
  { name: "OFF" }, { name: "Shuffle", t: [0, .33], v: [1, .8] }, { name: "Hard Swing", t: [0, .5], v: [1, .7] }, { name: "Laid Back", t: [0, .12, .18, .12], v: [1, .85, .95, .85] },
  { name: "Offbeat", t: [0], v: [.7, .6, 1.15, .6] }, { name: "Tribe Roll", t: [0, .1, 0, .2], v: [1.1, .55, .8, .65] }, { name: "Human", t: [0, .07, .03, .11, .02, .05, .08, .04], v: [1, .8, .93, .74, .97, .84, .9, .78] },
];
const TAP = { lp1: [0, 1, 0, 0, 0], lp2: [0, 0, 1, 0, 0], lp3: [0, 0, 0, 1, 0], lp4: [0, 0, 0, 0, 1], bp2: [0, 2, -2, 0, 0], bp4: [0, 0, 4, -8, 4], hp2: [1, -2, 1, 0, 0], hp3: [1, -3, 3, -1, 0], hp4: [1, -4, 6, -4, 1] };
const OUTS = ["lp4", "lp3", "lp2", "bp2", "hp2"];                      // the five outputs of I_filter
const hz = v => 18 * 2 ** (Math.max(0, Math.min(127, v)) / 127 * 9.9);
const tanh = x => (x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x));

/** Two integrators, 12 dB/oct. */
class Svf {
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
class Ladder {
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

const newStep = () => ({ on: 0, note: 48, vel: 96, gate: 60 });
const newPart = () => ({
  osc: 1, oscEdit: 0, filter: 0, cutoff: 127, reso: 20, egInt: 0, mod: 0, modSpeed: 60, modDepth: 0, attack: 0, decay: 64, ampEg: 1,
  level: 100, pan: 0, pitch: 0, glide: 0, ifx: 0, ifxOn: 0, ifxEdit: 100, send: 1, mute: 0,
  lastStep: 0, voice: 0, padVel: 1, scaleMode: 0, motion: 0, mot: null, groove: 0, grooveDepth: 100, accent: 2, sStart: 0, sEnd: 127, sLoop: 0, sGain: 0, sSlice: 0, steps: Array.from({ length: 64 }, newStep),
});
const newPattern = () => ({ name: "Init Pattern", tempo: 128, swing: 0, bars: 1, level: 100, mfx: 1, mfxOn: 0, x: 0.5, y: 0.4,
  beat: 0, key: 0, scale: 0, chord: 0, chainTo: -1, chainRepeat: 1, alt1314: 0, alt1516: 0, arp: 0, arpOn: 0, arpX: 0.5, arpY: 0.5, arpPart: 0, arpNote: 48, metro: 0, tube: 0, parts: Array.from({ length: 16 }, newPart) });

/** The insert effect: one or two stages. EDIT 0 to 127 turns the mapped parameters. */
class Ifx {
  constructor(sr) { this.sr = sr; this.set(null); }
  set(fx) { this.fx = fx; this.f = [new Ladder(), new Ladder()]; this.c = [-1, -1]; this.g = [0, 0]; this.e = 0; this.p = 0; this.h = 0; this.n = 0; this.q = [0, 0, 0, 0]; this.a = 0; this.b = 0; if (fx?.kind !== undefined && fx.kind > 5 && fx.kind < 10) this.d ??= new Float32Array(Math.ceil(this.sr * 0.5)); }
  /** The coefficients, once every 16 samples. */
  control(edit) {
    const fx = this.fx; this.e = edit / 127; if (!fx.stages) return;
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
  /** The further inserts: one function of the sample, EDIT and a little state. */
  more(kind, x) {
    const e = this.e, sr = this.sr, two = 6.283185307, abs = x < 0 ? -x : x;
    const late = t => { const d = this.d, n = d.length, q = (this.n - t * sr + n) % n, k = q | 0, f = q - k; return d[k] * (1 - f) + d[(k + 1) % n] * f; };
    const store = v => { this.d[this.n] = v; if (++this.n >= this.d.length) this.n = 0; };
    const lfo = f => { this.p += f / sr; if (this.p >= 1) this.p -= 1; return Math.sin(this.p * two); };
    if (kind === 0) { this.a += (abs - this.a) * 0.02; this.b += (abs - this.b) * 0.0008; return tanh(x * (1 + Math.max(0, this.a - this.b) * e * 9)); }
    if (kind === 1) return tanh(x * (1 + e * 22)) / (1 + e * 1.6);
    if (kind === 2) return Math.sin(x * (1.2 + e * 9)) * 0.7;
    if (kind === 3) { const q = 2 ** (7 - e * 6); return Math.round(x * q) / q; }
    if (kind === 4) { if (++this.n > e * e * 60) { this.n = 0; this.h = x; } return this.h; }
    if (kind === 5) return x * lfo(20 * 2 ** (e * 7.5)) * 1.3;
    if (kind === 6) { const y = late(0.014 + 0.004 * lfo(0.2 + e * 3)); store(x); return (x + y) * 0.7; }
    if (kind === 7) { const y = late(0.0045 + 0.0038 * lfo(0.05 + e * e * 5)); store(x + y * 0.65); return (x + y) * 0.65; }
    if (kind === 8) { const g = 0.55 + 0.4 * lfo(0.05 + e * e * 6); let y = x + this.h * 0.5; for (let i = 0; i < 4; i++) { const o = y * -g + this.q[i]; this.q[i] = o * g + y; y = o; } this.h = y; return (x + y) * 0.7; }
    if (kind === 9) { const y = late(0.02 + e * 0.44); store(x + y * 0.5); return x + y * 0.6; }
    if (kind === 10) { this.p += (2 + e * 26) / sr; if (this.p >= 1) this.p -= 1; this.a += ((this.p < 0.5 ? 1 : 0) - this.a) * 0.02; return x * this.a; }
    this.a += (x - this.a) * 0.06; return this.a * 2 * (1 - e) + (x - this.a) * 2 * e;
  }
  run(x) {
    const fx = this.fx;
    if (!fx.stages) return this.more(fx.kind, x);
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
    this.cut = 60; this.lfsr = 1; this.noi = 0; this.acc = 0; this.first = true; this.peak = 0; this.lvl = 0; this.n = 0; this.g = 0; this.sliding = false; this.edit = 0; this.dt = 0; this.speed = 0; this.vca = 0; this.up = 0; this.last = 0; this.res = 0; this.cut = false; this.fade = Math.exp(-1 / (sr * 0.002)); this.gl = 1; this.gr = 1; this.tl = 1; this.tr = 1; this.snd = 1; this.slice = -1; this.owner = -1; this.relK = 0; this.decK = 0; this.pitch = 48;
  }
  on(note, vel, gate, slide, accent, part) {
    this.to = note; if (!slide) this.cut = true;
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
      const c = part.cutoff + part.egInt / 63 * 90 * this.eg * (this.acc ? 1 + part.accent * 0.22 : 1) + (mod.to === "cut" ? mv * 64 : 0);
      this.cut += (c - this.cut) * 0.28;
      this.g = Math.tan(Math.PI * Math.min(hz(this.cut), sr * 0.45) / sr);
    }
    this.vca = (0.35 + 0.65 * this.vel) * (mod.to === "amp" ? 1 + mv * 0.9 : 1) * (this.acc ? 1 + part.accent * 0.1 : 1);
    if (part.ifxOn && this.ifx.fx) this.ifx.control(part.ifxEdit);
  }
  /** One sample. Where the sound is cut (new note, end of a sample, another oscillator or filter) the jump fades out in 2 ms. */
  run(part, osc, sample) {
    const y = this.raw(part, osc, sample);
    if (this.cut) { this.cut = false; this.res = this.last - y; }
    this.last = y + this.res; this.res *= this.fade; if (this.res < 1e-5 && this.res > -1e-5) this.res = 0;
    return this.last;
  }
  get silent() { return this.amp === 0 && !this.rise && this.res === 0 && !this.cut; }
  raw(part, osc, sample) {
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
      const all = sample.data.length; let start = part.sStart / 127 * all, end = Math.max(start + 32, part.sEnd / 127 * all);
      if (part.sSlice && this.slice >= 0) { const n = (end - start) / 16; start += n * this.slice; end = start + n; }
      const from = start + edit * 0.95 * (end - start), wrap = part.sLoop && from + this.pos >= end - 2; if (wrap) { this.pos = sample.loop ?? 0; this.cut = true; }
      const at2 = from + this.pos, i = at2 | 0;
      if (i + 1 < all && at2 < end) { const f = at2 - i; x = (sample.data[i] * (1 - f) + sample.data[i + 1] * f) * (part.sGain ? 2 : 1); this.pos += sample.rate * this.speed; }
      else { this.pos = -1; this.amp = 0; this.rise = 0; this.cut = true; }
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
    this.f = [new Svf(), new Svf()]; this.time = sr / 4; this.x = 0.5; this.y = 0.4; this.rep = -1; this.rlen = 1; this.loops = 0; this.start = 0; this.g = 0.1; this.ap = [[0, 0, 0, 0], [0, 0, 0, 0]]; this.fb = [0, 0]; this.p = 0; this.hold = [0, 0]; this.cnt = 0; this.pos = 0; this.last = [0, 0]; this.res = [0, 0]; this.fade = Math.exp(-1 / (sr * 0.003)); this.cut = false; this.type = -1;
  }
  run(l, r, p, out) {
    this.x += (p.x - this.x) * 0.002; this.y += (p.y - this.y) * 0.002;
    this.mix += ((p.mfxOn ? 1 : 0) - this.mix) * 0.002;
    const X = this.x, Y = this.y, m = this.mix, i = this.w, n = this.len, d = this.d, beat = this.sr * 60 / p.tempo;
    let a = l, b = r; if (this.type !== p.mfx) { this.type = p.mfx; this.cut = true; }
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
        for (let j = 0; j < 6; j++) { const c = this.comb[j], y = c.b[c.i]; c.s += (y - c.s) * 0.55; c.b[c.i] = in1 + c.s * fb; if (++c.i >= c.b.length) c.i = 0; if (j & 1) sl += y; else sr2 += y; }
        let s = sl; for (let j = 0; j < 4; j++) { const c = this.all[j]; if (j === 2) { sl = s; s = sr2; } const y = c.b[c.i]; c.b[c.i] = s + y * 0.5; s = y - s; if (++c.i >= c.b.length) c.i = 0; }
        a = l + sl * Y * 2.2; b = r + s * Y * 2.2;
      } else if (p.mfx === 3) {
        const low = X < 0.5, k = 2 - Y * 1.9; if ((i & 15) === 0) this.g = Math.tan(Math.PI * Math.min(hz(low ? 20 + X * 214 : (X - 0.5) * 220), this.sr * 0.45) / this.sr); const g = this.g;
        const fl = this.f[0].run(l, g, k, low ? "lp" : "hp", 1.2), fr = this.f[1].run(r, g, k, low ? "lp" : "hp", 1.2);
        a = l + (fl - l) * m; b = r + (fr - r) * m;
      } else if (p.mfx === 4) {
        const len = Math.max(64, beat * [0.5, 0.25, 0.125, 0.0625][Math.min(3, X * 4 | 0)] | 0);
        if (p.mfxOn && this.rep < 0) { this.rep = 0; this.start = i; this.rlen = len; this.cut = true; }
        if (!p.mfxOn && this.rep >= 0) { this.rep = -1; this.cut = true; }
        if (this.rep >= 0) { if (this.rep >= this.rlen) { this.rep = 0; this.rlen = len; this.cut = true; if (++this.loops * this.rlen > n / 2) { this.loops = 0; this.start = i; } } const q = (this.start - this.rlen + this.rep + n * 2) % n; a = l * (1 - m) + d[0][q] * m; b = r * (1 - m) + d[1][q] * m; this.rep++; }
      } else if (p.mfx === 6 || p.mfx === 7 || p.mfx === 11) {
        this.p += (p.mfx === 11 ? 30 * 2 ** (X * 7) : 0.05 + X * X * 6) / this.sr; if (this.p >= 1) this.p -= 1; const o = Math.sin(this.p * 6.283185307);
        if (p.mfx === 11) { a = l * (1 - m * Y) + l * o * m * Y * 1.3; b = r * (1 - m * Y) + r * o * m * Y * 1.3; }
        else if (p.mfx === 6) for (let c = 0; c < 2; c++) { const q = (i - (0.0048 + 0.004 * o) * this.sr + n) % n, k = q | 0, f = q - k, y = d[c][k] * (1 - f) + d[c][(k + 1) % n] * f; d[c][i] = tanh(d[c][i] + y * Y * 0.85 * m); const v = (c ? r : l) + y * 0.75 * m; if (c) b = v; else a = v; }
        else for (let c = 0; c < 2; c++) { const g = 0.5 + 0.44 * o, s = this.ap[c], dry = c ? r : l; let y = dry + this.fb[c] * Y * 0.8; for (let j = 0; j < 4; j++) { const z = y * -g + s[j]; s[j] = z * g + y; y = z; } this.fb[c] = tanh(y); const v = dry + y * 0.8 * m; if (c) b = v; else a = v; }
      } else if (p.mfx === 8) {
        if (++this.cnt > X * X * 70) { this.cnt = 0; const q = 2 ** (9 - Y * 7); this.hold[0] = Math.round(l * q) / q; this.hold[1] = Math.round(r * q) / q; }
        a = l + (this.hold[0] - l) * m; b = r + (this.hold[1] - r) * m;
      } else if (p.mfx === 9 || p.mfx === 10) {
        const len = Math.max(64, Math.min(n / 2, beat * [2, 1, 0.5, 0.25][Math.min(3, X * 4 | 0)]) | 0);
        if (!p.mfxOn) { if (this.rep >= 0) { this.rep = -1; this.cut = true; } } else if (this.rep < 0) { this.rep = 0; this.start = i; this.pos = 0; this.rlen = len; this.cut = true; }
        if (this.rep >= 0) {
          this.rep++; let q, still = 1;
          if (p.mfx === 9) { const speed = Math.max(0, 1 - this.rep / (this.sr * (0.2 + (1 - X) * 1.6))); this.pos += speed; still = Math.min(1, speed * 6); q = (this.start + this.pos) % n; }
          else { if (this.rep >= this.rlen) { this.rep = 0; this.start = i; this.rlen = len; this.cut = true; } q = (this.start - 1 - this.rep + n * 2) % n; }
          const k = q | 0, g = m * (p.mfx === 9 ? still : 0.3 + Y * 0.7); a = l * (1 - m) + d[0][k] * g; b = r * (1 - m) + d[1][k] * g;
        }
      } else if (p.mfx === 5) { const g = 1 + X * 14, v = (0.4 + Y * 0.6) / (1 + X * 1.2); a = l + (tanh(l * g + 0.12 * X) * v - l) * m; b = r + (tanh(r * g + 0.12 * X) * v - r) * m; }
    }
    if (this.cut) { this.cut = false; this.res[0] = this.last[0] - a; this.res[1] = this.last[1] - b; }
    a += this.res[0]; b += this.res[1]; this.res[0] *= this.fade; this.res[1] *= this.fade; if (Math.abs(this.res[0]) + Math.abs(this.res[1]) < 1e-5) this.res[0] = this.res[1] = 0;
    if (++this.w >= n) this.w = 0;
    out[0] = this.last[0] = a; out[1] = this.last[1] = b;
  }
}

/** Drums of our own for slots 501 to 516, made by formula. */
function drumKit(sr = 48000) {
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

const copy = o => JSON.parse(JSON.stringify(o));
class Engine {
  constructor(sr, effects = []) {
    this.sr = sr; this.effects = effects; this.samples = new Map(); this.playing = false; this.step = -1; this.total = -1; this.left = 0; this.report = () => {};
    this.voices = Array.from({ length: 16 }, () => new Voice(sr)); this.extra = Array.from({ length: 8 }, () => new Voice(sr)); this.master = new Master(sr); this.out = [0, 0]; this.fxOf = new Array(16).fill(0);
    this.oscs = new Map(OSCS.map(o => [o.slot, o])); this.click = 0; this.clickP = 0; this.late = []; this.next = null; this.stay = -1; this.arpLeft = 0; this.arpN = 0;
    this.each = [...this.voices, ...this.extra]; this.vol = -1; this.tube = 0; this.near = 1 - Math.exp(-1 / (sr * 0.004));
    this.pattern = null; this.load(newPattern());
  }
  load(p, own = false) { this.pattern = own ? p : copy(p); this.base = this.pattern.parts.map(q => ({ ...q })); this.fxOf.fill(-1); this.bind(); for (const v of this.each) v.cut = v.amp > 0; }
  /** The next pattern: it starts where this one ends. */
  queue(p) { if (!p || this.playing) this.next = p && copy(p); else this.load(p); }
  bind() { this.pattern.parts.forEach((p, i) => { if (this.fxOf[i] !== p.ifx) { this.fxOf[i] = p.ifx; this.voices[i].ifx.set(this.effects[p.ifx - 1] ?? null); } }); }
  set(part, key, value) {
    if (part < 0) { this.pattern[key] = value; return; }
    this.pattern.parts[part][key] = value; this.base[part][key] = value;
    if (key === "ifx") this.bind(); if (key === "osc" || key === "filter" || key === "ifx" || key === "ifxOn") { this.voices[part].cut = true; for (const v of this.extra) if (v.owner === part) v.cut = true; } if (key === "motion" || key === "mot") this.still(part);
  }
  setStep(part, i, s) { this.pattern.parts[part].steps[i] = { ...s }; }
  sample(slot, rate, data) { if (data) this.samples.set(slot, { rate, data }); else this.samples.delete(slot); }
  /** The values without the motion sequence. */
  still(part) { const p = this.pattern.parts[part]; for (const k in p.mot ?? {}) p[k] = this.base[part][k]; }
  play() { this.playing = true; this.step = this.total = -1; this.left = 0; this.stay = -1; }
  stop() { this.playing = false; this.step = this.total = -1; this.late = []; this.stay = -1; for (const v of [...this.voices, ...this.extra]) v.gate = 0; for (let i = 0; i < 16; i++) this.still(i); if (this.next) { this.load(this.next, true); this.next = null; this.report({ step: -1, loaded: true }); } else this.report({ step: -1 }); }
  /** STEP JUMP: goes to a step and stays on it until jump(-1). */
  jump(n) { this.stay = n; if (n < 0) return; this.total = n - 1; if (this.playing) this.left = 0; }
  spare(part) {
    const v = this.extra.find(q => q.silent) ?? this.extra.reduce((a, b) => (a.amp < b.amp ? a : b)), p = this.pattern.parts[part];
    v.owner = part; v.first = true; v.lvl = p.level / 127; const fx = this.effects[p.ifx - 1] ?? null; if (v.ifx.fx !== fx) v.ifx.set(fx); return v;
  }
  /** One note or a chord. POLY parts leave the notes before ringing. */
  sound(part, notes, vel, gate, slide = false, accent = false, slice = -1) {
    const p = this.pattern, q = p.parts[part], main = this.voices[part];
    for (const [on, a, b] of [[p.alt1314, 12, 13], [p.alt1516, 14, 15]]) if (on && (part === a || part === b)) { const o = part === a ? b : a; for (const v of [this.voices[o], ...this.extra.filter(e => e.owner === o)]) { v.gate = 0; v.amp = 0; v.rise = 0; v.cut = true; } }
    notes.forEach((n, k) => { const v = k || (q.voice > 1 && !slide && (main.amp > 0.01 || main.rise)) ? this.spare(part) : main; v.slice = slice; v.on(n, vel, gate, k ? false : slide, accent, q); });
  }
  trigger(part, note, vel, hold = 0.25) { this.sound(part, Array.isArray(note) ? note : [note], vel, this.sr * hold); }
  release(part) { this.voices[part].gate = 0; for (const v of this.extra) if (v.owner === part) v.gate = 0; }
  stepLength(i) { const s = this.sr * BEATS[this.pattern.beat][1] / this.pattern.tempo, w = this.pattern.swing / 100; return s * (i % 2 ? 1 - w : 1 + w); }
  advance() {
    if (this.stay >= 0) this.total = this.stay - 1;
    let p = this.pattern, count = p.bars * 16, loaded = false;
    if (this.next && this.total >= 0 && (this.total + 1) % count === 0) { this.load(this.next, true); this.next = null; this.total = -1; p = this.pattern; count = p.bars * 16; loaded = true; }
    this.total++; this.step = this.total % count;
    const len = this.stepLength(this.step);
    this.left += len;
    if (p.metro && this.step % 4 === 0) { this.click = 1; this.clickP = this.step % 16 ? 1100 : 1700; }
    p.parts.forEach((part, i) => {
      const own = part.lastStep ? (p.bars - 1) * 16 + part.lastStep : count, at = this.total % own, s = part.steps[at];
      if (part.motion && part.mot) for (const k in part.mot) { const v = part.mot[k][at]; if (v !== null && v !== undefined && (part.motion === 1 || s.on)) part[k] = v; }
      if (!s.on || part.mute) return;
      const before = part.steps[(at + own - 1) % own], tied = before.on && before.gate > 96, g = GROOVES[part.groove], d = part.grooveDepth / 127, up = part.scaleMode ? p.key : 0;
      const vel = g.v ? Math.max(1, Math.min(127, s.vel * (1 + (g.v[at % g.v.length] - 1) * d))) : s.vel, wait = g.t ? g.t[at % g.t.length] * d * len : 0;
      // TIE holds into the next step; a tied step slides, velocity above 96 is an accent (as in WASP 303)
      const go = () => this.sound(i, [s.note + up, ...(s.more ?? []).map(n => n + up)], vel, s.gate > 96 ? len * 1.05 : len * Math.max(4, s.gate) / 96, tied && this.voices[i].amp > 0.001, !!part.acid && s.vel > 96, at % 16);
      if (wait >= 1) this.late.push([wait, go]); else go();
    });
    this.report({ step: this.step, loaded });
  }
  /** GATE ARP: the part plays as long as the finger is on the pad, X the speed, Y the length. */
  arp() {
    const p = this.pattern, len = this.sr * 60 / p.tempo * [1, 0.5, 1 / 3, 0.25, 1 / 6, 0.125][Math.min(5, p.arpX * 6 | 0)], n = this.arpN++;
    const add = [0, n % 2 * 12, [0, 12, 24, 12][n % 4], [0, 7, 12, 19][n % 4], [0, 12, -12, 0, 24][Math.random() * 5 | 0]][p.arp];
    this.arpLeft += len; this.sound(p.arpPart, [p.arpNote + add], 104, len * (0.1 + p.arpY * 0.85));
  }
  process(L, R) {
    const n = L.length, each = this.each, near = this.near;
    for (let i = 0; i < n; i++) {
      if (this.playing) { if (this.left <= 0) this.advance(); this.left -= 1; }
      if (this.late.length) { for (let j = this.late.length - 1; j >= 0; j--) if ((this.late[j][0] -= 1) <= 0) { const go = this.late[j][1]; this.late.splice(j, 1); go(); } }
      const p = this.pattern;
      if (p.arpOn) { if (this.arpLeft <= 0) this.arp(); this.arpLeft -= 1; } else if (this.arpLeft) { this.arpLeft = 0; this.arpN = 0; }
      let l = 0, r = 0, dl = 0, dr = 0;
      for (let k = 0; k < 24; k++) {
        const v = each[k]; if (v.amp === 0 && !v.rise && v.res === 0 && !v.cut) continue;
        const part = p.parts[k < 16 ? k : v.owner], osc = this.oscs.get(part.osc);
        const g = part.mute ? 0 : part.level / 127; v.lvl += (g - v.lvl) * 0.01;
        const x = v.run(part, osc, osc ? null : this.samples.get(part.osc)) * v.lvl;
        if ((v.n & 15) === 1) { const a = (part.pan / 63 + 1) * 0.5; v.tl = Math.sqrt(2 - 2 * a); v.tr = Math.sqrt(2 * a); }
        v.gl += (v.tl - v.gl) * near; v.gr += (v.tr - v.gr) * near; v.snd += (part.send - v.snd) * near;
        const y = x * v.gl, z = x * v.gr, w = v.snd; l += y * w; r += z * w; dl += y * (1 - w); dr += z * (1 - w);
      }
      this.master.run(l * 0.5, r * 0.5, p, this.out);
      this.vol = this.vol < 0 ? p.level : this.vol + (p.level - this.vol) * near; this.tube += (p.tube - this.tube) * near;
      const vol = this.vol / 127 * 1.3, tube = this.tube; let a = (this.out[0] + dl * 0.5) * vol, b = (this.out[1] + dr * 0.5) * vol;
      if (tube > 0.001) { const g = 1 + tube * 0.4, o = 0.02 * tube; a = (tanh(a * g + o) - tanh(o)) / (1 + tube * 0.12); b = (tanh(b * g + o) - tanh(o)) / (1 + tube * 0.12); }
      if (this.click > 0.001) { this.click *= 0.9985; this.clickT = (this.clickT || 0) + this.clickP / this.sr; const c = Math.sin(this.clickT * 6.283185307) * this.click * 0.25; a += c; b += c; }
      L[i] = tanh(a); R[i] = tanh(b);
    }
  }
}

/**
 * The sound of the emulator that runs the real firmware. The firmware starts every note itself and moves pitch, envelope, filter, modulation
 * and motion as on the device; what it tells its DSP arrives here as events (emulator/arm/machine.c). Korg's DSP program does not run:
 * oscillators, filters and effects are the models of engine.mjs, so the timing is the firmware's and the tone is a likeness.
 */

const KIND = { OFF: 0, GATE: 1, NOTE: 2, BEND: 3, FILTER: 4, PART: 5, EDIT: 6, LOAD: 7, FX: 8, TEMPO: 9 };
// insert units of the DSP and the model that comes closest; 0x0a and 0x10 are built from their own parameters
const INSERT = { 1: 0, 2: 0, 3: 0, 5: 0, 6: 11, 7: 11, 8: 1, 9: 4, 15: 1, 17: 6, 18: 7, 19: 8, 20: 10, 21: 10, 22: 5, 24: 9 };
const MASTER = { 0x2c: 3, 0x2d: 3, 0x2e: 5, 0x2f: 5, 0x31: 6, 0x32: 6, 0x33: 7, 0x34: 7, 0x35: 11, 0x36: 2, 0x37: 2, 0x38: 2, 0x39: 2, 0x3a: 2, 0x3b: 1, 0x3c: 1, 0x3d: 4, 0x3e: 8, 0x3f: 4, 0x40: 9 };
const TAPS = ["lp4", "lp3", "lp2", "bp2", "hp2"], LEAD = 0.045;
const soft = x => (x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x));

class Live {
  constructor(sr) {
    this.sr = sr; const e = new Engine(sr, INSERTS); this.oscs = new Map(OSCS.map(o => [o.slot, o])); this.samples = new Map(); this.master = e.master; this.sources = e.each;
    const spare = [new Engine(sr, INSERTS), new Engine(sr, INSERTS)];              // their voices bring the insert effects, two for each part
    this.inserts = Array.from({ length: 32 }, (_, i) => spare[i >> 4].voices[i & 15].ifx);
    this.voice = this.sources.map(v => { const neutral = { ...newPart(), osc: 0, attack: 0, decay: 100, ampEg: 0, filter: 0, sEnd: 127 }; v.ifx = null; return { v, neutral, part: 0, osc: null, sample: null, vel: 0, bend: 0, on: false }; });
    this.part = Array.from({ length: 16 }, () => ({ osc: 501, type: 0, edit: 0, ifxEdit: 100, level: 0, want: 0, c: 0.96, g: 1, r: 0, left: 0.7, right: 0.7, gl: 0.7, gr: 0.7, ifx: 0, send: 0, svf: new Svf(), lad: new Ladder(), sum: 0, busy: 0 }));
    this.unit = new Array(33).fill(0); this.fx = Array.from({ length: 33 }, () => new Float32Array(32)); this.p = { ...newPattern(), mfx: 1, mfxOn: 0 };
    this.queue = []; this.clock = -1; this.out = [0, 0]; this.vol = 1; this.peak = [0, 0]; this.n = 0; this.report = () => {};
  }
  message(d) {
    if (d.sample) { const s = d.sample, n = s.stereo ? s.pcm.length >> 1 : s.pcm.length, data = new Float32Array(n); for (let i = 0; i < n; i++) data[i] = (s.stereo ? (s.pcm[2 * i] + s.pcm[2 * i + 1]) / 2 : s.pcm[i]) / 32768 * s.gain; this.samples.set(s.slot, { rate: s.rate, data, ...(s.loop >= 0 ? { loop: s.stereo ? s.loop >> 1 : s.loop } : {}) }); return; }
    if (d.reset) { this.queue = []; this.clock = -1; for (const v of this.voice) { v.on = false; v.v.gate = 0; } return; }
    if (d.heads) this.heads(d.heads);
    const e = d.events; for (let i = 0; i < e.length; i += 6) this.queue.push(e.subarray(i, i + 6));
    const want = d.now / 1000 - LEAD; if (this.clock < 0 || Math.abs(want - this.clock) > 0.08) this.clock = want; else this.clock += (want - this.clock) * 0.02;
  }
  heads(h) {
    const v = new DataView(h.buffer, h.byteOffset);
    this.part.forEach((p, i) => { const o = i * 48; p.osc = v.getUint16(o + 8, true) + 1; p.edit = h[o + 11] / 127; if (p.type !== h[o + 12]) { p.type = h[o + 12]; p.svf.a = p.svf.b = 0; p.lad.s.fill(0); } p.ifxEdit = h[o + 34]; });
    this.p.tempo = Math.max(20, v.getUint16(768 + 2, true) / 10); this.p.x = h[768 + 30] / 127; this.p.y = h[768 + 31] / 127;
  }
  event(e) {
    const a = e[2], b = e[3], v = this.voice[a];
    switch (e[1]) {
      case KIND.GATE: {
        const p = this.part[b]; v.part = b; v.osc = this.oscs.get(p.osc) ?? null; v.sample = v.osc ? null : this.samples.get(p.osc) ?? null; v.vel = e[4] / (v.osc ? 0.0461 : 0.5); v.on = true;   // full velocity as the firmware sends it for its two kinds of voice
        v.neutral.oscEdit = p.edit * 127; v.neutral.sLoop = v.sample?.loop === undefined ? 0 : 1; const n = e[5] - (v.osc ? 0 : 12); v.v.first = true; v.v.on(n + v.bend, 127, 1e12, false, false, v.neutral); break;
      }
      case KIND.OFF: v.on = false; v.v.gate = 0; break;
      case KIND.NOTE: v.note = b; v.v.to = v.v.note = b + v.bend - (v.osc ? 0 : 12); break;
      case KIND.BEND: v.v.to = v.v.note += b - v.bend; v.bend = b; break;
      case KIND.FILTER: { const p = this.part[a], c = Math.min(0.999, Math.max(1e-4, b)); p.c = c; p.want2 = Math.tan(Math.min(Math.asin(c) * 48000 / this.sr, 1.45)); p.r = Math.min(1, Math.max(0, e[4])); break; }
      case KIND.PART: { const p = this.part[a], x = e[4]; if (b === 0x23) p.want = x; else if (b === 0x5c) p.ifx = x > 0.5 ? 1 : 0; else if (b === 0x5f) p.left = x; else if (b === 0x60) p.right = x; else if (b === 0x63) p.send = x > 0.5 ? 1 : 0; break; }
      case KIND.EDIT: v.neutral.oscEdit = Math.min(127, Math.max(0, b * 127)); break;
      case KIND.LOAD:
        this.unit[a] = b; this.fx[a].fill(0);
        if (a === 32) { if (MASTER[b]) this.p.mfx = MASTER[b]; this.p.mfxOn = 0; } else { const k = INSERT[b]; this.inserts[a].set(b === 10 || b === 16 ? { stages: [] } : k === undefined ? null : INSERTS[k]); }
        break;
      case KIND.FX: this.fx[a][b & 31] = e[4] / 256; if (a === 32 && b === 24) this.p.mfxOn = e[4] ? 1 : 0; break;
      default: if (a === 32 && b >= 20) this.p.tempo = b;
    }
  }
  /** One insert stage: the DSP's filter and drive by their parameters, the others by the nearest model and IFX EDIT. */
  stage(f, x, p) {
    const u = this.unit[f], s = this.inserts[f], a = this.fx[f];
    if (u === 10) { if ((this.n & 15) === 0 || !s.g[0]) { const hz = 18 * 2 ** (Math.min(127, a[2]) / 127 * 9.9); s.g[0] += (Math.tan(Math.PI * Math.min(hz, this.sr * 0.45) / this.sr) - s.g[0]) * (s.g[0] ? 0.1 : 1); } const y = s.f[0].run(x, s.g[0], a[3] * 0.0307, TAPS[a[1]] ?? "lp4", 1); return x + (y - x) * Math.min(1, a[0] / 100); }
    if (u === 16) return soft(x * (1 + a[0] / 9)) * (0.25 + a[1] / 60);
    if (!s.fx) return x;
    s.control(p.ifxEdit); return s.more(s.fx.kind, x);
  }
  process(L, R) {
    const n = L.length, dt = 1 / this.sr, near = 1 - Math.exp(-dt / 0.0012), slow = 1 - Math.exp(-dt / 0.004);
    for (let i = 0; i < n; i++) {
      if (this.clock >= 0) { this.clock += dt; while (this.queue.length && this.queue[0][0] / 1000 <= this.clock) this.event(this.queue.shift()); }
      this.n++;
      for (const v of this.voice) { const s = v.v; if (s.amp === 0 && !s.rise && s.res === 0 && !s.cut) continue; const p = this.part[v.part]; p.sum += s.run(v.neutral, v.osc, v.sample) * v.vel; p.busy = this.sr; }
      let l = 0, r = 0, dl = 0, dr = 0;
      for (let k = 0; k < 16; k++) {
        const p = this.part[k]; if (!p.busy) continue; p.busy--;
        let x = p.sum; p.sum = 0; p.level += (p.want - p.level) * near;
        const t = FILTER_TYPES[p.type]; if (t?.k) { p.g += ((p.want2 ?? 1) - p.g) * near; x = t.k === "svf" ? p.svf.run(x, p.g, 2 - p.r * 1.94, t.m, t.d) : p.lad.run(x, p.g, p.r * 4.05, t.m, t.d); }
        x *= p.level * 3.6;
        if (p.ifx) x = this.stage(2 * k + 1, this.stage(2 * k, x, p), p);
        p.gl += (p.left - p.gl) * slow; p.gr += (p.right - p.gr) * slow;
        const a = x * p.gl, b = x * p.gr; if (p.send) { l += a; r += b; } else { dl += a; dr += b; }
      }
      this.master.run(l, r, this.p, this.out);
      const a = soft((this.out[0] + dl) * 0.8), b = soft((this.out[1] + dr) * 0.8); L[i] = a; R[i] = b;
      if (a > this.peak[0] || -a > this.peak[0]) this.peak[0] = Math.abs(a); if (b > this.peak[1] || -b > this.peak[1]) this.peak[1] = Math.abs(b);
      if (this.n % 960 === 0) { this.report({ peak: [this.peak[0], this.peak[1]] }); this.peak[0] = this.peak[1] = 0; }
    }
  }
}

registerProcessor("wasp", class extends AudioWorkletProcessor {
  constructor() { super(); this.live = new Live(sampleRate); this.port.onmessage = e => { if (e.data.port) { this.line?.close(); this.line = e.data.port; this.line.onmessage = m => this.live.message(m.data); this.live.report = m => this.line.postMessage(m); this.live.message({ reset: 1 }); } else this.live.message(e.data); }; }
  process(i, o) { this.live.process(o[0][0], o[0][1]); return true; }
});
