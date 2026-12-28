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

// For the blue Electribe 2 with Hacktribe: the same and firmware/osc-blau.json. Its own check runs on the blue one's flash.
const blue = await applyWasptribe(hacktribe, { blue: true });
if (!blue.ok) { console.error(`Groovebox nicht gebaut:\n  ${blue.reasons.join("\n  ")}`); process.exit(1); }

mkdirSync(dist, { recursive: true });
const untested = join(dist, "UNGEPRUEFT.tmp"), untestedBlue = join(dist, "UNGEPRUEFT_BLAU.tmp"), basePath = join(dist, "basis.tmp"), outBlue = join(dist, "SYSTEM_Groovebox.VSB");
const python = join(UPSTREAM, process.platform === "win32" ? "tools/emu/.venv/Scripts/python.exe" : "tools/emu/.venv/bin/python");
const spans = (list, flag) => list.flatMap(([at, n]) => [flag, `0x${at.toString(16)}:${n}`]);
const verbose = args.includes("--verbose");
writeFileSync(basePath, hacktribe);
for (const [name, made, path, more] of [["Sampler", result, untested, []], ["Groovebox", blue, untestedBlue, ["--hardware", "blue"]]]) {
  writeFileSync(path, made.bytes);
  console.log(`Prüfung im Emulator, ${name} (${full ? "alles, kann Stunden dauern" : "kurz, einige Minuten"}) ...`);
  const check = spawnSync(python, ["tools/emu/check.py", "--base", basePath, "--patched", path, ...more,
    ...spans(made.allow, "--allow"), ...spans(made.allowCode, "--allow-code"), ...(full ? [] : ["--quick"])], { cwd: UPSTREAM, encoding: "utf8", maxBuffer: 1 << 28, stdio: verbose ? "inherit" : ["ignore", "pipe", "pipe"] });
  if (check.status === 0) continue;
  for (const f of [basePath, untested, untestedBlue]) rmSync(f, { force: true });
  console.error(`\nPrüfung NICHT bestanden (${name}). Es gibt keine neue Datei zum Aufspielen.`);
  if (!verbose) console.error(whyNot(check));
  if (existsSync(out)) console.error("dist/SYSTEM.VSB ist noch die von einem früheren Lauf.");
  process.exit(1);
}
rmSync(basePath, { force: true });
renameSync(untestedBlue, outBlue);
renameSync(untested, out);
// the page builds the same file and compares (site/bau.mjs)
const sum = b => createHash("sha256").update(b).digest("hex");
writeFileSync(join(ROOT, "firmware/checked.json"), JSON.stringify({ version: VERSION, sha256: sum(result.bytes), blue: sum(blue.bytes) }) + "\n");
console.log(`\nWasptribe ${VERSION} liegt in dist/SYSTEM.VSB, die Datei für die Groovebox mit Hacktribe in dist/SYSTEM_Groovebox.VSB. Vor dem Aufspielen: docs/flashen.md lesen.`);
