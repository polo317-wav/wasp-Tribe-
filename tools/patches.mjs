/** The set of patches Wasptribe is made of, and the files it brings for the card. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT, UPSTREAM, VERSION, upstream } from "./lib.mjs";
import { filterPatch } from "../firmware/filters.mjs";

const json = path => JSON.parse(readFileSync(path, "utf8"));

/** "WASPTRIBE 0.0.1" on the version page: 16 bytes at 0xC014FCF0, free (FF) in every 2.02 build. */
export function versionPatch(version = VERSION) {
  const text = `WASPTRIBE ${version}`;
  if (text.length > 15) throw new Error(`${text}: höchstens 15 Zeichen`);
  const bytes = Buffer.alloc(16);
  bytes.write(text, "latin1");
  return {
    format: "gelumpe-patch", version: 1, id: "blech-version", name: "Wasptribe-Version im Menü", builds: ["hacktribe", "stock"],
    changes: [{ file: 0x14FCF0 + 0x100, bytes: bytes.toString("hex"), expect: createHash("sha256").update(Buffer.alloc(16, 0xff)).digest("hex") }],
    ram: [],
  };
}

/** BLECHTRIBE's own set, with our start image and version in place of its own, plus the filter pack. */
export async function wasptribePatches() {
  const made = spawnSync(process.execPath, ["tools/patch/ensure-runtime.mjs"], { cwd: UPSTREAM, encoding: "utf8" });
  if (made.status !== 0) throw new Error(made.stderr || made.stdout);
  const set = json(join(UPSTREAM, "data/patches/blech.json")).patches;
  const swap = { "assets/blechy/splash.json": json(join(ROOT, "firmware/splash.json")), "data/patches/blech-version.json": versionPatch() };
  for (const path of Object.keys(swap)) if (!set.includes(path)) throw new Error(`${path} fehlt im Satz von BLECHTRIBE`);
  const patches = set.map(path => swap[path] ?? json(join(UPSTREAM, path)));
  patches.push(filterPatch(json(join(UPSTREAM, "data/units.json"))));
  return patches;
}

/** The plugin WASP 303 as e2sPlugin.all: [path on the card, bytes]. */
export async function cardFiles() {
  const { compile } = await import(upstream("src/script/compiler.mjs"));
  const { packAll } = await import(upstream("src/script/archive.mjs"));
  const { markProbed } = await import(upstream("src/script/blob.mjs"));
  const { SimDevice } = await import(upstream("src/script/sim.mjs"));
  const built = compile(readFileSync(join(ROOT, "firmware/wasp303.js"), "utf8"), { name: "WASP 303" });
  if (!built.ok) throw new Error(JSON.stringify(built.errors));
  // ready kommt vor dem Öffnen, wie am Gerät; probe() von BLECHTRIBE öffnet die App schon vor dem ersten Rahmen
  const device = new SimDevice();
  const loaded = device.load(built.blob);
  const faults = loaded.ok ? [...device.run(5), ...(device.openApp(device.apps[0].id) ? device.run(50) : [1])] : [loaded.error];
  if (faults.length) throw new Error(`WASP 303 besteht die Probe nicht: ${JSON.stringify(faults)}`);
  const pack = packAll([markProbed(built.blob)]);
  if (!pack.ok) throw new Error(pack.error.message);
  const files = [["KORG/blechtribe/Plugin/e2sPlugin.all", pack.bytes]];
  return files;
}
