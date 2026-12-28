#!/usr/bin/env node
/**
 * npm run emulator: baut die Webseite docs/ (GitHub Pages: Branch main, Ordner /docs): index.html mit Emulator,
 * Sample-Packer und Tutorial, die Schriften, dazu docs/tutorial.md.
 */
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { PIN, ROOT, UPSTREAM, VERSION } from "./lib.mjs";
import { bluePatch, loadingAnimation, wasptribePatches } from "./patches.mjs";
import { TUTORIAL } from "../emulator/src/tutorial.mjs";

const read = path => readFileSync(join(ROOT, path), "utf8");
const { repo, stable: STABLE } = JSON.parse(read("package.json")), REPO = `https://github.com/${repo}`;
// STABLE ran on a real device; anything newer is offered as a test version until package.json says otherwise
const TESTING = STABLE !== VERSION, STAND = { STABLE, TEST: TESTING ? VERSION : "keine", TESTTEXT: TESTING ? "Nur im Firmware-Emulator geprüft. Für Tester, die den Rückweg kennen." : "Neue Versionen stehen erst hier, bevor sie stabil heißen." };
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
${plain(read("emulator/src/patternfile.mjs"))}
${read("site/decode.js")}
const VERSION = "${VERSION}", STABLE = "${STABLE}", TESTING = ${TESTING}, STAMP = "${stamp}";
const SPLASH = "${JSON.parse(read("firmware/logo.json")).changes[0].bytes}";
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
<meta name="description" content="Gabber, Tribe und Acid für die Electribe 2 Sampler. Mit eigener 303, im Browser spielbar. Emulator, Sample-Packer und Tutorial im Browser.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#000000">
<link rel="preload" href="lib/wasp-pixel.woff2" as="font" type="font/woff2" crossorigin>
<style>
${read("site/style.css")}
.emu {
${read("emulator/src/style.css").replace(":root{color-scheme:dark;", "{")}
}
</style></head>
<body>
${read("site/body.html").replace("{{EMULATOR}}", read("emulator/src/body.html")).replaceAll("{{REPO}}", REPO).replace(/{{(STABLE|TESTTEXT|TEST)}}/g, (_, k) => STAND[k])}
<script src="lib/lenis.min.js"></script>
<script>
${script}
</script>
<script type="module">
// loaded when the section comes near
new IntersectionObserver((seen, o) => { if (seen.some(e => e.isIntersecting)) { o.disconnect(); import("./bau.js?v=${VERSION}").then(m => m.start({ hacktribeUrl: "https://raw.githubusercontent.com/bangcorrupt/hacktribe/${PIN.hacktribe}/patch/hacktribe-2.patch", stable: "${STABLE}", release: "${VERSION}" })); } }, { rootMargin: "800px" }).observe(document.getElementById("baukasten"));
</script>
</body></html>
`);
writeFileSync(join(docs, "version.json"), JSON.stringify({ version: VERSION }) + "\n");   // WASP CHOPPER's site reads it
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
const bau = JSON.stringify({ ...checked, bluePatch: bluePatch(), anim: Buffer.from(await loadingAnimation()).toString("base64"), patches: await wasptribePatches() });
writeFileSync(join(docs, "bau.json"), bau);
if (!TESTING) writeFileSync(join(docs, "stable.json"), bau);     // stays as it is while a test version is out
else if (!existsSync(join(docs, "stable.json"))) throw new Error("docs/stable.json fehlt: einmal mit stable = release bauen");
console.log(`docs/ gebaut (Wasptribe ${VERSION})`);
