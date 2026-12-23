#!/usr/bin/env node
/**
 * npm run emulator: baut die Webseite docs/ (GitHub Pages: Branch main, Ordner /docs): index.html mit Emulator,
 * Sample-Packer und Tutorial, lib/stage.js (3D) und die Schriften, dazu docs/tutorial.md. Braucht npm install.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";
import { kuhler } from "./kuhler.mjs";
import { ROOT, VERSION } from "./lib.mjs";
import { FONT } from "../emulator/src/font.mjs";
import { TUTORIAL } from "../emulator/src/tutorial.mjs";
import { FILTERS } from "../firmware/filters.mjs";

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
const FILTERS = ${JSON.stringify(FILTERS)};
const FONT = ${JSON.stringify(FONT.map(g => [...g]))};
const SPLASH = "${JSON.parse(read("firmware/splash.json")).changes[0].bytes}";
${tutorial}
${read("emulator/src/app.js")}
${read("site/page.js")}`.replaceAll("</script", "<\\/script");   // must not end the script

const docs = join(ROOT, "docs");
mkdirSync(join(docs, "lib"), { recursive: true });
for (const f of readdirSync(join(ROOT, "site/lib"))) copyFileSync(join(ROOT, "site/lib", f), join(docs, "lib", f));
await build({ entryPoints: [join(ROOT, "site/stage.mjs")], bundle: true, minify: true, format: "iife", outfile: join(docs, "lib/stage.js"), legalComments: "inline", logLevel: "error" });
writeFileSync(join(docs, "index.html"), `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8">
<title>Wasptribe</title>
<meta name="claude:search" content="Webseite von Wasptribe, einer Firmware für die Korg Electribe 2 Sampler: spielbarer Emulator mit 16 Pads, Step-Sequencer, Filtern und 303-Acid, ein Sample-Packer, der eigene Samples in eine e2sSample.all packt, ein geführtes Tutorial, Update News und die Anleitung zum Aufspielen. Schwarz und gelb, mit Wespenkopf in Pixelgrafik und 3D-Groovebox.">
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
<script src="lib/stage.js" defer></script>
</body></html>
`);
writeFileSync(join(docs, "tutorial.md"), `# Tutorial

Zehn Schritte, im Emulator und am Gerät. Auf der [Webseite](index.html#tutorial) führt dich der Emulator durch.

${TUTORIAL.map((t, i) => `## ${i + 1}. ${t.title}\n\n**Im Emulator:** ${t.here}\n\n**Am Gerät:** ${t.device}\n`).join("\n")}`);
kuhler();
console.log(`docs/ gebaut (Wasptribe ${VERSION})`);
