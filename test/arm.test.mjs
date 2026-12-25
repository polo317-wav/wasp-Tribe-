/** The browser machine without a firmware: the CPU on a few lines of ARM code, the card, the check of the file, the sound from events. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Card } from "../emulator/arm/card.mjs";
import { checkSampler, isSampler } from "../emulator/arm/worker.mjs";
import { Live } from "../emulator/src/live.mjs";

test("a small program runs: loop, stack, long multiply, flags", async () => {
  const m = (await WebAssembly.instantiate(readFileSync(new URL("../emulator/arm/machine.wasm", import.meta.url)), { host: { card_read() {}, card_write() {} } })).instance.exports;
  const v = new DataView(m.memory.buffer), ram = m.at_ram(), at = 0x70;
  const code = [0xe3a00000, 0xe3a01064, 0xe0800001, 0xe2511001, 0x1afffffc, 0xe59fd010, 0xe92d0001, 0xe0832090, 0xe59f4008, 0xe5842000, 0xeafffffe, 0, 0xc0200000, 0xc0100000];
  code[5] = 0xe59fd014; code[8] = 0xe59f400c;                  // sp and r4 from the pool behind the code
  code.forEach((w, i) => v.setUint32(ram + at + 4 * i, w, true));
  m.start(0x1000, 0xc0008000, 0xc0008010, 0xc0008020, 0xc0008030, 0); m.run(1);
  assert.equal(v.getUint32(ram + 0x100000, true), 5050 * 5050); assert.equal(v.getUint32(ram + 0x1ffffc, true), 5050); assert.equal(m.undefined(), 0);
});
test("the card is FAT32 and holds the file under its long name", () => {
  const data = Uint8Array.from({ length: 5000 }, (_, i) => i * 7 & 255), c = Card.with([["KORG/wasptribe/Sample/e2sSample.all", data]]);
  const s = n => c.read(n) ?? new Uint8Array(512), v = n => new DataView(s(n).buffer), part = v(0).getUint32(454, true), spc = s(part)[13], base = part + 32 + 2 * v(part).getUint32(36, true);
  const next = n => v(part + 32 + (n >> 7)).getUint32((n & 127) * 4, true), chain = n => { const out = []; for (; n < 0x0ffffff8; n = next(n)) for (let k = 0; k < spc; k++) out.push(...s(base + (n - 2) * spc + k)); return Uint8Array.from(out); };
  const list = b => { const out = {}; let long = ""; for (let o = 0; b[o]; o += 32) { const e = new DataView(b.buffer, o, 32); if (b[o + 11] === 15) { const t = [1, 3, 5, 7, 9, 14, 16, 18, 20, 22, 24, 28, 30].map(i => e.getUint16(i, true)).filter(x => x && x !== 0xffff); long = String.fromCharCode(...t) + long; } else { out[long] = [e.getUint16(20, true) << 16 | e.getUint16(26, true), e.getUint32(28, true)]; long = ""; } } return out; };
  let dir = list(chain(2)); for (const n of ["KORG", "wasptribe", "Sample"]) dir = list(chain(dir[n][0]));
  const [first, size] = dir["e2sSample.all"]; assert.equal(size, 5000); assert.deepEqual(chain(first).slice(0, size), data);
});
test("only a firmware of the red Sampler is taken", () => { assert.equal(isSampler(new Uint8Array(0x200100)), false); assert.equal(isSampler(new Uint8Array(5)), false); assert.throws(() => checkSampler(new Uint8Array(5)), /keine SYSTEM\.VSB/); });
test("an effect place that does not exist leaves the sound running", () => {
  const live = new Live(48000), L = new Float32Array(9600);
  live.message({ events: Float64Array.from([100, 7, 33, 8, 0, 0, 100, 8, 34, 3, 1, 0]), now: 145, heads: new Uint8Array(816) }); live.process(L, new Float32Array(9600)); assert.equal(live.queue.length, 0);
});
test("a note of the firmware sounds, follows its level and stops", () => {
  const live = new Live(48000), heads = new Uint8Array(816), ev = (...e) => Float64Array.from(e.flat()); let peaks = [];
  live.message({ events: ev([100, 5, 0, 0x5f, 0.7, 0], [100, 5, 0, 0x60, 0.7, 0], [100, 5, 0, 0x23, 0.135, 0], [100, 1, 0, 0, 0.0461, 60], [300, 5, 0, 0x23, 0, 0], [302, 0, 0, 0, 0, 0]), now: 145, heads });
  const L = new Float32Array(2400), R = new Float32Array(2400); for (let i = 0; i < 8; i++) { live.process(L, R); assert.ok(L.every(Number.isFinite)); peaks.push(Math.max(...L.map(Math.abs))); }
  assert.ok(peaks[1] > 0.02 && peaks[1] < 1, String(peaks)); assert.ok(peaks[7] < 0.001, String(peaks));
});
test("the second insert stage follows its own values: limiter and EQ as well", () => {
  const run = (unit, set) => {                                                   // stage 2 of part 1 behind a punch, on a steady note
    const live = new Live(48000), heads = new Uint8Array(816), e = [[100, 7, 0, 4, 0, 0], [100, 7, 1, unit, 0, 0], ...Object.entries(set).map(([k, v]) => [100, 8, 1, +k, v * 256, 0]), [100, 5, 0, 0x5c, 1, 0], [100, 5, 0, 0x5f, 0.7, 0], [100, 5, 0, 0x60, 0.7, 0], [100, 5, 0, 0x23, 0.135, 0], [100, 1, 0, 0, 0.0461, 60]];
    live.message({ events: Float64Array.from(e.flat()), now: 145, heads }); const L = new Float32Array(24000), R = new Float32Array(24000); live.process(L, R);
    let power = 0, bright = 0; for (let i = 12000; i < 24000; i++) { assert.ok(Number.isFinite(L[i])); power += L[i] ** 2; bright += (L[i] - L[i - 1]) ** 2; } return { power, bright: bright / power };
  };
  const loud = (amt, vol) => run(5, { 0: 100, 2: 48 - amt, 6: amt * 12.7, 7: 50 + amt + vol * 2 }), eq = (bass, high) => run(6, { 0: 106, 3: 17, 5: 36 + bass, 6: 41, 8: 26 + high / 6 });
  assert.ok(loud(10, 7).power > loud(0, 7).power * 1.3); assert.ok(loud(5, 10).power > loud(5, 0).power * 2);
  assert.ok(eq(10, 64).power > eq(0, 64).power * 1.05); assert.ok(eq(5, 127).bright > eq(5, 0).bright * 1.5);
});
test("every new second effect sounds, stays finite and does something", () => {
  const run = (unit, set = {}) => {
    const live = new Live(48000), heads = new Uint8Array(816), e = [[100, 7, 0, 4, 0, 0], [100, 7, 1, unit, 0, 0], ...Object.entries(set).map(([k, v]) => [100, 8, 1, +k, v * 256, 0]), [100, 5, 0, 0x5c, 1, 0], [100, 5, 0, 0x5f, 0.7, 0], [100, 5, 0, 0x60, 0.7, 0], [100, 5, 0, 0x23, 0.135, 0], [100, 1, 0, 0, 0.0461, 60]];
    live.message({ events: Float64Array.from(e.flat()), now: 145, heads }); const L = new Float32Array(48000), R = new Float32Array(48000); live.process(L, R); return L; };
  const dry = run(0), fx = { 15: { 1: 76, 13: 30, 14: 17 }, 3: { 2: 17, 5: 26 }, 24: { 0: 127, 1: 80, 7: 17, 8: 56 }, 17: { 0: 34, 5: 23 }, 18: { 0: 55, 5: 21 }, 19: { 0: 30, 9: 21 }, 20: { 2: 80, 7: 73 }, 21: { 1: 36, 3: 27, 8: 7 }, 9: { 4: 55, 5: 12, 6: 96 }, 8: { 1: 60, 2: 127 } };
  for (const [unit, set] of Object.entries(fx)) { const L = run(+unit, set); let peak = 0, away = 0; for (let i = 0; i < L.length; i++) { assert.ok(Number.isFinite(L[i]), unit); peak = Math.max(peak, Math.abs(L[i])); away = Math.max(away, Math.abs(L[i] - dry[i])); } assert.ok(peak > 0.02 && peak <= 1, `${unit}: ${peak}`); assert.ok(away > 0.005, `${unit}: ${away}`); }
});
