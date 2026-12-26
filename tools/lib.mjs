import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

export const ROOT = fileURLToPath(new URL("../", import.meta.url));
export const UPSTREAM = process.env.WASP_UPSTREAM ?? join(ROOT, ".upstream");
export const PIN = JSON.parse(readFileSync(join(ROOT, "upstream.json"), "utf8"));
export const VERSION = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).release;   // four numbers; npm takes only three

/** URL of a file of the pinned BLECHTRIBE checkout. */
export function upstream(path) {
  const file = join(UPSTREAM, path);
  if (!existsSync(file)) throw new Error(`${file} fehlt. Zuerst: npm run setup`);
  return pathToFileURL(file).href;
}
export const STABLE = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).stable;
