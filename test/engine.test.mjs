/** The sound engine, rendered offline: slopes of the filters, slide and accent, no runaway numbers. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { BEATS, Engine, FILTER_TYPES, GROOVES, INSERTS, Ladder, MFX, MODS, OSCS, Svf, drumKit, newPattern, nextFilter } from "../emulator/src/engine.mjs";
import { FILTERS } from "../firmware/filters.mjs";
const SR = 48000;

/** Gain in dB of a filter at a frequency. */
function gain(make, freq) {
  const run = make(); let sum = 0, ref = 0;
  for (let i = 0; i < SR; i++) { const x = Math.sin(2 * Math.PI * freq * i / SR) * 0.01, y = run(x); if (i > SR / 2) { sum += y * y; ref += x * x; } }
  return 10 * Math.log10(sum / ref);
}
const g = f => Math.tan(Math.PI * f / SR);

test("the five filter outputs have the slopes they are named for", () => {
  const slope = (tap, up) => { const at = f => gain(() => { const l = new Ladder(); return x => l.run(x, g(up ? 4000 : 200), 0, tap, 1); }, f); return Math.abs(up ? at(250) - at(125) : at(3200) - at(1600)); };
  for (const [tap, want, up] of [["lp2", 12], ["lp3", 18], ["lp4", 24], ["hp2", 12, true], ["hp4", 24, true]]) {
    const s = slope(tap, up); assert.ok(Math.abs(s - want) < 2, `${tap}: ${s.toFixed(1)} dB je Oktave`);
  }
  const svf = m => f => gain(() => { const s = new Svf(); return x => s.run(x, g(1000), 1.4, m, 1); }, f);
  assert.ok(Math.abs(svf("lp")(100)) < 1 && svf("lp")(8000) < -30);
  assert.ok(Math.abs(svf("hp")(12000)) < 2 && svf("hp")(100) < -30);
});

test("filter keys walk as in the firmware patch", () => {
  const walk = (key, from, n) => { const out = []; for (let i = 0; i < n; i++) out.push(from = nextFilter(key, from)); return out; };
  assert.deepEqual(walk(0, 1, 7), [2, 3, 4, 5, 6, 0, 1]);
  assert.deepEqual(walk(1, 7, 6), [8, 9, 10, 11, 0, 7]);
  assert.deepEqual(walk(2, 12, 6), [13, 14, 15, 16, 0, 12]);
  assert.equal(nextFilter(1, 3), 7);
  assert.equal(FILTER_TYPES.length, 17);
});

test("oscillators sit on the slots of the firmware, without a gap or a double", () => {
  assert.deepEqual(OSCS.map(o => o.slot), Array.from({ length: 274 }, (_, i) => i + 1).filter(s => s !== 17 && s !== 18));
  const at = s => OSCS.find(o => o.slot === s).name;
  assert.deepEqual([2, 5, 12, 16, 22, 34, 48, 142, 143, 175, 274].map(at), ["PULSE", "UNI-SAW", "SYNC-SINE", "REZ NOISE", "DUAL-SINE", "RING-SINE", "X-SAW 0", "X-SINE +24", "VPM-SAW 0.5", "VPM-SAW 32", "VPM-SINE 32"]);
});

function render(setup, seconds = 1) {
  const e = new Engine(SR, [...FILTERS, ...INSERTS]); for (const s of drumKit(SR)) e.sample(s.slot, s.rate, s.data);
  setup(e);
  const L = new Float32Array(SR * seconds), R = new Float32Array(SR * seconds);
  for (let i = 0; i < L.length; i += 128) e.process(L.subarray(i, i + 128), R.subarray(i, i + 128));
  return L;
}
const rms = d => Math.sqrt(d.reduce((a, b) => a + b * b, 0) / d.length);

test("every oscillator, filter, insert, modulation and master effect sounds and stays finite", () => {
  const one = set => { const d = render(e => { const p = newPattern(); Object.assign(p.parts[0], { decay: 100, cutoff: 80, reso: 127, egInt: 40, oscEdit: 60 }); set(p, p.parts[0]); p.parts[0].steps.forEach((s, i) => { s.on = i % 4 === 0 ? 1 : 0; s.vel = 127; }); e.load(p); e.play(); }, 0.6); const m = Math.max(...d.map(Math.abs)); assert.ok(Number.isFinite(rms(d)) && rms(d) > 1e-4 && m <= 1, `rms ${rms(d)} max ${m}`); };
  for (const o of OSCS) one((_, a) => { a.osc = o.slot; });
  FILTER_TYPES.forEach((_, i) => one((_, a) => { a.filter = i; }));
  FILTERS.forEach((_, i) => one((_, a) => { a.ifx = i + 1; a.ifxOn = 1; a.ifxEdit = 60; }));
  MODS.forEach((_, i) => one((_, a) => { a.mod = i; a.modDepth = 127; a.filter = 3; }));
  MFX.forEach((_, i) => one(p => { p.mfx = i; p.mfxOn = 1; p.x = 0.9; p.y = 1; }));
  for (let s = 501; s < 517; s++) one((_, a) => { a.osc = s; a.oscEdit = 0; a.ampEg = 0; });
});

test("303: a slide glides without a new attack, an accent is louder", () => {
  const e = new Engine(SR); const p = newPattern(), a = p.parts[0];
  Object.assign(a, { filter: 6, cutoff: 40, reso: 90, egInt: 30, decay: 60, acid: 1 });
  a.steps[0] = { on: 1, note: 36, vel: 80, gate: 127 }; a.steps[1] = { on: 1, note: 48, vel: 80, gate: 60 };
  e.load(p); e.play();
  const buf = n => { const l = new Float32Array(n); e.process(l, new Float32Array(n)); return l; };
  buf(Math.ceil(e.stepLength(0)) + 1);
  const eg = e.voices[0].eg, note = e.voices[0].note;
  assert.ok(eg < 0.9, "the envelope did not start again"); assert.ok(note < 40, "still low right after the step");
  buf(4000); assert.ok(e.voices[0].note > 47, "and up at the next note after 80 ms");
  const loud = vel => rms(render(x => { const q = newPattern(); Object.assign(q.parts[0], a, { steps: q.parts[0].steps }); q.parts[0].steps[0] = { on: 1, note: 36, vel, gate: 60 }; x.load(q); x.play(); }, 0.2));
  assert.ok(loud(127) > loud(90) * 1.25);
});

test("16 parts render at least four times faster than they play", () => {
  const t = performance.now();
  render(e => { const p = newPattern(); p.mfxOn = 1; p.mfx = 2; p.parts.forEach((a, i) => { Object.assign(a, { osc: 19 + i, filter: 6, ifx: 14, ifxOn: 1, decay: 127 }); a.steps.forEach(s => { s.on = 1; }); }); e.load(p); e.play(); }, 2);
  const load = (performance.now() - t) / 2000; console.log(`Auslastung ${(load * 100).toFixed(0)} %`);
  assert.ok(load < 0.25 || process.env.CI, `${load}`);
});
