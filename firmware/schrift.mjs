/**
 * Wasptribe's pixel font: thick stems, thin bars and round corners, as in the role playing games of the old handhelds. All drawings are our own.
 * One set of drawings, 5 wide and 7 high, is widened and stretched into the fonts of the firmware: font 1 (values), 2 and 3 (titles), and the
 * 5 x 7 font of the menus. Font 0, the tiny line on top, is too narrow for thick stems and keeps BLECHTRIBE's drawing.
 */
export const CAPS = {
  A: ".###. ##.## ##.## ##### ##.## ##.## ##.##", B: "####. ##.## ##.## ####. ##.## ##.## ####.", C: ".###. ##.## ##... ##... ##... ##.## .###.",
  D: "####. ##.## ##.## ##.## ##.## ##.## ####.", E: "##### ##... ##... ####. ##... ##... #####", F: "##### ##... ##... ####. ##... ##... ##...",
  G: ".#### ##... ##... ##.## ##.## ##.## .####", H: "##.## ##.## ##.## ##### ##.## ##.## ##.##", I: "#### .##. .##. .##. .##. .##. ####",
  J: "...## ...## ...## ...## ##.## ##.## .###.", K: "##.## ##.## ####. ###.. ####. ##.## ##.##", L: "##... ##... ##... ##... ##... ##... #####",
  M: "#...# ##.## ##### ##### #.#.# #...# #...#", N: "##..# ##..# ###.# ##### #.### #..## #..##", O: ".###. ##.## ##.## ##.## ##.## ##.## .###.",
  P: "####. ##.## ##.## ##.## ####. ##... ##...", Q: ".###. ##.## ##.## ##.## ##.## ####. .##.#", R: "####. ##.## ##.## ####. ###.. ##.## ##.##",
  S: ".#### ##... ##... .###. ...## ...## ####.", T: "##### ..##. ..##. ..##. ..##. ..##. ..##.", U: "##.## ##.## ##.## ##.## ##.## ##.## .###.",
  V: "##.## ##.## ##.## ##.## ##.## .###. ..#..", W: "#...# #...# #.#.# ##### ##### ##.## #...#", X: "##.## ##.## .###. ..#.. .###. ##.## ##.##",
  Y: "##.## ##.## ##.## .###. ..#.. ..#.. ..#..", Z: "##### ...## ..##. ..##. .##.. ##... #####",
  0: ".###. #..## #..## #..## #..## #..## .###.", 1: "..##. .###. ..##. ..##. ..##. ..##. .####", 2: ".###. ##.## ...## ..##. .##.. ##... #####",
  3: ".###. ##.## ...## ..##. ...## ##.## .###.", 4: "...## ..### .#.## ##.## ##### ...## ...##", 5: "##### ##... ####. ...## ...## ##.## .###.",
  6: ".###. ##... ##... ####. ##.## ##.## .###.", 7: "##### ##.## ...## ..##. ..##. .##.. .##..", 8: ".###. ##.## ##.## .###. ##.## ##.## .###.",
  9: ".###. ##.## ##.## .#### ...## ...## .###.",
};
/* 7 wide where stretching the middle would spoil the drawing */
const WIDE = {
  0: ".#####. #....## #....## #....## #....## #....## .#####.",
  M: "##...## ###.### ####### ##.#.## ##.#.## ##...## ##...##", N: "##...## ###..## ####.## ##.#### ##..### ##...## ##...##", W: "##...## ##...## ##.#.## ##.#.## ####### ###.### ##...##",
  V: "##...## ##...## ##...## ##...## .##.##. ..###.. ...#...", X: "##...## .##.##. ..###.. ..###.. ..###.. .##.##. ##...##", Y: "##...## ##...## .##.##. ..###.. ...##.. ...##.. ...##..",
  T: "####### ...##.. ...##.. ...##.. ...##.. ...##.. ...##..", Z: "####### ....##. ...##.. ..##... .##.... ##..... #######", K: "##..##. ##.##.. ####... ###.... ####... ##.##.. ##..##.",
  4: "....##. ...###. ..####. .##.##. ####### ....##. ....##.", 2: ".#####. ##...## .....## ...###. .###... ##..... #######", 7: "####### ##...## ....##. ...##.. ..##... ..##... ..##...",
  1: "...##.. .####.. ...##.. ...##.. ...##.. ...##.. .######", R: "######. ##...## ##...## ######. ##.##.. ##..##. ##...##", Q: ".#####. ##...## ##...## ##...## ##.#### ##..##. .####.#",
};
const SIX = {
  M: "#....# ##..## ###### ###### #.##.# #....# #....#", N: "##..## ###.## ###.## ###### ##.### ##.### ##..##", W: "#....# #....# #.##.# ###### ###### ##..## #....#", V: "##..## ##..## ##..## ##..## ##..## .####. ..##..",
  X: "##..## ##..## .####. ..##.. .####. ##..## ##..##", Y: "##..## ##..## ##..## .####. ..##.. ..##.. ..##..", T: "###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##..", Z: "###### ....## ...##. ..##.. .##... ##.... ######",
  K: "##..## ##.##. ####.. ###... ####.. ##.##. ##..##", 4: "...### ..#### .##.## ##..## ###### ....## ....##", 2: ".####. ##..## ....## ..###. .##... ##.... ######", 7: "###### ##..## ....## ...##. ..##.. ..##.. ..##..",
  1: "..##.. .###.. ..##.. ..##.. ..##.. ..##.. ######", R: "#####. ##..## ##..## #####. ####.. ##.##. ##..##", Q: ".####. ##..## ##..## ##..## ##.### ##.##. .###.#", 0: ".####. #...## #...## #...## #...## #...## .####.", 3: ".####. ##..## ....## ..###. ....## ##..## .####.",
};
/* lower case: [rows above the x height, body of 5, rows below] */
export const LOWER = {
  a: ["", ".###. ...## .#### ##.## .####", ""], b: ["##... ##...", "####. ##.## ##.## ##.## ####.", ""], c: ["", ".#### ##... ##... ##... .####", ""], d: ["...## ...##", ".#### ##.## ##.## ##.## .####", ""],
  e: ["", ".###. ##.## ##### ##... .###.", ""], f: [".### ##..", "#### ##.. ##.. ##.. ##..", ""], g: ["", ".#### ##.## ##.## ##.## .####", "...## ####."], h: ["##... ##...", "####. ##.## ##.## ##.## ##.##", ""],
  i: ["## ..", "## ## ## ## ##", ""], j: ["..## ....", "..## ..## ..## ..## ..##", "..## ###."], k: ["##... ##...", "##.## ####. ###.. ####. ##.##", ""], l: ["## ##", "## ## ## ## ##", ""],
  m: ["", "##.#. ##### #.#.# #.#.# #.#.#", ""], n: ["", "####. ##.## ##.## ##.## ##.##", ""], o: ["", ".###. ##.## ##.## ##.## .###.", ""], p: ["", "####. ##.## ##.## ##.## ####.", "##... ##..."], q: ["", ".#### ##.## ##.## ##.## .####", "...## ...##"],
  r: ["", "##.## ####. ##... ##... ##...", ""], s: ["", ".#### ##... .###. ...## ####.", ""], t: [".##.. .##..", "####. .##.. .##.. .##.. ..###", ""], u: ["", "##.## ##.## ##.## ##.## .####", ""], v: ["", "##.## ##.## ##.## .###. ..#..", ""],
  w: ["", "#.#.# #.#.# #.#.# ##### .#.#.", ""], x: ["", "##.## .###. ..#.. .###. ##.##", ""], y: ["", "##.## ##.## ##.## ##.## .####", "...## ####."], z: ["", "##### ..##. ..#.. .##.. #####", ""],
};
const NARROW = {   // for the letters some fonts keep narrow
  3: { l: ["##. ##.", "##. ##. ##. ##. .##", ""], f: [".## ##.", "### ##. ##. ##. ##.", ""], j: [".## ...", ".## .## .## .## .##", ".## ##."], r: ["", "#.# ### ##. ##. ##.", ""], t: ["##. ##.", "### ##. ##. ##. .##", ""], I: "### .#. .#. .#. .#. .#. ###", 1: ".## ### .## .## .## .## .##", J: ".## .## .## .## .## .## ##." },
  4: { s: ["", ".### ##.. .##. ..## ###.", ""], r: ["", "##.# #### ##.. ##.. ##..", ""], t: ["##.. ##..", "#### ##.. ##.. ##.. .###", ""], J: "..## ..## ..## ..## ..## ..## ###.", 1: ".##. ###. .##. .##. .##. .##. ####" },
};
const WIDELOW = { 7: { k: ["##..... ##.....", "##..##. ##.##.. ####... ##.##.. ##..##.", ""], m: ["", "##.##.. ####### ##.#.## ##.#.## ##.#.##", ""], w: ["", "##.#.## ##.#.## ##.#.## ####### .##.##.", ""], x: ["", "##...## .##.##. ..###.. .##.##. ##...##", ""], v: ["", "##...## ##...## .##.##. .##.##. ..###..", ""] },
  6: { v: ["", "##..## ##..## ##..## .####. ..##..", ""], x: ["", "##..## .####. ..##.. .####. ##..##", ""], z: ["", "###### ...##. ..##.. .##... ######", ""], k: ["##.... ##....", "##..## ##.##. ####.. ##.##. ##..##", ""], t: [".##... .##...", "#####. .##... .##... .##... ..###.", ""] } };

const rows = s => (s ? s.split(" ") : []);
/** Rows between the first and last are repeated until there are n, the second and the last but one in turn. */
function tall(list, n) {
  const at = list.map(r => [r]); let upper = true;
  for (let have = list.length; have < n; have++, upper = !upper) { const i = upper ? 1 : list.length - 2; at[i].push(list[i]); }
  return at.flat();
}
const wide = (list, n) => list.map(r => (r.length >= n ? r : r.slice(0, 2) + (r[2] ?? "").repeat(1 + n - r.length) + r.slice(3)));
const pick = (tables, key, w) => tables.map(t => t?.[key]).find(Boolean);

/** One glyph for a cell of w columns, a capital of cap rows, an x height of x rows, asc rows above and desc rows below; null if it does not fit. */
export function glyph(key, w, { cap, x, asc, desc }) {
  const upper = pick([w >= 7 ? WIDE : w === 6 ? SIX : w <= 4 ? NARROW[w] : null, CAPS], key);
  const spec = CAPS[key] ? null : pick([WIDELOW[Math.min(w, 7)], NARROW[w], LOWER], key);
  const fit = (list, n) => { const have = Math.max(...list.map(r => r.length)); return have > w ? null : tall(wide(list, have < 5 ? have : w), n); };
  if (!spec) return CAPS[key] ? fit(rows(upper), cap) : null;
  const [above, body, below] = spec.map(rows), all = [...above, ...body, ...below], have = Math.max(...all.map(r => r.length)); if (have > w) return null;
  const width = have < 5 ? have : w, up = above.length ? wide(above, width) : [], low = below.length ? wide(below, width) : [];
  // the dot of i and j is two rows, a gap and then the letter; stems just grow
  const top = up.length ? (/[ij]/.test(key) ? [...Array(asc > 2 ? 2 : 1).fill(up[0]), ...Array(asc > 2 ? asc - 2 : 1).fill(up[1])] : [up[0], ...Array(asc - 1).fill(up[1])]) : [];
  return [...(low.length ? [-desc] : []), ...top, ...tall(wide(body, width), x), ...(low.length ? [...Array(desc - 1).fill(low[0]), low[1]] : [])];
}

/** The drawings for BLECHTRIBE's font builder: its own art, with our letters and digits in the cells the firmware has. */
export function fontArt(theirs, fonts) {
  const shape = { 1: { cap: 11, x: 8, asc: 3, desc: 2 }, 2: { cap: 9, x: 6, asc: 3, desc: 2 }, 3: { cap: 9, x: 7, asc: 3, desc: 2 } }, out = { ...theirs };
  for (const [id, s] of Object.entries(shape)) {
    out[id] = { ...theirs[id] };
    for (const key of [...Object.keys(CAPS), ...Object.keys(LOWER)]) {
      const g = fonts[id].glyphs.get(key.codePointAt(0)), room = g.adv - 1, high = g.h + g.yo;
      for (let w = Math.min(room, 7); w > 1; w--) {
        const got = glyph(key, w, { ...s, asc: Math.max(1, high - s.x), desc: Math.max(1, -g.yo) }); if (!got) continue;
        const pad = ".".repeat(Math.max(0, Math.floor((room - Math.max(...got.filter(r => typeof r === "string").map(r => r.length))) / 2)));
        out[id][key] = got.map(r => (typeof r === "string" ? pad + r : r)); break;
      }
    }
  }
  return out;
}

/** The 5 x 7 font of the menus as five column bytes each, on top of BLECHTRIBE's rows (0x20 on). Descenders take the seventh row and the one below is lost. */
export function menuFont(theirs) {
  const out = theirs.slice(), hex = list => { const w = Math.max(...list.map(r => r.length)), pad = Math.floor((5 - w) / 2); let s = ""; for (let x = 0; x < 5; x++) { let b = 0; list.forEach((r, y) => { if (r[x - pad] === "#") b |= 1 << y; }); s += b.toString(16).padStart(2, "0"); } return s; };
  for (const key of Object.keys(CAPS)) out[key.codePointAt(0) - 32] = hex(rows(CAPS[key]));
  for (const [key, [above, body, below]] of Object.entries(LOWER)) {
    const up = rows(above), mid = rows(body), low = rows(below);
    out[key.codePointAt(0) - 32] = hex(low.length ? [".....", mid[0], mid[1], mid[2], mid[4], ...low] : [...(up.length ? up : [".....", "....."]), ...mid].map(r => r));
  }
  const dots = "##.##"; for (const [i, k] of [[0x7f, "a"], [0x80, "o"], [0x81, "u"]]) out[i - 32] = hex([dots, ".....", ...rows(LOWER[k][1])]);
  return out;
}
