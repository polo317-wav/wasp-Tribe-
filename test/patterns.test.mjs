/** Pattern files moved onto the packer's slots (emulator/src/patternfile.mjs). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { upstream } from "../tools/lib.mjs";
import { BLUE, blueSound, movePatterns, readPatternFile, unpack } from "../emulator/src/patternfile.mjs";
const { PatternFile, Pattern } = await import(upstream("src/pattern.mjs"));

const osc = (b, k, p, one) => b[(one ? 0x100 : 0x10100) + k * 0x4000 + 0x800 + p * 0x330 + 8] + 256 * b[(one ? 0x100 : 0x10100) + k * 0x4000 + 0x800 + p * 0x330 + 9] + 1;
function file(kind, patterns, one = false) {
  const head = one ? 0x100 : 0x10100, b = new Uint8Array(head + patterns.length * 0x4000).fill(0x5a), put = (at, t) => [...t].forEach((c, i) => { b[at + i] = c.charCodeAt(0); });
  put(0, "KORG"); put(16, kind);
  patterns.forEach((parts, k) => { const at = head + k * 0x4000; put(at, "PTST"); put(at + 15356, "PTED"); for (let p = 0; p < 16; p++) { const n = (parts[p] ?? 1) - 1, o = at + 0x800 + p * 0x330 + 8; b[o] = n & 255; b[o + 1] = n >> 8; } });
  return b;
}

test("a file of the blue one: samples by number or name, oscillators to Hacktribe's, nothing else changes", () => {
  const n = name => BLUE.indexOf(name) + 1, second = BLUE.indexOf("Hippy", 37) + 1;
  const from = file("electribe", [[1, 326, n("DUAL-SQU"), 409, 37, second, 5, n("X-SINE 1")], [408]]), before = from.slice();
  const list = [{ slot: 700, name: "SubBeef", blue: 1 }, { slot: 502, name: "Hippy", was: 537 }, { slot: 503, name: "Hippy", was: 500 + second }, { slot: 999, name: "Bell4", was: 908 }];
  const r = movePatterns(from, list);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(p => osc(r.bytes, 0, p)), [700, 1, 20, 17, 502, 503, 505, 139]);
  assert.equal(osc(r.bytes, 1, 0), 999);
  assert.deepEqual(r.missing, [5]);
  assert.equal(r.near, 1); assert.equal(r.name, "electribe_sampler_allpattern.e2sallpat");
  assert.deepEqual(from, before, "the person's file stays as it is");
  const changed = [...r.bytes.keys()].filter(i => r.bytes[i] !== from[i]);
  assert.ok(changed.every(i => (i >= 16 && i < 25) || [8, 9].includes((i - 0x10100) % 0x4000 - 0x800 - 0x330 * Math.floor(((i - 0x10100) % 0x4000 - 0x800) / 0x330))));
  assert.equal(PatternFile.parse(r.bytes).count, 2);
});
test("red files: Hacktribe's own oscillators stay, Korg's samples from 19 on move only when told so", () => {
  const list = [{ slot: 601, name: "Kick", was: 19 }, { slot: 502, name: "Eigen", was: 501 }], from = file("e2sampler", [[19, 501, 3, 700, 20]]);
  const hack = movePatterns(from, list); assert.deepEqual([0, 1, 2, 3, 4].map(p => osc(hack.bytes, 0, p)), [19, 502, 3, 700, 20]); assert.deepEqual(hack.missing, [700]);
  const korg = movePatterns(from, list, { korg: true }); assert.deepEqual([0, 1, 2, 3, 4].map(p => osc(korg.bytes, 0, p)), [601, 502, 3, 700, 520]); assert.deepEqual(korg.missing, [20, 700]);
});
test("a single pattern keeps its name, broken files are refused", () => {
  const r = movePatterns(file("electribe", [[1]], true), [{ slot: 501, name: "SubBeef", blue: 1 }], { fileName: "003_Test.e2pat" });
  assert.equal(r.name, "003_Test.e2spat"); assert.equal(osc(r.bytes, 0, 0, true), 501); new Pattern(r.bytes.slice(0x100));
  assert.throws(() => readPatternFile(new Uint8Array(100))); const bad = file("electribe", [[1], [1]]); bad[0x14100] = 0; assert.throws(() => readPatternFile(bad), /Pattern 2/);
});
test("the numbers of the blue one's sounds in file names", () => {
  assert.equal(BLUE.length, 409);
  assert.deepEqual(blueSound("12 Tronica Kick.wav"), { number: 12, name: "Tronica", own: false }); assert.equal(blueSound("326 SAW Synth.wav").own, true);
  assert.equal(blueSound("01 kick.wav"), null); assert.equal(blueSound("Kick.wav"), null);
});
test("a ZIP is unpacked, folders and macOS copies left out", async () => {
  const parts = [], dir = []; let at = 0; const text = new TextEncoder();
  for (const [name, data, how] of [["kick/", "", 0], ["kick/1 SubBeef Kick.wav", "RIFF".repeat(50), 8], ["__MACOSX/kick/._1.wav", "x", 0], ["b.wav", "roh", 0]]) {
    const raw = text.encode(data), d = how ? deflateRawSync(raw) : raw, n = text.encode(name), l = new Uint8Array(30 + n.length), c = new Uint8Array(46 + n.length), lv = new DataView(l.buffer), cv = new DataView(c.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(26, n.length, true); l.set(n, 30); cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, how, true); cv.setUint32(20, d.length, true); cv.setUint32(24, raw.length, true); cv.setUint16(28, n.length, true); cv.setUint32(42, at, true); c.set(n, 46);
    parts.push(l, d); dir.push(c); at += l.length + d.length;
  }
  const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(10, 4, true); e.setUint32(16, at, true);
  const files = await unpack(new Blob([...parts, ...dir, e])); assert.deepEqual(files.map(f => f.name), ["1 SubBeef Kick.wav", "b.wav"]); assert.equal(await files[0].text(), "RIFF".repeat(50));
});
