#!/usr/bin/env node
/**
 * npm run samples -- ORDNER [--from 19] [--base korg|hacktribe] [--out e2sSample.all]
 * Packt alle WAVs eines Ordners (alphabetisch) in eine e2sSample.all, auf der Korg-Basis ab Platz 19 statt 501.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { buildSampleFile, nextSlot, readWav, RANGES } from "../emulator/src/samplefile.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args.splice(i, 2)[1]; };
const base = opt("--base", "korg"), out = opt("--out", "e2sSample.all"), from = Number(opt("--from", base === "korg" ? 19 : 501));
if (!args[0] || !RANGES[base]) { console.error("Aufruf: npm run samples -- ORDNER [--from 19] [--base korg|hacktribe] [--out e2sSample.all]"); process.exit(2); }
const taken = new Set(), samples = [];
for (const file of readdirSync(args[0]).filter(f => /\.wav$/i.test(f)).sort((a, b) => a.localeCompare(b, "de", { numeric: true }))) {
  let wav;
  try { wav = readWav(new Uint8Array(readFileSync(join(args[0], file)))); } catch (e) { console.error(`${file}: ${e.message}, übersprungen`); continue; }
  const slot = nextSlot(taken, from, base);
  if (slot === null) { console.error("Alle Plätze sind belegt, der Rest fehlt in der Datei."); break; }
  taken.add(slot);
  samples.push({ slot, name: basename(file).replace(/\.wav$/i, ""), ...wav });
  console.log(`${String(slot).padStart(3)}  ${file}`);
}
if (!samples.length) { console.error("Keine WAV gefunden."); process.exit(1); }
writeFileSync(out, buildSampleFile(samples, base));
console.log(`${samples.length} Samples in ${out}. Auf der Karte nach KORG/blechtribe/Sample/ legen.`);
