#!/usr/bin/env node
/**
 * npm run emulator: baut die Webseite docs/ (GitHub Pages: Branch main, Ordner /docs): index.html mit Emulator,
 * Sample-Packer und Tutorial, die Schriften, dazu docs/tutorial.md.
 */
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { PIN, ROOT, UPSTREAM, VERSION } from "./lib.mjs";
import { loadingAnimation, wasptribePatches } from "./patches.mjs";
import { TUTORIAL } from "../emulator/src/tutorial.mjs";

const read = path => readFileSync(join(ROOT, path), "utf8");
const REPO = `https://github.com/${JSON.parse(read("package.json")).repo}`;
const plain = code => code.replace(/^import .*$/gm, "").replace(/^export /gm, "");
const engine = read("emulator/src/engine.mjs");
const live = `// Wasptribe, AGPL-3.0-only: emulator/src/engine.mjs and live.mjs
${plain(engine)}
${plain(read("emulator/src/live.mjs"))}
registerProcessor("wasp", class extends AudioWorkletProcessor {
  constructor() { super(); this.live = new Live(sampleRate); this.port.onmessage = e => { if (e.data.port) { this.line?.close(); this.line = e.data.port; this.line.onmessage = m => this.live.message(m.data); this.live.report = m => this.line.postMessage(m); this.live.message({ reset: 1 }); } else this.live.message(e.data); }; }
  process(i, o) { this.live.process(o[0][0], o[0][1]); return true; }
});
`;
// in the address of the files in docs/arm: a browser that kept old ones fetches them again when they changed, also within a version
const stamp = ["machine.wasm", "worker.mjs", "card.mjs"].reduce((h, f) => h.update(readFileSync(join(ROOT, "emulator/arm", f))), createHash("sha256").update(live)).digest("hex").slice(0, 8);
const tutorial = plain(read("emulator/src/tutorial.mjs"));
const script = `${plain(read("emulator/src/drumkit.mjs"))}
${plain(read("emulator/src/samplefile.mjs"))}
${read("site/decode.js")}
const VERSION = "${VERSION}", STAMP = "${stamp}";
const SPLASH = "${JSON.parse(read("firmware/splash.json")).changes[0].bytes}";
${tutorial}
${plain(read("emulator/src/demo.mjs"))}
${read("emulator/src/face.js")}
${read("site/page.js")}
${read("site/film.js")}
${plain(read("site/english.mjs"))}
${read("site/language.js")}`.replaceAll("</script", "<\\/script");   // must not end the script

const docs = join(ROOT, "docs");
mkdirSync(join(docs, "lib"), { recursive: true });
for (const f of readdirSync(join(ROOT, "site/lib"))) copyFileSync(join(ROOT, "site/lib", f), join(docs, "lib", f));
writeFileSync(join(docs, "index.html"), `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8">
<title>Wasptribe</title>
<meta name="claude:search" content="Webseite von Wasptribe, einer Firmware für die Korg Electribe 2 Sampler: spielbarer Emulator mit 16 Pads, Step-Sequencer, Filtern und 303-Acid, ein Sample-Packer, der eigene Samples in eine e2sSample.all packt, ein geführtes Tutorial, Update News und die Anleitung zum Aufspielen. Schwarz und gelb, mit Wespenkopf in Pixelgrafik.">
<meta name="description" content="Mehr Filter und Acid für die Electribe 2 Sampler, auf Basis von Hacktribe und BLECHTRIBE. Emulator, Sample-Packer und Tutorial im Browser.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
${read("site/style.css")}
.emu {
${read("emulator/src/style.css").replace(":root{color-scheme:dark;", "{")}
}
</style></head>
<body>
${read("site/body.html").replace("{{EMULATOR}}", read("emulator/src/body.html")).replaceAll("{{REPO}}", REPO)}
<script>
${script}
</script>
<script type="module">
// loaded when the section comes near
new IntersectionObserver((seen, o) => { if (seen.some(e => e.isIntersecting)) { o.disconnect(); import("./bau.js?v=${VERSION}").then(m => m.start({ hacktribeUrl: "https://raw.githubusercontent.com/bangcorrupt/hacktribe/${PIN.hacktribe}/patch/hacktribe-2.patch" })); } }, { rootMargin: "800px" }).observe(document.getElementById("baukasten"));
</script>
</body></html>
`);
writeFileSync(join(docs, "tutorial.md"), `# Tutorial

Zehn Schritte, im Emulator und am Gerät. Auf der [Webseite](index.html#tutorial) führt dich der Emulator durch.

${TUTORIAL.map((t, i) => `## ${i + 1}. ${t.title}\n\n**Im Emulator:** ${t.here}\n\n**Am Gerät:** ${t.device}\n`).join("\n")}`);
// the machine runs in a worker of its own (GPL-2.0, emulator/arm), the sound in an AudioWorklet
mkdirSync(join(docs, "arm"), { recursive: true });
for (const f of ["machine.wasm", "worker.mjs", "card.mjs", "LICENSE"]) copyFileSync(join(ROOT, "emulator/arm", f), join(docs, "arm", f));
writeFileSync(join(docs, "arm/live.js"), live);
// the Baukasten: BLECHTRIBE's patcher and formats in one module, our patches and the checksum of the file that passed the check
const { build } = createRequire(join(UPSTREAM, "package.json"))("esbuild");
await build({ entryPoints: [join(ROOT, "site/bau.mjs")], bundle: true, format: "esm", minify: true, charset: "utf8", target: "es2022", outfile: join(docs, "bau.js"), alias: { "@up": UPSTREAM }, legalComments: "none", banner: { js: "// Wasptribe, AGPL-3.0-only, mit Teilen von BLECHTRIBE (Kuhler Buhler, AGPL-3.0). Quelle: site/bau.mjs" }, logLevel: "error" });
const checked = JSON.parse(read("firmware/checked.json"));
if (checked.version !== VERSION) console.warn(`Achtung: firmware/checked.json ist von ${checked.version}. Erst npm run firmware, dann npm run emulator.`);
writeFileSync(join(docs, "bau.json"), JSON.stringify({ ...checked, anim: Buffer.from(await loadingAnimation()).toString("base64"), patches: await wasptribePatches() }));
console.log(`docs/ gebaut (Wasptribe ${VERSION})`);
