/**
 * The sound of the emulator that runs the real firmware. The firmware starts every note itself and moves pitch, envelope, filter, modulation
 * and motion as on the device; what it tells its DSP arrives here as events (emulator/arm/machine.c). Korg's DSP program does not run:
 * oscillators, filters and effects are the models of engine.mjs, so the timing is the firmware's and the tone is a likeness.
 */
import { FILTER_TYPES, OSCS, Svf, Ladder, INSERTS, Ifx, Master, Voice, newPart, newPattern } from "./engine.mjs";
const KIND = { OFF: 0, GATE: 1, NOTE: 2, BEND: 3, FILTER: 4, PART: 5, EDIT: 6, LOAD: 7, FX: 8, TEMPO: 9 };
// insert units of the DSP and the model that comes closest; 0x05, 0x06, 0x0a and 0x10 are built from their own parameters
const OWN = new Set([5, 6, 10, 16]), INSERT = { 1: 0, 2: 0, 3: 0, 7: 11, 8: 1, 9: 4, 15: 1, 17: 6, 18: 7, 19: 8, 20: 10, 21: 10, 22: 5, 24: 9 };
const MASTER = { 0x2c: 3, 0x2d: 3, 0x2e: 5, 0x2f: 5, 0x31: 6, 0x32: 6, 0x33: 7, 0x34: 7, 0x35: 11, 0x36: 2, 0x37: 2, 0x38: 2, 0x39: 2, 0x3a: 2, 0x3b: 1, 0x3c: 1, 0x3d: 4, 0x3e: 8, 0x3f: 4, 0x40: 9 };
const TAPS = ["lp4", "lp3", "lp2", "bp2", "hp2"], LEAD = 0.045;
const db = v => 10 ** (v / 20), turn = (v, sr) => 1 - Math.exp(-2 * Math.PI * Math.min(20 * 2 ** (v / 6.35), sr * 0.4) / sr);
const soft = x => (x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x));

// the second stage has no knob: from its own values, the model's EDIT (0 to 127) and how much of it there is
const NOTE = { 6: 1, 7: 2, 8: 4, 9: 8 }, BEATS = { 15: 0.125, 16: 0.25, 17: 0.5, 19: 0.75, 20: 1 };
const NEAR = { 3: a => (35 - a[2]) * 3.6, 8: a => a[1] * 0.4, 9: a => 127 - a[4], 15: a => a[1], 17: a => a[5] * 2.8, 18: a => a[5] * 3, 19: a => a[9] * 3, 20: a => a[7], 21: (a, tempo) => (tempo / 60 * (NOTE[a[8]] ?? 4) - 2) / 26 * 127 };
const MUCH = { 8: a => a[1] / 100, 17: a => a[0] / 50, 18: a => a[0] / 75, 19: a => a[0] / 50, 20: a => a[2] / 120, 21: a => (63 - a[3]) / 63 }, LEVEL = { 3: a => a[5] / 26, 9: a => a[6] / 110, 15: a => a[14] / 17, 21: a => a[1] / 36 };

export class Live {
  constructor(sr) {
    this.sr = sr; this.oscs = new Map(OSCS.map(o => [o.slot, o])); this.samples = new Map(); this.master = new Master(sr);
    this.inserts = Array.from({ length: 32 }, () => new Ifx(sr));                  // two for each part
    this.voice = Array.from({ length: 24 }, () => { const v = new Voice(sr); const neutral = { ...newPart(), osc: 0, attack: 0, decay: 100, ampEg: 0, filter: 0, sEnd: 127 }; return { v, neutral, part: 0, osc: null, sample: null, vel: 0, bend: 0, on: false }; });
    this.part = Array.from({ length: 16 }, () => ({ osc: 501, type: 0, edit: 0, ifxEdit: 100, level: 0, want: 0, c: 0.96, g: 1, r: 0, left: 0.7, right: 0.7, gl: 0.7, gr: 0.7, ifx: 0, send: 0, svf: new Svf(), lad: new Ladder(), sum: 0, busy: 0 }));
    this.unit = new Array(33).fill(0); this.fx = Array.from({ length: 33 }, () => new Float32Array(32)); this.p = { ...newPattern(), mfx: 1, mfxOn: 0 };
    this.queue = []; this.clock = -1; this.lead = LEAD; this.out = [0, 0]; this.vol = 1; this.peak = [0, 0]; this.n = 0; this.report = () => {};
  }
  message(d) {
    if (d.sample) { const s = d.sample; let data = s.pcm; if (s.stereo) { data = new Int16Array(s.pcm.length >> 1); for (let i = 0; i < data.length; i++) data[i] = (s.pcm[2 * i] + s.pcm[2 * i + 1]) / 2; } this.samples.set(s.slot, { rate: s.rate, data, scale: s.gain / 32768, ...(s.loop >= 0 ? { loop: s.stereo ? s.loop >> 1 : s.loop } : {}) }); return; }
    if (d.reset) { this.queue = []; this.clock = -1; for (const v of this.voice) { v.on = false; v.v.gate = 0; } return; }
    if (d.heads) this.heads(d.heads);
    const e = d.events; for (let i = 0; i < e.length; i += 6) this.queue.push(e.subarray(i, i + 6));
    // a device that stalls sends late: then the sound runs a little further behind (up to 0.3 s), so the beat stays even instead of jumping
    const at = d.now / 1000, late = this.clock - at + 0.01; if (this.clock >= 0 && late > 0 && late < 0.4) this.lead = Math.min(0.3, this.lead + Math.max(0.02, late)); else this.lead = Math.max(LEAD, this.lead - 0.000005);
    const want = at - this.lead, off = want - this.clock; if (this.clock < 0 || Math.abs(off) > 0.4) this.clock = want; else this.clock += off * 0.01;
  }
  heads(h) {
    const v = new DataView(h.buffer, h.byteOffset);
    this.part.forEach((p, i) => { const o = i * 48; p.osc = v.getUint16(o + 8, true) + 1; p.edit = h[o + 11] / 127; if (p.type !== h[o + 12]) { p.type = h[o + 12]; p.svf.a = p.svf.b = 0; p.lad.s.fill(0); } p.ifxEdit = h[o + 34]; });
    this.p.tempo = Math.max(20, v.getUint16(768 + 2, true) / 10); this.p.x = h[768 + 30] / 127; this.p.y = h[768 + 31] / 127;
  }
  event(e) {
    const a = e[2], b = e[3], v = this.voice[a];
    if ((e[1] === KIND.LOAD || e[1] === KIND.FX) && a > 32) return;               // 0 to 31 the inserts, 32 the master effect, no more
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
        if (a === 32) { if (MASTER[b]) this.p.mfx = MASTER[b]; this.p.mfxOn = 0; } else { const k = INSERT[b]; this.inserts[a].set(OWN.has(b) ? { stages: [] } : k === undefined ? null : INSERTS[k]); }
        break;
      case KIND.FX: this.fx[a][b & 31] = e[4] / 256; if (a === 32 && b === 24) this.p.mfxOn = e[4] ? 1 : 0; break;
      default: if (a === 32 && b >= 20) this.p.tempo = b;
    }
  }
  /** One insert stage: the DSP's filter, drive, limiter and two band EQ by their parameters, the others by the nearest model and IFX EDIT. */
  stage(f, x, p) {
    const u = this.unit[f], s = this.inserts[f], a = this.fx[f];
    if (u === 10) { if ((this.n & 15) === 0 || !s.g[0]) { const hz = 18 * 2 ** (Math.min(127, a[2]) / 127 * 9.9); s.g[0] += (Math.tan(Math.PI * Math.min(hz, this.sr * 0.45) / this.sr) - s.g[0]) * (s.g[0] ? 0.1 : 1); } const y = s.f[0].run(x, s.g[0], a[3] * 0.0307, TAPS[a[1]] ?? "lp4", 1); return x + (y - x) * Math.min(1, a[0] / 100); }
    if (u === 16) return soft(x * (1 + a[0] / 9)) * (0.25 + a[1] / 60);
    if (u === 5) {                                                               // limiter: threshold (48 is full level), tube, output gain (64 is unchanged)
      const abs = x < 0 ? -x : x, top = db(a[2] - 48); s.a = abs > s.a ? s.a + (abs - s.a) * 0.02 : s.a * 0.9997;
      const y = x * Math.min(1, top / Math.max(s.a, 1e-6)), t = a[6] / 127; return (y + (soft(y * 2.5) / 1.5 - y) * t) * db((a[7] - 64) / 2) * Math.min(1, a[0] / 100) + x * (1 - Math.min(1, a[0] / 100));
    }
    if (u === 6) {                                                               // two bands as shelves, 36 is flat
      if ((this.n & 15) === 0 || !s.g[0]) { s.g[0] = turn(a[3], this.sr); s.g[1] = turn(a[6], this.sr); s.c[0] = db(a[5] - 36); s.c[1] = db(a[8] - 36); }
      s.a += (x - s.a) * s.g[0]; s.b += (x - s.b) * s.g[1]; return (x + (s.c[0] - 1) * s.a + (s.c[1] - 1) * (x - s.b)) * a[0] / 127;
    }
    if (!s.fx) return x;
    if (!(f & 1)) { s.control(p.ifxEdit); return s.more(s.fx.kind, x); }
    if (u === 24) { let t = (BEATS[a[7]] ?? 0.5) * 60 / this.p.tempo; while (t > 0.95) t /= 2; return x + s.echo(x, t, a[8] / 127) * a[1] / 127; }
    s.control(Math.max(0, Math.min(127, NEAR[u]?.(a, this.p.tempo) ?? 64))); const y = s.more(s.fx.kind, x) * (LEVEL[u]?.(a) ?? 1); return x + (y - x) * Math.min(1, MUCH[u]?.(a) ?? 1);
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
