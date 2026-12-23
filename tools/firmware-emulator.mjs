#!/usr/bin/env node
/** npm run emulator:firmware: BLECHTRIBEs Emulator, der den echten ARM-Code einer SYSTEM.VSB ausführt (ohne Ton). */
import { spawnSync } from "node:child_process";
import { UPSTREAM } from "./lib.mjs";
console.log("Seite öffnen, Bereich Emulator, dann dist/SYSTEM.VSB wählen.");
process.exit(spawnSync(process.execPath, ["tools/start.mjs"], { cwd: UPSTREAM, stdio: "inherit" }).status ?? 1);
