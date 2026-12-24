/** The Wasptribe set without Korg data: ranges, hooks and RAM of the whole set. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { UPSTREAM, upstream } from "../tools/lib.mjs";
import { loadingAnimation, wasptribePatches, versionPatch } from "../tools/patches.mjs";

const get = path => import(upstream(path));
const { appendPresets } = await get("src/fx-append.mjs");
const { menuLength, recordOf, RECORD } = await get("src/presets.mjs");
const { FxRecord } = await get("src/record.mjs");
const { fxFromRecord } = await get("src/fx-v2.mjs");
const { lint } = await get("src/rules.mjs");
const { readUnits } = await get("src/node.mjs");
const { selectFor } = await get("src/patch.mjs");
const { checkHooks } = await get("src/hooks.mjs");
const { checkRam } = await get("src/ramspans.mjs");
const { makeFirmwareWithArrays, makeRecord } = await get("test/helpers.mjs");
const FX = (await get("data/map/fx-params.mjs")).default;
const json = path => JSON.parse(readFileSync(new URL(upstream(path)), "utf8"));
const units = readUnits();

test("the whole set is accepted for Korg's and Hacktribe's 2.02: one variant each, no hook or RAM collision", async () => {
  const all = await wasptribePatches();
  for (const build of ["stock", "hacktribe"]) {
    const picked = selectFor(all, build);
    assert.deepEqual(picked.reasons, []);
    const plain = picked.patches.filter(p => p.format === "gelumpe-patch");
    const hooks = checkHooks(plain);
    assert.equal(hooks.ok, true, hooks.reasons.join(" "));
    const ram = checkRam(plain);
    assert.deepEqual(Array.isArray(ram) ? ram : ram.reasons, []);
    const spans = plain.flatMap(p => p.changes.filter(c => c.file).map(c => [c.file, c.file + (c.copy?.length ?? c.bytes.length / 2), p.id])).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < spans.length; i++) assert.ok(spans[i][0] >= spans[i - 1][1], `${spans[i - 1][2]} und ${spans[i][2]} überschneiden sich`);
  }
  const names = new Set(all.map(p => p.id));
  for (const id of ["synth-filters", "ht-osc", "fx-catalog", "wasp-filter-types", "script-runtime", "stereo-pad"]) assert.ok(names.has(id), id);
});

test("the insert list ends with BLECHTRIBE's own effects: 38 of Korg's and the catalog make 74", async () => {
  const added = (await wasptribePatches()).filter(p => p.format === "gelumpe-fx-append").flatMap(p => p.presets).filter(p => p.kind === "ifx");
  assert.equal(38 + added.length, 74);
  assert.ok(added.every(p => !/GABBER|TRIBE|FRENCH/.test(p.name)));
});

test("the page's bars show the ranges of cutoff and resonance the firmware sets", () => {
  const read = f => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), page = read("site/page.js").match(/const RANGES = (\[[\s\S]*?\n\]);/)[1].replace(/,\n\]/, "\n]");
  const code = Buffer.from(JSON.parse(read("firmware/filter-types.json")).changes[0].bytes, "hex"), at = code.indexOf("GABBER LPF") - 36;
  const top = n => Math.min(127, n), built = [0, 1, 2].map(style => [0, 1, 2].map(key => { const [a, w, c, v] = code.subarray(at + 4 * (3 * key + style)); return [a, top(a + w), c, top(c + v)]; }));
  assert.deepEqual(JSON.parse(page), built);
});

test("start image and version are Wasptribe's", () => {
  const splash = JSON.parse(readFileSync(new URL("../firmware/splash.json", import.meta.url), "utf8"));
  assert.equal(splash.changes[0].bytes.length, 2048);
  assert.equal(Buffer.from(versionPatch("0.3.0.3").changes[0].bytes, "hex").toString("latin1").replace(/\0+$/, ""), "WASP 0.3.0.3");
});

test("the display lights yellow from the start on, a colour of the user still counts (ARM code in Unicorn)", () => {
  const python = join(UPSTREAM, process.platform === "win32" ? "tools/emu/.venv/Scripts/python.exe" : "tools/emu/.venv/bin/python");
  const r = spawnSync(python, [fileURLToPath(new URL("display_light.py", import.meta.url)), UPSTREAM], { cwd: UPSTREAM, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});

test("WASP KICK: its effect only on its part and only where it runs, its modulation comes and goes (ARM code in Unicorn)", () => {
  const python = join(UPSTREAM, process.platform === "win32" ? "tools/emu/.venv/Scripts/python.exe" : "tools/emu/.venv/bin/python");
  const r = spawnSync(python, [fileURLToPath(new URL("kick.py", import.meta.url)), UPSTREAM], { cwd: UPSTREAM, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});

test("the loading animation is one the firmware takes: the head and the percent", async () => {
  const { decodeAnimation, validateAnimation } = await get("src/loading-anim.mjs");
  const bytes = await loadingAnimation();
  assert.equal(validateAnimation(bytes), null);
  const { progress } = decodeAnimation(bytes);
  assert.equal(progress.length, 101);
  assert.deepEqual(progress[0].slice(0, 896), progress[100].slice(0, 896), "only the last line changes");
});
