#!/usr/bin/env node
/**
 * npm run emulator:firmware: startet Kuhler Buhlers Emulator-Dienst auf diesem Rechner und die Webseite dazu. Er führt den
 * ARM-Code einer SYSTEM.VSB wirklich aus, ohne Ton. Strg+C beendet beides.
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, join, normalize, sep } from "node:path";
import { ROOT, UPSTREAM } from "./lib.mjs";

const PORT = 8739, HERE = `http://127.0.0.1:${PORT}`, docs = join(ROOT, "docs");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".png": "image/png" };
const server = createServer(async (req, res) => {
  const path = normalize(join(docs, decodeURIComponent(new URL(req.url, HERE).pathname).replace(/\/$/, "/index.html")));
  try {
    if (!path.startsWith(docs + sep)) throw new Error();
    const data = await readFile(path);
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(PORT, "127.0.0.1");
const child = spawn(process.execPath, ["tools/emu/start.mjs", "--page", HERE], { cwd: UPSTREAM, stdio: ["inherit", "pipe", "inherit"] });
child.stdout.setEncoding("utf8");
child.stdout.on("data", text => {
  const link = text.match(/#emu=\S+/);
  if (link) console.log(`\nIm Browser öffnen:\n  ${HERE}/kuhler/site/emulator.html${link[0]}\n\nDort die Datei dist/SYSTEM.VSB hineinziehen und einschalten.`);
});
child.on("exit", code => { server.close(); process.exit(code ?? 0); });
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => child.kill(s));
