#!/usr/bin/env node
/**
 * npm run firmware -- /pfad/SYSTEM.VSB [--full]
 *
 * Baut Wasptribe aus der eigenen SYSTEM.VSB (Electribe 2 Sampler 2.02, Korgs Original oder Hacktribe), prüft die
 * Datei im Emulator und legt sie erst nach bestandener Prüfung nach dist/. Ohne bestandene Prüfung gibt es keine neue Datei,
 * und was in dist/ schon liegt, bleibt.
 * --full lässt alle Prüffälle laufen (kann Stunden dauern), sonst laufen Start, Rettungswege und die Filterfälle.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { PIN, ROOT, UPSTREAM, VERSION, upstream } from "./lib.mjs";
import { applyWasptribe } from "./patches.mjs";
import { whyNot } from "./why.mjs";

const args = process.argv.slice(2);
const full = args.includes("--full");
const input = args.find(a => !a.startsWith("--"));
if (!input || !existsSync(input)) {
  console.error("Aufruf: npm run firmware -- /pfad/SYSTEM.VSB [--full]\nDie SYSTEM.VSB kommt aus Korgs Paket 'electribe sampler System v2.02' oder von deiner Karte.");
  process.exit(2);
}
const { identifyBase } = await import(upstream("src/firmware.mjs"));

const vsbPath = resolve(input), dist = join(ROOT, "dist"), out = join(dist, "SYSTEM.VSB");
if (vsbPath === out) { console.error("Dorthin kommt die fertige Datei. Leg deine SYSTEM.VSB bitte in einen anderen Ordner."); process.exit(2); }
const vsb = new Uint8Array(readFileSync(vsbPath));
const base = await identifyBase(vsb);
if (!base.ok || base.build === "synth") {
  console.error(base.ok ? "Das ist die Firmware der blauen Electribe 2. Wasptribe ist für den roten Sampler." : base.reasons.join("\n"));
  process.exit(1);
}
// The base is Hacktribe 2.02: from Korg's file it is made with Hacktribe's own patch, fetched from its repository.
let hacktribe = vsb;
if (base.build === "stock") {
  const { convertStock } = await import(upstream("src/patcher.mjs"));
  const url = `https://raw.githubusercontent.com/bangcorrupt/hacktribe/${PIN.hacktribe}/patch/hacktribe-2.patch`;
  const answer = await fetch(url);
  if (!answer.ok) { console.error(`Hacktribes Patch lässt sich nicht laden (${answer.status}): ${url}`); process.exit(1); }
  const made = await convertStock(vsb, new Uint8Array(await answer.arrayBuffer()));
  if (!made.ok) { console.error(`Hacktribe lässt sich nicht bauen: ${made.reason}`); process.exit(1); }
  hacktribe = made.bytes;
  console.log("Korg 2.02 zu Hacktribe 2.02 umgewandelt, Prüfsumme stimmt.");
}

const result = await applyWasptribe(hacktribe);
if (!result.ok) { console.error(`Nicht gebaut:\n  ${result.reasons.join("\n  ")}`); process.exit(1); }

mkdirSync(dist, { recursive: true });
const untested = join(dist, "UNGEPRUEFT.tmp");
writeFileSync(untested, result.bytes);
const basePath = join(dist, "basis.tmp");
writeFileSync(basePath, hacktribe);

console.log(`Prüfung im Emulator (${full ? "alles, kann Stunden dauern" : "kurz, einige Minuten"}) ...`);
const python = join(UPSTREAM, process.platform === "win32" ? "tools/emu/.venv/Scripts/python.exe" : "tools/emu/.venv/bin/python");
const spans = (list, flag) => list.flatMap(([at, n]) => [flag, `0x${at.toString(16)}:${n}`]);
const verbose = args.includes("--verbose");
const check = spawnSync(python, ["tools/emu/check.py", "--base", basePath, "--patched", untested,
  ...spans(result.allow, "--allow"), ...spans(result.allowCode, "--allow-code"), ...(full ? [] : ["--quick"])], { cwd: UPSTREAM, encoding: "utf8", maxBuffer: 1 << 28, stdio: verbose ? "inherit" : ["ignore", "pipe", "pipe"] });
rmSync(basePath, { force: true });
if (check.status !== 0) {
  rmSync(untested, { force: true });
  console.error("\nPrüfung NICHT bestanden. Es gibt keine neue Datei zum Aufspielen.");
  if (!verbose) console.error(whyNot(check));
  if (existsSync(out)) console.error("dist/SYSTEM.VSB ist noch die von einem früheren Lauf.");
  process.exit(1);
}
renameSync(untested, out);
// the page builds the same file and compares (site/bau.mjs)
writeFileSync(join(ROOT, "firmware/checked.json"), JSON.stringify({ version: VERSION, sha256: createHash("sha256").update(result.bytes).digest("hex") }) + "\n");
console.log(`\nWasptribe ${VERSION} liegt in dist/SYSTEM.VSB. Vor dem Aufspielen: docs/flashen.md lesen.`);
