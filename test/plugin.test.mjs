/** WASP 303 and the wasp, compiled and run in the upstream browser model of the plugin runtime (no firmware needed). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { upstream } from "../tools/lib.mjs";
import { apps } from "../tools/patches.mjs";

const { compile } = await import(upstream("src/script/compiler.mjs"));
const { SimDevice } = await import(upstream("src/script/sim.mjs"));
const KEY = { TAP: 3, LEFT: 8, RIGHT: 12, WRITE: 14 };

function open(which) {
  const [name, source] = apps()[which];
  const built = compile(source, { name });
  assert.equal(built.ok, true, JSON.stringify(built.errors));
  const device = new SimDevice();
  assert.equal(device.load(built.blob).ok, true);
  assert.deepEqual(device.run(5), []);
  assert.equal(device.openApp(device.apps[0].id), true);
  assert.deepEqual(device.run(5), []);
  return device;
}

test("both draw, and fit the place in the image", () => {
  for (const which of [0, 1, 2, 3]) assert.ok(open(which).shown.some(Boolean));
  const size = apps().reduce((n, [name, source]) => n + compile(source, { name }).blob.length, 0);
  assert.ok(size <= 16384, String(size));
});

test("the wasp waves, dances and closes without a fault", () => {
  const d = open(0);
  d.post("play");
  for (let s = 0; s < 32; s++) { d.post("step", s); assert.deepEqual(d.run(2), []); }
  d.post("stop");
  d.closeApp();
  assert.deepEqual(d.run(5), []);
});

test("every row, the step page, EXIT and a running sequencer raise no fault", () => {
  const d = open(1);
  for (let row = 0; row < 6; row++) {
    for (const delta of [1, -1, 1]) { d.post("encoder", 0, delta); assert.deepEqual(d.run(3), []); }
    d.post("buttonPress", KEY.RIGHT);
    assert.deepEqual(d.run(2), []);
  }
  d.post("buttonPress", KEY.TAP);
  for (let i = 0; i < 3; i++) {
    for (let pad = 0; pad < 16; pad++) { d.post("pad", pad, 1, 100); assert.deepEqual(d.run(2), []); d.post("pad", pad, 0, 0); }
    d.post("encoder", 0, 1);
    d.post("buttonPress", KEY.TAP);
  }
  d.closeApp();
  d.post("knob", 9, 200);
  for (let s = 0; s < 32; s++) { d.post("step", s % 16); assert.deepEqual(d.run(3), []); }
  d.post("buttonPress", KEY.WRITE);
  d.post("partChange", 4);
  d.post("patternChange", 3);
  d.post("stop");
  assert.deepEqual(d.run(5), []);
});

test("EUCLID: every row at both ends, TAP, a part change and a running sequencer raise no fault", () => {
  const d = open(3);
  for (let row = 0; row < 5; row++) {
    for (const delta of [-1, 1]) for (let i = 0; i < 40; i++) { d.post("encoder", 0, delta); assert.deepEqual(d.run(2), []); }
    d.post("buttonPress", KEY.RIGHT);
  }
  d.post("buttonPress", KEY.TAP); d.post("buttonPress", KEY.TAP);
  for (let s = 0; s < 64; s++) { d.post("step", s); assert.deepEqual(d.run(2), []); }
  d.post("partChange", 4); d.post("patternChange", 3); d.post("stop");
  assert.deepEqual(d.run(5), []);
  d.closeApp();
  assert.deepEqual(d.run(5), []);
});
