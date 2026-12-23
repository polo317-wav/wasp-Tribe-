/** e2sSample.all from slot 19 on, read back with BLECHTRIBE's own parser. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { upstream } from "../tools/lib.mjs";
import { allowed, buildSampleFile, importNumber, nextSlot, readSampleFile, readWav } from "../emulator/src/samplefile.mjs";
const { parseSampleFile, entryFromWav } = await import(upstream("src/sample-file.mjs"));

const tone = n => Float32Array.from({ length: n }, (_, i) => Math.sin(i / 10) * 0.8);

test("samples lie on 501 to 999", () => {
  assert.equal(nextSlot(new Set()), 501);
  assert.equal(nextSlot(new Set([501, 502])), 503);
  assert.equal(nextSlot(new Set(), 19), 501);
  assert.equal(nextSlot(new Set([999]), 999), null);
  assert.equal([...Array(1000).keys()].filter(s => allowed(s)).length, 499);
});

test("upstream reads the file, and our entry is byte for byte what upstream builds, but for the import number", () => {
  const file = buildSampleFile([{ slot: 777, name: "Zwei", rate: 44100, channels: [tone(50), tone(50)] }, { slot: 501, name: "Kick eins", rate: 48000, channels: [tone(300)] }]);
  const { samples } = parseSampleFile(file);
  assert.deepEqual(samples.map(s => [s.slot + 1, s.name, s.rate, s.channels, s.frames, s.problem]), [[501, "Kick eins", 48000, 1, 300, null], [777, "Zwei", 44100, 2, 50, null]]);
  for (const s of samples) {
    const ours = file.slice(s.offset, s.offset + s.length);
    const plain = ours.slice(0, ours.length - 8 - 8 - 1172);           // the WAV without the korg chunk
    new DataView(plain.buffer).setUint32(4, plain.length - 8, true);
    const theirs = entryFromWav(plain, s.slot, s.name), at = ours.length - 1172 + 20;
    new DataView(theirs.buffer).setUint16(at, importNumber(s.slot + 1), true);   // upstream repeats the number every 100 slots
    assert.deepEqual(theirs, ours);
    assert.equal(readWav(plain).channels[0].length, s.frames);
  }
});

test("wrong or doubled slots are refused", () => {
  const s = slot => ({ slot, name: "x", rate: 48000, channels: [tone(4)] });
  assert.throws(() => buildSampleFile([s(430)]));
  assert.throws(() => buildSampleFile([s(1000)]));
  assert.throws(() => buildSampleFile([s(501), s(501)]));
});

test("an existing file is read, a sample moves to another slot with loops and slices untouched, new ones join", () => {
  const first = buildSampleFile([{ slot: 700, name: "Alt", rate: 32000, channels: [tone(80)] }]);
  const { list, bad } = readSampleFile(first);
  assert.deepEqual(bad, []);
  const at = list[0].raw.length - 1172;
  list[0].raw[at + 100] = 77;                                         // a byte of the slices
  const file = buildSampleFile([{ ...list[0], slot: 502, name: "Umgezogen" }, { slot: 501, name: "Neu", rate: 48000, channels: [tone(10)] }]);
  const again = readSampleFile(file).list;
  assert.deepEqual(again.map(s => [s.slot, s.name, s.rate, s.frames]), [[501, "Neu", 48000, 10], [502, "Umgezogen", 32000, 80]]);
  assert.equal(again[1].raw[at + 100], 77);
  const { samples } = parseSampleFile(file);
  assert.deepEqual(samples.map(s => s.problem), [null, null]);
  assert.equal(file[samples[1].offset + at] + 256 * file[samples[1].offset + at + 1], 501, "the record carries the new slot, counted from 0");
});

test("a file that is none is refused", () => assert.throws(() => readSampleFile(new Uint8Array(5000))));

test("the import number follows the slot, 50 behind it, as in the firmware's own table", () => {
  assert.deepEqual([501, 502, 601, 999].map(importNumber), [550, 551, 650, 1048]);
});
