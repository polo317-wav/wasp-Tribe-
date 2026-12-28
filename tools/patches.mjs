/** The set of patches Wasptribe is made of, and the files it brings for the card. */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT, UPSTREAM, STABLE, VERSION, upstream } from "./lib.mjs";

const json = path => JSON.parse(readFileSync(path, "utf8"));

/** "WASP 0.3.0.3" on the version page: 16 bytes at 0xC014FCF0, free (FF) in every 2.02 build. */
export function versionPatch(version = VERSION) {
  const text = `WASP ${version}`;
  if (text.length > 15) throw new Error(`${text}: höchstens 15 Zeichen`);
  const bytes = Buffer.alloc(16);
  bytes.write(text, "latin1");
  return {
    format: "gelumpe-patch", version: 1, id: "blech-version", name: "Wasptribe-Version im Menü", builds: ["hacktribe", "stock"],
    changes: [{ file: 0x14FCF0 + 0x100, bytes: bytes.toString("hex"), expect: createHash("sha256").update(Buffer.alloc(16, 0xff)).digest("hex") }],
    ram: [],
  };
}

/** The card folder KORG/wasptribe in a patch: each text naming blechtribe, a zero behind it, so no address moves. Doom keeps its path. */
export function ourFolder(patch) {
  const rename = hex => {
    let text = Buffer.from(hex, "hex").toString("latin1");
    text = text.replace(/[ -~]*blechtribe[ -~]*\0/g, t => t.includes("SD:/KORG/") ? t : t.replace("blechtribe", "wasptribe") + "\0");
    return Buffer.from(text, "latin1").toString("hex");
  };
  if (patch.id === "script-runtime") return patch;   // tools/setup.mjs did it in the source
  return { ...patch, changes: patch.changes?.map(c => typeof c.bytes === "string" ? { ...c, bytes: rename(c.bytes) } : c) };
}

/** BLECHTRIBE's own set, with our start image and version in place of its own, plus the filter types GABBER, TRIBE and FRENCH. */
export async function wasptribePatches() {
  await buildApps();
  for (const build of ["hacktribe", "stock"]) {              // the red Electribe only
    const made = spawnSync(process.execPath, ["tools/patch/ensure-runtime.mjs", "--build", build], { cwd: UPSTREAM, encoding: "utf8" });
    if (made.status !== 0) throw new Error(made.stderr || made.stdout);
  }
  const set = json(join(UPSTREAM, "data/patches/blech.json")).patches;
  const swap = { "assets/blechy/splash.json": json(join(ROOT, "firmware/logo.json")), "data/patches/blech-version.json": versionPatch(), "data/patches/blech-theme.json": json(join(ROOT, "firmware/schrift.json")), "data/patches/power-off.json": json(join(ROOT, "firmware/power-off.json")),
    // BLECHTRIBE's own with two repairs in tools/patch/pattern_switch.py: wh_stopped_go clears [r4, #0x340] (mov r0, #0 and strb behind its first `bne wh_group_load`), or a wheel step, a knob and another
    // wheel step within a tenth of a second left PLAY waiting for a load that never came; and stop_hook, called by SHIFT and PLAY (return address 0xC00830C4) while a pattern is only viewed, takes it as the
    // firmware does (behind `bne st_out`: ldrb r0, [sp, #20]; cmp r0, #0xC4; bleq VIEW_TAKE; beq st_flags), or the pattern went silent
    "data/patches/pattern-switch.json": json(join(ROOT, "firmware/pattern-switch.json")) };
  for (const path of Object.keys(swap)) if (!set.includes(path)) throw new Error(`${path} fehlt im Satz von BLECHTRIBE`);
  const patches = set.map(path => ourFolder(swap[path] ?? json(join(UPSTREAM, path))));
  patches.push(json(join(ROOT, "firmware/filter-types.json")));
  patches.push(json(join(ROOT, "firmware/stage2-memory.json")));     // BLECHTRIBE's, newer than the pinned state: memory of its own for the second insert effect
  return patches;
}

/** The five apps built into the firmware: [name, source, file the runtime's builder reads (tools/setup.mjs, EDITS)]. */
export function apps() {
  const { width, frames } = json(join(ROOT, "firmware/wespe-frames.json"));
  const pictures = [`const W = ${width};`, ...frames.slice(0, 4).map((f, i) => `const w${i} = [${f}];`)].join("\n");
  const source = name => readFileSync(join(ROOT, "firmware", name), "utf8");
  return [["Wespe", source("wespe.js").replace("// @@FRAMES@@", () => pictures), "wespe-block.hex"], ["WASP 303", source("wasp303.js"), "wasp303-block.hex"], ["EUCLID", source("euclid.js"), "euclid-block.hex"], ["WASP KICK", source("kick.js"), "kick-block.hex"], ["WASP INFO", source("info.js").replace("@@VERSION", VERSION), "info-block.hex"]];
}

/** Compiles them, runs them in the browser model and puts their blocks where the builder reads them. */
export async function buildApps() {
  const { compile } = await import(upstream("src/script/compiler.mjs"));
  const { markProbed } = await import(upstream("src/script/blob.mjs"));
  const { SimDevice } = await import(upstream("src/script/sim.mjs"));
  for (const f of ["wasp_glue.s", "wasp_keys.s", "wasp_303.s", "wasp_kick.s", "wasp_menu.s", "wasp_guard.s"]) copyFileSync(join(ROOT, "firmware", f), join(UPSTREAM, "tools/patch", f));
  const blocks = [];
  for (const [name, source, file] of apps()) {
    const built = compile(source, { name });
    if (!built.ok) throw new Error(`${name}: ${JSON.stringify(built.errors)}`);
    const device = new SimDevice();
    const loaded = device.load(built.blob);
    const faults = loaded.ok ? [...device.run(5), ...(device.openApp(device.apps[0].id) ? device.run(50) : [1])] : [loaded.error];
    if (faults.length) throw new Error(`${name} besteht die Probe nicht: ${JSON.stringify(faults)}`);
    const block = Buffer.from(markProbed(built.blob)), hex = block.toString("hex"), path = join(UPSTREAM, "data/script", file);
    if (!existsSync(path) || readFileSync(path, "utf8") !== hex) writeFileSync(path, hex);
    blocks.push(block);
  }
  return blocks;
}

/** While the samples load: the start image (firmware/logo.json), which alone would be gone after a fifth of a second, and the percent, in place of BLECHTRIBE's animation. One picture per percent. */
export async function loadingAnimation() {
  const { encodeAnimation } = await import(upstream("src/loading-anim.mjs"));
  const { FONT } = await import(upstream("data/script/font.mjs"));
  const splash = Buffer.from(json(join(ROOT, "firmware/logo.json")).changes[0].bytes, "hex");
  // the start image: bit 7 on top, a set bit dark; here bit 0 on top, a set bit lit
  const head = Uint8Array.from(splash, b => { let r = 0; for (let i = 0; i < 8; i++) if (!(b & 0x80 >> i)) r |= 1 << i; return r; });
  const progress = Array.from({ length: 101 }, (_, n) => {
    const f = head.slice(), text = `${n}%`;
    if (VERSION !== STABLE) [...`TEST ${VERSION}`].forEach((c, i) => f.set(FONT[c.charCodeAt(0) - 32], 7 * 128 + 1 + 6 * i));   // a test version says so at every start
    [...text].forEach((c, i) => f.set(FONT[c.charCodeAt(0) - 32], 7 * 128 + 126 - 6 * text.length + 6 * i));
    return f;
  });
  return encodeAnimation({ progress }).bytes;
}

/** What the file for the blue Electribe 2 has on top. */
export const bluePatch = () => json(join(ROOT, "firmware/osc-blau.json"));
/** The whole of it on a copy of the user's SYSTEM.VSB: what applyPatches returns. */
export async function applyWasptribe(vsb, { blue = false } = {}) {
  const { applyPatches } = await import(upstream("src/patch.mjs"));
  const { withLoadingAnim } = await import(upstream("src/patcher.mjs"));
  const res = await applyPatches(vsb, [...await wasptribePatches(), ...(blue ? [bluePatch()] : [])]);
  return res.ok ? withLoadingAnim(res, await loadingAnimation()) : res;
}
