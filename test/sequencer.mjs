/** A small sequencer for the tests: it plays patterns through the sound models of engine.mjs. In the emulator the firmware does that. */
import { Master, OSCS, Voice, newPattern, tanh } from "../emulator/src/engine.mjs";
export const BEATS = [["16", 15], ["32", 7.5], ["8 Tri", 20], ["16 Tri", 10], ["8", 30]];
/** Groove templates: how late a step comes (parts of a step) and how loud it is. */
export const GROOVES = [
  { name: "OFF" }, { name: "Shuffle", t: [0, .33], v: [1, .8] }, { name: "Hard Swing", t: [0, .5], v: [1, .7] }, { name: "Laid Back", t: [0, .12, .18, .12], v: [1, .85, .95, .85] },
  { name: "Offbeat", t: [0], v: [.7, .6, 1.15, .6] }, { name: "Tribe Roll", t: [0, .1, 0, .2], v: [1.1, .55, .8, .65] }, { name: "Human", t: [0, .07, .03, .11, .02, .05, .08, .04], v: [1, .8, .93, .74, .97, .84, .9, .78] },
];
const copy = o => JSON.parse(JSON.stringify(o));
export class Engine {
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
