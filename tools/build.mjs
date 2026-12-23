#!/usr/bin/env node
/**
 * npm run firmware -- /pfad/SYSTEM.VSB [--full]
 *
 * Baut Wasptribe aus der eigenen SYSTEM.VSB (Electribe 2 Sampler 2.02, Korgs Original oder Hacktribe), prüft die
 * Datei im Emulator und legt sie erst nach bestandener Prüfung nach dist/. Ohne bestandene Prüfung gibt es keine Datei.
 * --full lässt alle Prüffälle laufen (kann Stunden dauern), sonst laufen Start, Rettungswege und die Filterfälle.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { ROOT, UPSTREAM, VERSION, upstream } from "./lib.mjs";
import { cardFiles, wasptribePatches } from "./patches.mjs";

const args = process.argv.slice(2);
const full = args.includes("--full");
const input = args.find(a => !a.startsWith("--"));
if (!input || !existsSync(input)) {
  console.error("Aufruf: npm run firmware -- /pfad/SYSTEM.VSB [--full]\nDie SYSTEM.VSB kommt aus Korgs Paket 'electribe sampler System v2.02' oder von deiner Karte.");
  process.exit(2);
}
const { applyPatches } = await import(upstream("src/patch.mjs"));
const { identifyBase } = await import(upstream("src/firmware.mjs"));

const vsbPath = resolve(input);
const vsb = new Uint8Array(readFileSync(vsbPath));
const base = await identifyBase(vsb);
if (!base.ok || base.build === "synth") {
  console.error(base.ok ? "Das ist die Firmware der blauen Electribe 2. Wasptribe ist für den roten Sampler." : base.reasons.join("\n"));
  process.exit(1);
}
console.log(`Basis: ${base.build === "stock" ? "Korg Original 2.02 (Samples ab Platz 19)" : "Hacktribe 2.02 (Samples ab Platz 501)"}`);

const result = await applyPatches(vsb, await wasptribePatches());
if (!result.ok) { console.error(`Nicht gebaut:\n  ${result.reasons.join("\n  ")}`); process.exit(1); }

const dist = join(ROOT, "dist");
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
const untested = join(dist, "UNGEPRUEFT.tmp");
writeFileSync(untested, result.bytes);

const python = join(UPSTREAM, process.platform === "win32" ? "tools/emu/.venv/Scripts/python.exe" : "tools/emu/.venv/bin/python");
const spans = (list, flag) => list.flatMap(([at, n]) => [flag, `0x${at.toString(16)}:${n}`]);
const check = extra => spawnSync(python, ["tools/emu/check.py", "--base", vsbPath, "--patched", untested,
  ...spans(result.allow, "--allow"), ...spans(result.allowCode, "--allow-code"), ...extra], { cwd: UPSTREAM, stdio: "inherit" }).status === 0;
console.log(`Prüfung im Emulator (${full ? "alles, kann Stunden dauern" : "kurz, einige Minuten"}) ...`);
const passed = full ? check([]) : check(["--quick"]);
if (!passed) {
  rmSync(untested, { force: true });
  console.error("\nPrüfung NICHT bestanden. Es gibt keine Datei zum Aufspielen.");
  process.exit(1);
}
const out = join(dist, "SYSTEM.VSB");
renameSync(untested, out);
for (const [path, bytes] of await cardFiles()) {
  const file = join(dist, "card", path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
}
console.log(`\nWasptribe ${VERSION} liegt in dist/SYSTEM.VSB, das Plugin in dist/card. Vor dem Aufspielen: docs/flashen.md lesen.`);
