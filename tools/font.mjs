#!/usr/bin/env node
/** node tools/font.mjs SYSTEM.VSB [bild.pbm]: builds firmware/schrift.json, the patch with Wasptribe's font, by BLECHTRIBE's font builder.
 *  The VSB gives the addresses and checksums only, none of its bytes go into the patch. */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, upstream } from "./lib.mjs";
import { fontArt } from "../firmware/schrift.mjs";
const { buildThemePatch, checkArt, readFonts } = await import(upstream("tools/patch/blech_theme.mjs"));
const { FONT_ART } = await import(upstream("tools/patch/blech_theme_art.mjs"));
const vsb = new Uint8Array(readFileSync(process.argv[2])), art = fontArt(FONT_ART, readFonts(vsb));
const bad = checkArt({ fontArt: art }); if (bad.length) console.warn(bad.join("\n"));
const { patch } = buildThemePatch(vsb, { fontArt: art });
writeFileSync(join(ROOT, "firmware/schrift.json"), JSON.stringify({ ...patch, name: "Wasptribe-Schrift und BLECHTRIBEs Symbole" }) + "\n");
if (process.argv[3]) {                                     // a picture of the fonts
  const W = 330, lines = ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz 0123456789", "WASPTRIBE Filter Type GABBER LPF Level 127"], px = Array.from({ length: 3 * 3 * 18 + 40 }, () => new Uint8Array(W)); let y = 0;
  const fonts = readFonts(vsb);
  for (const id of [1, 2, 3]) for (const t of lines) { let x = 2; y += id === 2 ? 14 : 18; for (const c of t) { const g = art[id][c], f = fonts[id].glyphs.get(c.codePointAt(0)); if (g) { const r = g.filter(v => typeof v === "string"), yo = typeof g[0] === "number" ? g[0] : 0; r.forEach((s, i) => [...s].forEach((p, k) => { if (p === "#" && px[y - r.length - yo + i]) px[y - r.length - yo + i][x + k] = 1; })); } x += f.adv; } }
  writeFileSync(process.argv[3], `P1\n${W} ${px.length}\n${px.map(r => [...r].join(" ")).join("\n")}\n`);
}
