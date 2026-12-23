/** e2sSample.all from slot 19 on, read back with BLECHTRIBE's own parser. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { upstream } from "../tools/lib.mjs";
import { allowed, buildSampleFile, nextSlot, readSampleFile, readWav } from "../emulator/src/samplefile.mjs";
const { parseSampleFile, entryFromWav } = await import(upstream("src/sample-file.mjs"));

const tone = n => Float32Array.from({ length: n }, (_, i) => Math.sin(i / 10) * 0.8);

test("samples start at 19, jump over the oscillators at 422 to 500, and at 501 on a Hacktribe base", () => {
  assert.equal(nextSlot(new Set()), 19);
  assert.equal(nextSlot(new Set(), 422), 501);
  assert.equal(nextSlot(new Set(), 19, "hacktribe"), 501);
  assert.equal([...Array(1000).keys()].filter(s => allowed(s)).length, 403 + 499);
});

test("upstream reads the file, and our entry is byte for byte what upstream builds from the same WAV", () => {
  const file = buildSampleFile([{ slot: 501, name: "Zwei", rate: 44100, channels: [tone(50), tone(50)] }, { slot: 19, name: "Kick eins", rate: 48000, channels: [tone(300)] }]);
  const { samples } = parseSampleFile(file);
  assert.deepEqual(samples.map(s => [s.slot + 1, s.name, s.rate, s.channels, s.frames, s.problem]), [[19, "Kick eins", 48000, 1, 300, null], [501, "Zwei", 44100, 2, 50, null]]);
  for (const s of samples) {
    const ours = file.slice(s.offset, s.offset + s.length);
    const plain = ours.slice(0, ours.length - 8 - 8 - 1172);           // the WAV without the korg chunk
    new DataView(plain.buffer).setUint32(4, plain.length - 8, true);
    assert.deepEqual(entryFromWav(plain, s.slot, s.name), ours);
    assert.equal(readWav(plain).channels[0].length, s.frames);
  }
});

test("wrong or doubled slots are refused", () => {
  const s = slot => ({ slot, name: "x", rate: 48000, channels: [tone(4)] });
  assert.throws(() => buildSampleFile([s(430)]));
  assert.throws(() => buildSampleFile([s(5)]));
  assert.throws(() => buildSampleFile([s(19), s(19)]));
});

test("an existing file is read, a sample moves to another slot with loops and slices untouched, new ones join", () => {
  const first = buildSampleFile([{ slot: 501, name: "Alt", rate: 32000, channels: [tone(80)] }]);
  const { list, bad } = readSampleFile(first);
  assert.deepEqual(bad, []);
  const at = list[0].raw.length - 1172;
  list[0].raw[at + 100] = 77;                                         // a byte of the slices
  const file = buildSampleFile([{ ...list[0], slot: 20, name: "Umgezogen" }, { slot: 19, name: "Neu", rate: 48000, channels: [tone(10)] }]);
  const again = readSampleFile(file).list;
  assert.deepEqual(again.map(s => [s.slot, s.name, s.rate, s.frames]), [[19, "Neu", 48000, 10], [20, "Umgezogen", 32000, 80]]);
  assert.equal(again[1].raw[at + 100], 77);
  const { samples } = parseSampleFile(file);
  assert.deepEqual(samples.map(s => s.problem), [null, null]);
  assert.equal(file[samples[1].offset + at], 19, "the record carries the new slot, counted from 0");
});

test("a file that is none is refused", () => assert.throws(() => readSampleFile(new Uint8Array(5000))));
