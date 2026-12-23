#!/usr/bin/env node
/** npm run setup: holt BLECHTRIBE im festgelegten Stand nach .upstream und richtet dessen Emulator ein. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { PIN, UPSTREAM } from "./lib.mjs";

const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" && cmd === "npm" });
  if (r.status !== 0) { console.error(`Abgebrochen bei: ${cmd} ${args.join(" ")}`); process.exit(1); }
};

if (!existsSync(join(UPSTREAM, ".git"))) {
  run("git", ["init", "-q", UPSTREAM]);
  run("git", ["remote", "add", "origin", PIN.repo], UPSTREAM);
}
run("git", ["fetch", "-q", "--depth", "1", "origin", PIN.commit], UPSTREAM);
run("git", ["checkout", "-q", "--force", PIN.commit], UPSTREAM);

// Our changes to BLECHTRIBE's sources. Each text must be there exactly as often as said, or the setup stops.
const W = "WASP ";   // as long as BLECH, so no address behind it moves
const EDITS = [
  ["tools/patch/script_menu.s", [
    ['.asciz "BLECH"', `.asciz "${W}"`, 2],
    // the display lights yellow (red 0x08 and green 0x10) where BLECHTRIBE has the stock white
    ["mov r0, #0x38\n    str r0, [r4, #M_BL_ON]", "mov r0, #0x18\n    str r0, [r4, #M_BL_ON]", 1],
    ["moveq r7, #15\n    moveq r8, #15", "moveq r7, #15\n    moveq r8, #0", 1],
  ]],
  ["tools/patch/script_boot_light.s", [
    // no colour kept yet: yellow from the first light on, not white
    ["    and r1, r0, #0xC7\n    cmp r1, #0x80\n    bne boot_light_out", "    and r1, r0, #0xC7\n    cmp r1, #0x80\n    movne r0, #0x98", 1],
    ["    and r12, r3, #0xC7\n    cmp r12, #0x80\n    bxne lr", "    and r12, r3, #0xC7\n    cmp r12, #0x80\n    movne r3, #0x98", 1],
    ["    cmp r0, #0xB8\n    bxeq lr", "    cmp r0, #0x98\n    bxeq lr", 1],
  ]],
  // the emulator's cases expect the same
  ["tools/emu/menu_cases.py", [
    ['"BLECH"', `"${W}"`, 9], ['r"BLECH \\d', 'r"WASPTRIBE \\d', 1],
    ['stock[0] == {"R": 1.0, "G": 1.0, "B": 1.0}', 'stock[0] == {"R": 1.0, "G": 1.0, "B": 0}', 1],
    ['lights["stock"] == [255, 255, 255]', 'lights["stock"] == [255, 255, 0]', 1],
    ["lit and pins(bare) == GPIO_PINS", "lit and pins(bare) == 0x18", 1],
  ]],
];
for (const [file, edits] of EDITS) {
  const path = join(UPSTREAM, file);
  let text = readFileSync(path, "utf8");
  for (const [from, to, times] of edits) {
    const found = text.split(from).length - 1;
    if (found !== times) { console.error(`${file}: "${from.split("\n")[0]}" ist ${found} mal da, nicht ${times} mal.`); process.exit(1); }
    text = text.replaceAll(from, to);
  }
  writeFileSync(path, text);
}

run("npm", ["ci", "--no-audit", "--no-fund"], UPSTREAM);
run("npm", ["run", "setup:emu"], UPSTREAM);
console.log("\nFertig. Weiter mit: npm run firmware -- SYSTEM.VSB");
