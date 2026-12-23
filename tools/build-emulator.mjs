#!/usr/bin/env node
/**
 * npm run emulator: baut die Webseite docs/ (GitHub Pages: Branch main, Ordner /docs): index.html mit Emulator,
 * Sample-Packer und Tutorial, die Schriften, dazu docs/tutorial.md.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, VERSION } from "./lib.mjs";
import { TUTORIAL } from "../emulator/src/tutorial.mjs";

const read = path => readFileSync(join(ROOT, path), "utf8");
const REPO = `https://github.com/${JSON.parse(read("package.json")).repo}`;
const plain = code => code.replace(/^import .*$/gm, "").replace(/^export /gm, "");
const engine = read("emulator/src/engine.mjs");
const names = [...engine.matchAll(/^export (?:const|function|class) (\w+)/gm)].map(m => m[1]);
const tutorial = plain(read("emulator/src/tutorial.mjs"));
const script = `function engineModule() {\n${plain(engine)}\nreturn { ${names.join(", ")} };\n}
const E = engineModule();
${plain(read("emulator/src/samplefile.mjs"))}
${read("site/decode.js")}
const VERSION = "${VERSION}";
const SPLASH = "${JSON.parse(read("firmware/splash.json")).changes[0].bytes}";
${tutorial}
${plain(read("emulator/src/demo.mjs"))}
${read("emulator/src/face.js")}
${read("site/page.js")}`.replaceAll("</script", "<\\/script");   // must not end the script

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
</body></html>
`);
writeFileSync(join(docs, "tutorial.md"), `# Tutorial

Zehn Schritte, im Emulator und am Gerät. Auf der [Webseite](index.html#tutorial) führt dich der Emulator durch.

${TUTORIAL.map((t, i) => `## ${i + 1}. ${t.title}\n\n**Im Emulator:** ${t.here}\n\n**Am Gerät:** ${t.device}\n`).join("\n")}`);
// the machine runs in a worker of its own (GPL-2.0, emulator/arm), the sound in an AudioWorklet
rmSync(join(docs, "kuhler"), { recursive: true, force: true });
mkdirSync(join(docs, "arm"), { recursive: true });
for (const f of ["machine.wasm", "worker.mjs", "card.mjs", "LICENSE"]) copyFileSync(join(ROOT, "emulator/arm", f), join(docs, "arm", f));
writeFileSync(join(docs, "arm/live.js"), `// Wasptribe, AGPL-3.0-only: emulator/src/engine.mjs and live.mjs
${plain(engine)}
${plain(read("emulator/src/live.mjs"))}
registerProcessor("wasp", class extends AudioWorkletProcessor {
  constructor() { super(); this.live = new Live(sampleRate); this.port.onmessage = e => { if (e.data.port) { this.line?.close(); this.line = e.data.port; this.line.onmessage = m => this.live.message(m.data); this.live.report = m => this.line.postMessage(m); this.live.message({ reset: 1 }); } else this.live.message(e.data); }; }
  process(i, o) { this.live.process(o[0][0], o[0][1]); return true; }
});
`);
console.log(`docs/ gebaut (Wasptribe ${VERSION})`);
