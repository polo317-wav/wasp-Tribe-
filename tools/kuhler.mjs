/**
 * Der Emulator von Kuhler Buhler (BLECHTRIBE, AGPL-3.0) für docs/kuhler/: sein Fenster emulator.html mit genau den Dateien,
 * die es lädt, unverändert aus dem festgelegten Stand. Rechnen tut der Dienst auf dem eigenen Rechner (npm run emulator:firmware).
 */
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { PIN, ROOT, UPSTREAM } from "./lib.mjs";

const FILES = [
  "app.css",
  "app/dials.mjs",
  "app/emu-link.mjs",
  "app/emu-window.mjs",
  "app/emulator.mjs",
  "app/fields.mjs",
  "app/icons.mjs",
  "app/led-trace.mjs",
  "app/panel.mjs",
  "app/state.mjs",
  "app/toast.mjs",
  "data/findings.mjs",
  "data/map/firmware.mjs",
  "data/map/fx-params.mjs",
  "data/map/fx-ranges.mjs",
  "data/map/fx.mjs",
  "data/map/global.mjs",
  "data/map/pattern.mjs",
  "data/map/sample.mjs",
  "data/map/screen.mjs",
  "data/originals.mjs",
  "data/panel.mjs",
  "design/colors.min.css",
  "design/fonts/ibm-plex-mono-500-latin.woff2",
  "design/fonts/ibm-plex-sans-latin.woff2",
  "design/root.min.css",
  "design/ui.js",
  "emulator.html",
  "src/bytes.mjs",
  "src/firmware.mjs",
  "src/guards.mjs",
  "src/layout.mjs",
  "src/map/address.mjs",
  "src/map/convert.mjs",
  "src/map/index.mjs",
  "src/map/types.mjs",
  "src/modtable.mjs",
  "src/profile.mjs",
  "src/text.mjs",
  "src/units.mjs"
];

export function kuhler() {
  const site = join(UPSTREAM, "site");
  if (!existsSync(site)) { console.log("docs/kuhler bleibt, wie es ist (ohne npm run setup)"); return; }
  const to = join(ROOT, "docs/kuhler");
  rmSync(to, { recursive: true, force: true });
  const texts = readdirSync(join(site, "app")).filter(f => /^i18n.*\.mjs$/.test(f)).map(f => `app/${f}`);
  for (const file of [...FILES, ...texts]) {
    // the layout stays as in the repository (site/ beside src/ and data/): its modules import each other by ../../src
    const path = [`site/${file}`, file].find(p => existsSync(join(UPSTREAM, p)));
    if (!path) throw new Error(`${file} fehlt bei BLECHTRIBE`);
    mkdirSync(dirname(join(to, path)), { recursive: true });
    cpSync(join(UPSTREAM, path), join(to, path));
  }
  cpSync(join(UPSTREAM, "LICENSE"), join(to, "LICENSE"));
  writeFileSync(join(to, "README.md"), `Emulator-Fenster von Kuhler's GELUMPE / BLECHTRIBE, Copyright Kuhler Buhler, AGPL-3.0 (LICENSE).\nUnverändert aus ${PIN.repo}, Commit ${PIN.commit}. Schriften: IBM Plex, SIL OFL 1.1.\n`);
}
