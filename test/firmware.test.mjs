/** The Wasptribe set without Korg data: the filter pack in a made-up image, the linter, ranges, hooks and RAM of the whole set. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { UPSTREAM, upstream } from "../tools/lib.mjs";
import { loadingAnimation, wasptribePatches, versionPatch } from "../tools/patches.mjs";
import { FILTERS, filterPatch } from "../firmware/filters.mjs";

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
const patch = filterPatch(json("data/units.json"));

test("names are unique, printable and fit the display", () => {
  assert.equal(new Set(FILTERS.map(f => f.name)).size, FILTERS.length);
  for (const f of FILTERS) assert.match(f.name, /^[\x20-\x7e]{1,15}$/);
  for (const group of ["LPF", "HPF", "BPF"]) assert.ok(FILTERS.filter(f => f.group === group).length >= 3, group);
});

test("every value and every mapped end lies inside the unit's table", () => {
  const range = Object.fromEntries(FX.fields.map(f => [f.id, f.range ?? FX.defaults.range]));
  for (const f of FILTERS) for (const s of f.stages) {
    const names = Object.keys(s.params);
    const inside = (name, v) => {
      const r = range[`fx.ifx.0x${s.unit.toString(16).padStart(2, "0")}.${name}`];
      assert.ok(r && v >= r[0] && v <= r[1], `${f.name}: ${name} ${v}, erlaubt ${r}`);
    };
    names.forEach(n => inside(n, s.params[n]));
    for (const row of f.map.filter(r => ["ifx1", "ifx2"][r.chain] === s.stage)) { inside(names[row.param], row.low); inside(names[row.param], row.high); }
  }
});

test("catalog and filter pack together go into the preset tables and read back unchanged", async () => {
  const bytes = await makeFirmwareWithArrays([{ kind: "ifx", slot: 1, record: makeRecord("ifx", { name: "Werk", devices: { ifx1: 10, ifx2: 16 } }) }], { patched: true });
  const whole = json("data/patches/fx-catalog.json");
  const usable = whole.presets.filter(p => p.kind === "ifx" && p.stages.every(s => s.unit === 10 || s.unit === 16));
  const catalog = appendPresets(bytes, { ...whole, first: undefined, presets: usable });
  assert.equal(catalog.ok, true, catalog.reasons.join(" "));
  const before = menuLength(catalog.bytes, "ifx").value;
  const res = appendPresets(catalog.bytes, patch);
  assert.equal(res.ok, true, res.reasons.join(" "));
  assert.equal(menuLength(res.bytes, "ifx").value, before + FILTERS.length);
  // on the device: 38 of Korg's, the whole catalog, then ours
  assert.ok(38 + whole.presets.filter(p => p.kind === "ifx").length + FILTERS.length <= 128);
  FILTERS.forEach((f, i) => {
    const at = recordOf(res.bytes, "ifx", before + i + 1).file;
    const record = new FxRecord(res.bytes.slice(at, at + RECORD), "ifx");
    assert.equal(record.name, f.name);
    const back = fxFromRecord(record, "ifx", units);
    assert.deepEqual(back.stages.map(s => s.params), f.stages.map(s => s.params), f.name);
    assert.deepEqual(back.map, f.map, f.name);
    const bad = lint(record, { units }).filter(x => ["fatal", "silent", "error"].includes(x.severity));
    assert.deepEqual(bad.map(x => x.code), [], f.name);
  });
});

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
  for (const id of ["synth-filters", "ht-osc", "fx-catalog", "wasp-filters", "script-runtime", "stereo-pad"]) assert.ok(names.has(id), id);
});

test("start image and version are Wasptribe's", () => {
  const splash = JSON.parse(readFileSync(new URL("../firmware/splash.json", import.meta.url), "utf8"));
  assert.equal(splash.changes[0].bytes.length, 2048);
  assert.equal(Buffer.from(versionPatch("0.0.1").changes[0].bytes, "hex").toString("latin1").replace(/\0+$/, ""), "WASPTRIBE 0.0.1");
});

test("the display lights yellow from the start on, a colour of the user still counts (ARM code in Unicorn)", () => {
  const python = join(UPSTREAM, process.platform === "win32" ? "tools/emu/.venv/Scripts/python.exe" : "tools/emu/.venv/bin/python");
  const r = spawnSync(python, [fileURLToPath(new URL("display_light.py", import.meta.url)), UPSTREAM], { cwd: UPSTREAM, encoding: "utf8" });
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
