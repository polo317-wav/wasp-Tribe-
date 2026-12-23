/** The plugin WASP 303, compiled and run in the upstream browser model of the plugin runtime (no firmware needed). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { upstream } from "../tools/lib.mjs";

const { compile } = await import(upstream("src/script/compiler.mjs"));
const { SimDevice } = await import(upstream("src/script/sim.mjs"));
const source = readFileSync(new URL("../firmware/wasp303.js", import.meta.url), "utf8");
const TAP = 3;

function open() {
  const built = compile(source, { name: "WASP 303" });
  assert.equal(built.ok, true, JSON.stringify(built.errors));
  const device = new SimDevice();
  assert.equal(device.load(built.blob).ok, true);
  assert.deepEqual(device.run(5), []);
  assert.equal(device.openApp(device.apps[0].id), true);
  assert.deepEqual(device.run(5), []);
  return device;
}

test("it compiles, opens and draws", () => {
  const d = open();
  assert.ok(d.shown.some(Boolean), "something is on the display");
});

test("TAP, the pads, EXIT and a running sequencer raise no fault", () => {
  const d = open();
  d.post("buttonPress", TAP);
  assert.deepEqual(d.run(5), []);
  for (const pad of [0, 1, 2]) { d.post("pad", pad, 1, 100); assert.deepEqual(d.run(2), []); d.post("pad", pad, 0, 0); }
  for (let s = 0; s < 64; s++) { d.post("step", s); assert.deepEqual(d.run(2), []); }
  d.closeApp();
  for (let s = 0; s < 16; s++) { d.post("step", s); assert.deepEqual(d.run(2), []); }
  d.post("stop");
  d.post("patternChange", 3);
  assert.deepEqual(d.run(5), []);
});
