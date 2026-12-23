/** Our own modulation types and the checked build the page compares with. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MODULATIONS } from "../firmware/modulationen.mjs";
import { VERSION, upstream } from "../tools/lib.mjs";
const { fxText, readFx } = await import(upstream("src/fx-v2.mjs"));
const { readUnits } = await import(upstream("src/node.mjs"));

test("our modulation types are valid files and fit the display", () => {
  assert.equal(new Set(MODULATIONS.map(m => m.name)).size, MODULATIONS.length);
  for (const m of MODULATIONS) {
    assert.match(m.name, /^[\x20-\x7e]{1,16}$/); assert.ok(m.at >= 1 && m.at <= 72, m.name); assert.ok(m.curve <= 6);
    const back = readFx(fxText(m), readUnits()); assert.ok(back.ok, back.reason); assert.deepEqual(back.preset.slots, m.slots);
    for (const s of m.slots) assert.ok(Math.abs(s.hi) <= 63 && [0, 1, 2, 3, 8, 9, 10].includes(s.target), m.name);
  }
});
test("the checksum on the page is of this version", () => assert.equal(JSON.parse(readFileSync(new URL("../firmware/checked.json", import.meta.url))).version, VERSION));
