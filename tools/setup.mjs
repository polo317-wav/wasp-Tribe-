#!/usr/bin/env node
/** npm run setup: holt BLECHTRIBE im festgelegten Stand nach .upstream und richtet dessen Emulator ein. */
import { copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { PIN, ROOT, UPSTREAM } from "./lib.mjs";
import { menuFont } from "../firmware/schrift.mjs";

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
// Every path in the runtime names our folder. A zero more keeps each text as long as it was.
for (const name of readdirSync(join(UPSTREAM, "tools/patch")).filter(f => f.endsWith(".s"))) {
  const path = join(UPSTREAM, "tools/patch", name), text = readFileSync(path, "utf8");
  writeFileSync(path, text.replace(/\.asciz "SD:KORG\/blechtribe(.*)"/g, '.asciz "SD:KORG/wasptribe$1"\n    .byte 0'));
}
for (const name of ["menu_cases", "ht_osc_cases", "sample_error_cases", "fx_card_cases", "splash_cases", "script_cases", "sysex_cases", "stereo_pad_cases", "loadbar_cases"]) {
  const path = join(UPSTREAM, "tools/emu", name + ".py");
  writeFileSync(path, readFileSync(path, "utf8").replace(/KORG\/blechtribe|blechtribe(?=\/Sample)/g, m => m.replace("blechtribe", "wasptribe")));
}
const W = "WASP ";   // as long as BLECH, so no address behind it moves
export const EDITS = [
  // FILTER TOGGLE (SHIFT and a filter key) knows the families of our types as well: 17 to 19 LPF, 20 to 22 HPF, 23 to 25 BPF
  ["tools/patch/script_shortcuts.s", [["    cmp r1, #17\n    movhs r2, #3\n    bx lr\n", "    cmp r1, #17\n    movhs r2, #0\n    cmp r1, #20\n    movhs r2, #1\n    cmp r1, #23\n    movhs r2, #2\n    cmp r1, #26\n    movhs r2, #3\n    bx lr\n", 1]]],
  ["data/script/contract.mjs", [["filterType: [10, 10, 0, 16]", "filterType: [10, 10, 0, 25]", 1]]],   // GABBER, TRIBE and FRENCH are types 17 to 25
  ["tools/patch/script_menu.s", [
    ["SPLASH_NAME_AT, 19", "SPLASH_NAME_AT, 18", 1],
    ["    bl menu_brw_fill\n    ldr r0, [r4, #0x24]\n", "    bl menu_brw_fill\n    bl wm_frame                 ; the list (firmware/wasp_menu.s)\n    ldr r0, [r4, #0x24]\n", 1],
    ["    bl menu_export_fx\n", "    bl k_export_fx              ; firmware/wasp_kick.s\n", 1],
    // the settings are written by the display's task (firmware/wasp_guard.s), not by the panel's when SHIFT and a pad leave the menu: two tasks at the card at once stop the device
    ["    bne autosave_from_other\n    bl menu_settings_crc\n    str r0, [r4, #M_SNAP]\n", "    bne autosave_from_other\n    ldr r1, =wl_state\n    mov r0, #1\n    strb r0, [r1, #1]\n", 1],
    ["    beq autosave_menu_done\n    bl menu_settings_crc\n    ldr r1, [r4, #M_SNAP]\n    cmp r0, r1\n    beq autosave_menu_done\n    ldr r5, [r4, #M_STATUS]     ; silent: the page shows no status for a save it did not ask for\n    bl menu_settings_save       ; without a card into the flash (M_STATUS 0x45)\n    ldr r0, [r4, #M_STATUS]\n    cmp r0, #1\n    cmpne r0, #0x45\n    streq r5, [r4, #M_STATUS]\n", "    beq autosave_menu_done\n    ldr r1, =wl_state\n    mov r0, #1\n    strb r0, [r1]\n", 1],
    // the list WASP: the main dial runs through its rows, EDIT < and > go on by as many as the display shows (WM_ROWS, firmware/wasp_menu.s)
    ["    cmp r0, #M_LEVEL_PLUGIN\n    beq menu_value_list\n", "    cmp r0, #M_LEVEL_PLUGIN\n    cmpne r0, #1\n    beq menu_value_list\n", 1],
    ["    ldr r1, [r2, #M_PAGE]\n    add r1, r1, #1\n    cmp r1, r0\n    blo menu_next_step\n", "    ldr r1, [r2, #M_PAGE]\n    ldr r3, [r2, #M_LEVEL]\n    cmp r3, #1\n    bne menu_next_one\n    sub r0, r0, #1\n    cmp r1, r0\n    moveq r1, #0\n    beq menu_next_step\n    add r1, r1, #5\n    cmp r1, r0\n    movhi r1, r0\n    b menu_next_step\nmenu_next_one:\n    add r1, r1, #1\n    cmp r1, r0\n    blo menu_next_step\n", 1],
    ["    bne menu_prev_step\n    ldr r3, [r2, #M_LEVEL]\n", "    beq menu_prev_first\n    ldr r3, [r2, #M_LEVEL]\n    cmp r3, #1\n    bne menu_prev_step\n    subs r1, r1, #4\n    movle r1, #1\n    b menu_prev_step\nmenu_prev_first:\n    ldr r3, [r2, #M_LEVEL]\n", 1],
    ['"max 12 apps"', '"max 8 apps "', 1],
    ['.asciz "BLECH"', `.asciz "${W}"`, 2],
    // the display lights yellow (red 0x08 and green 0x10) where BLECHTRIBE has the stock white
    ["mov r0, #0x38\n    str r0, [r4, #M_BL_ON]", "mov r0, #0x18\n    str r0, [r4, #M_BL_ON]", 1],
    // WASP 303 behind CUSTOMIZATION
    ["    beq menu_kind_done\n    bl menu_page_count          ; VERSION", "    beq menu_kind_done\n    cmp r5, #3\n    moveq r0, #15\n    moveq r1, #1\n    beq menu_kind_done\n    cmp r5, #4\n    moveq r0, #15\n    moveq r1, #3\n    beq menu_kind_done\n    cmp r5, #5\n    moveq r0, #15\n    moveq r1, #2\n    beq menu_kind_done\n    cmp r5, #6\n    moveq r0, #15\n    moveq r1, #4\n    beq menu_kind_done\n    bl menu_page_count          ; VERSION", 1],
    ["    sub r5, r5, #3\n    mov r0, #0\n    bl app_count", "    sub r5, r5, #7\n    mov r0, #0\n    bl app_count", 1],
    ["    mov r4, #4                  ; FEATURES", "    mov r4, #8                  ; WASP 303, WASP KICK, EUCLID, WASP INFO, FEATURES", 1],
    ["moveq r7, #15\n    moveq r8, #15", "moveq r7, #15\n    moveq r8, #0", 1],
  ]],
  ["tools/patch/script_boot_light.s", [
    // a flash without saved Globals (a new device) gives FF, which is no colour either
    ["    cmp r0, r1\n    bne boot_light_out\n    ldrb r0, [sp, #2]", "    ldrb r0, [sp, #2]", 1],
    // no colour kept yet: yellow from the first light on, not white
    ["    and r1, r0, #0xC7\n    cmp r1, #0x80\n    bne boot_light_out", "    and r1, r0, #0xC7\n    cmp r1, #0x80\n    movne r0, #0x98", 1],
    ["    and r12, r3, #0xC7\n    cmp r12, #0x80\n    bxne lr", "    and r12, r3, #0xC7\n    cmp r12, #0x80\n    movne r3, #0x98", 1],
    ["    cmp r0, #0xB8\n    bxeq lr", "    cmp r0, #0x98\n    bxeq lr", 1],
  ]],
  // WASP 303, the second app built into the image: behind Blechy's block, record 1 of the app table, a row of its own in the menu
  ["data/script/contract.mjs", [
    // the app table keeps its 13 places, all RAM behind it is taken: 5 built in, 8 from the card (12 with BLECHTRIBE)
    ['int("file", 0, 99)', 'int("file", 0, 109)', 1],                     // ours (firmware/wasp_glue.s): 102 is WASP 303's (wasp_303.s), 103 and 104 draw (wasp_menu.s), 107 to 109 are WASP KICK's (wasp_kick.s)
    ['int("file", 0, 109), int("index", 0, 65535)', 'int("file", 0, 109), int("index", 0, 134217727)', 1],
    ["  max: 12,\n  builtin: 1,\n  slots: 12 + 1,", "  max: 8,\n  builtin: 5,\n  slots: 8 + 5,", 1],
  ]],
  ["tools/patch/script_hooks.py", [
    ["/ 'blechy-block.hex'", "/ 'wespe-block.hex'", 1],   // our dancing wasp in Blechy's place
    ["    block=blechy_block() if blechy is None else blechy\n", `    block=blechy_block() if blechy is None else blechy
    blechy_size=len(block)
    wasp=bytes.fromhex(BLECHY_FILE.with_name('wasp303-block.hex').read_text())
    if len(wasp)%4 or WASP_AREA+len(wasp)>WASP_AREA_END:
        raise ValueError('WASP 303 does not fit its place in the image')\n    kick=bytes.fromhex(BLECHY_FILE.with_name('kick-block.hex').read_text())   # the first place is full: WASP KICK has the second code area\n    if len(kick)%4 or MORE_START+len(kick)>MORE_END:\n        raise ValueError('WASP KICK does not fit its place in the image')\n    pages, page_at=b'', {}                                    # behind the wasp: every later page\n    for name in ('info','euclid'):\n        page_at[name]=PAGES_AREA+len(pages)\n        pages+=bytes.fromhex(BLECHY_FILE.with_name(name+'-block.hex').read_text())\n        page_at[name+'_size']=PAGES_AREA+len(pages)-page_at[name]\n    if len(pages)%4 or PAGES_AREA+len(pages)>PAGES_END:\n        raise ValueError('the pages do not fit their place in the image')\n    if blechy_size>PAGES_AREA-BLECHY_BLOCK:\n        raise ValueError('the wasp runs into the pages')\n`, 1],
    ["vm.sections+hooks.sections+[(BLECHY_BLOCK,block)]", "vm.sections+hooks.sections+[(PAGES_AREA,pages),(WASP_AREA,wasp),(MORE_START,kick),(BLECHY_BLOCK,block)]", 1],
    // the dancing wasp lies at the end of the runtime's code area, its old place belongs to WASP 303 and EUCLID. It has to stay below them: the hooks tell it by its address
    ["BLECHY_BLOCK = 0xC0184000", "BLECHY_BLOCK = 0xC0167000\nPAGES_AREA = 0xC0168000\nPAGES_END = 0xC0170000\nWASP_AREA = 0xC0184000\nWASP_AREA_END = 0xC0188000", 1], ["BLECHY_BLOCK_END = 0xC0188000", "BLECHY_BLOCK_END = 0xC0168000", 1],
    ["origin+len(first)>MORE3_END:", "origin+len(first)>BLECHY_BLOCK:", 1],
    ["(BLECHY_BLOCK,BLECHY_BLOCK+len(self.sections[-1][1]))]:", "(PAGES_AREA,PAGES_AREA+len(self.sections[-4][1])),(WASP_AREA,WASP_AREA+len(self.sections[-3][1])),(BLECHY_BLOCK,BLECHY_BLOCK+len(self.sections[-1][1]))]:", 1],
    ["area(layout['codeEnd'],MORE3_END-layout['codeEnd'],", "area(layout['codeEnd'],BLECHY_BLOCK-layout['codeEnd'],", 1],
    // the loader checks it at power-on like the block beside Blechy's, and like that one not with EXIT held
    ["        vm=self.sections[0]\n        spans.append(", "        block=self.sections[-3]\n        spans.append((block[0],block[0]+len(block[1]),'Der Block von WASP 303 liegt im Abbild wie der von Blechy: derselbe Lader prueft sie und liest ihre Konstanten, sobald das Menue scharf ist.'))\n        block=self.sections[-4]\n        spans.append((block[0],block[0]+len(block[1]),'Die Bloecke von WASP INFO und EUCLID liegen im Abbild wie der von Blechy: derselbe Lader prueft sie und liest ihre Konstanten, sobald  scharf ist.'))\n        block=self.sections[-2]\n        spans.append((block[0],block[0]+len(block[1]),'Der Block von WASP KICK liegt im Abbild wie der von Blechy: derselbe Lader prüft ihn (Prüfsumme, Befehle) und liest seine Konstanten, sobald das Menü scharf ist.'))\n        vm=self.sections[0]\n        spans.append(", 1],
    ["            area(MORE_START,MORE_END-MORE_START,'the second code area of the runtime, empty since its code moved to MORE3_START, kept free as a reserve'", "            area(MORE_START+len(self.sections[-2][1]),MORE_END-MORE_START-len(self.sections[-2][1]),'the rest of the second code area of the runtime behind WASP KICK, kept free as a reserve'", 1],
    ["SITES = (", "SITES = ((0xC005AD44,0xE92D4FF0,'w3_note_on'),(0xC003ED94,0xEBFFFE67,'w3_stage2'),(0xC008552C,0xE59F00B0,'wm_title'),\n         ", 1],
    ["'script_timer.s','script_led.s']", "'script_timer.s','script_led.s']+([] if build == 'synth' else ['wasp_glue.s','wasp_keys.s','wasp_303.s','wasp_kick.s','wasp_menu.s','wasp_guard.s'])", 1],
    ["            area(layout['codeEnd'],BLECHY_BLOCK", "            area(PAGES_AREA+len(self.sections[-4][1]),PAGES_END-PAGES_AREA-len(self.sections[-4][1]),'the rest of the code area behind the pages, kept free for further ones','tools/patch/script_hooks.py:PAGES_END'),\n            area(layout['codeEnd'],BLECHY_BLOCK", 1],
    ["            ('script_save_hook',", "            ('w3_stage2','w3_fits','Die Laderoutine fuer Insert-Effekte laeuft beim Start fuer jeden Part. Solange WASP 303 aus ist, fragt der Teil nur wie Korgs Befehl nach dem Datensatz.'),\n            ('wm_title','wm_title_end','Der Balken hinter dem Titel: Korgs Textfeld zeichnet auch beim Start mit gehaltenen Tasten. Der Teil dreht nur Pixel im Displaybild um und haelt alle Register.'),\n            ('script_save_hook',", 1],
    [".equ BLECHY_SIZE, {len(block)}\\n", ".equ BLECHY_SIZE, {blechy_size}\\n.equ WASP_BLOCK, {WASP_AREA}\\n.equ WASP_SIZE, {len(wasp)}\\n.equ EUCLID_BLOCK, {page_at[\"euclid\"]}\\n.equ EUCLID_SIZE, {page_at[\"euclid_size\"]}\\n.equ KICK_BLOCK, {MORE_START}\\n.equ KICK_SIZE, {len(kick)}\\n.equ INFO_BLOCK, {page_at[\"info\"]}\\n.equ INFO_SIZE, {page_at[\"info_size\"]}\\n.equ OURS_FROM, {PAGES_AREA}\\n", 1],
  ]],
  ["tools/patch/script_builtin.s", [
    ["    b boot_out\nboot_failed:", `    mov r0, r4
    ldr r1, =WASP_BLOCK
    ldr r2, =WASP_SIZE
    mov r3, #1
    ldr r12, =VM_SCRIPT_LOAD_BLOCK_EX
    blx r12
    cmp r0, #0
    movne r0, #1
    bne boot_out
    mov r5, r1
    ldr r2, =APP_STATE
    add r0, r2, #SCRIPT_APPS_TABLE+12
    str r5, [r0, #SCRIPT_APP_ENTRY]
    ldr r1, [r5, #SCRIPT_ENTRY_BLOB]
    add r1, r1, #HDR_NAME
    str r1, [r0, #SCRIPT_APP_NAME]
    mov r1, #SCRIPT_APPS_BUILTIN_GROUP
    str r1, [r0, #SCRIPT_APP_GROUP]
    mov r1, #2
    str r1, [r2, #SCRIPT_APPS_COUNT]
    mov r0, r4
    mov r1, r5
    mov r2, #EV_START
    ldr r3, =HOOK_INPUT
    ldr r12, =VM_SCRIPT_RUN_EVENT
    blx r12
    mov r0, r4
    ldr r1, =EUCLID_BLOCK
    ldr r2, =EUCLID_SIZE
    mov r3, #1
    ldr r12, =VM_SCRIPT_LOAD_BLOCK_EX
    blx r12
    cmp r0, #0
    movne r0, #1
    bne boot_out
    mov r5, r1
    ldr r2, =APP_STATE
    add r0, r2, #SCRIPT_APPS_TABLE+24
    str r5, [r0, #SCRIPT_APP_ENTRY]
    ldr r1, [r5, #SCRIPT_ENTRY_BLOB]
    add r1, r1, #HDR_NAME
    str r1, [r0, #SCRIPT_APP_NAME]
    mov r1, #SCRIPT_APPS_BUILTIN_GROUP
    str r1, [r0, #SCRIPT_APP_GROUP]
    mov r1, #3
    str r1, [r2, #SCRIPT_APPS_COUNT]
    mov r0, r4
    mov r1, r5
    mov r2, #EV_START
    ldr r3, =HOOK_INPUT
    ldr r12, =VM_SCRIPT_RUN_EVENT
    blx r12
    mov r0, r4
    ldr r1, =KICK_BLOCK
    ldr r2, =KICK_SIZE
    mov r3, #1
    ldr r12, =VM_SCRIPT_LOAD_BLOCK_EX
    blx r12
    cmp r0, #0
    movne r0, #1
    bne boot_out
    mov r5, r1
    ldr r2, =APP_STATE
    add r0, r2, #SCRIPT_APPS_TABLE+36
    str r5, [r0, #SCRIPT_APP_ENTRY]
    ldr r1, [r5, #SCRIPT_ENTRY_BLOB]
    add r1, r1, #HDR_NAME
    str r1, [r0, #SCRIPT_APP_NAME]
    mov r1, #SCRIPT_APPS_BUILTIN_GROUP
    str r1, [r0, #SCRIPT_APP_GROUP]
    mov r1, #4
    str r1, [r2, #SCRIPT_APPS_COUNT]
    mov r0, r4
    mov r1, r5
    mov r2, #EV_START
    ldr r3, =HOOK_INPUT
    ldr r12, =VM_SCRIPT_RUN_EVENT
    blx r12
    mov r0, r4
    ldr r1, =INFO_BLOCK
    ldr r2, =INFO_SIZE
    mov r3, #1
    ldr r12, =VM_SCRIPT_LOAD_BLOCK_EX
    blx r12
    cmp r0, #0
    movne r0, #1
    bne boot_out
    mov r5, r1
    ldr r2, =APP_STATE
    add r0, r2, #SCRIPT_APPS_TABLE+48
    str r5, [r0, #SCRIPT_APP_ENTRY]
    ldr r1, [r5, #SCRIPT_ENTRY_BLOB]
    add r1, r1, #HDR_NAME
    str r1, [r0, #SCRIPT_APP_NAME]
    mov r1, #SCRIPT_APPS_BUILTIN_GROUP
    str r1, [r0, #SCRIPT_APP_GROUP]
    mov r1, #5
    str r1, [r2, #SCRIPT_APPS_COUNT]
    mov r0, r4
    mov r1, r5
    mov r2, #EV_START
    ldr r3, =HOOK_INPUT
    ldr r12, =VM_SCRIPT_RUN_EVENT
    blx r12
    mov r0, #1
    b boot_out
boot_failed:`, 1],
    ["    ldr r2, [r1, #SCRIPT_ENTRY_BLOB]\n    ldr r3, =HOOK_POOL", "    ldr r2, [r1, #SCRIPT_ENTRY_BLOB]\n    ldr r3, =OURS_FROM", 1],
  ]],
  // a page of ours that breaks off (firmware/wasp_guard.s)
  ["tools/patch/script_app.s", [["    cmp r1, #SCRIPT_STATE_ARMED\n    bne app_open_fail\n    str r5, [r4, #SCRIPT_APPS_OPEN]\n", "    cmp r1, #SCRIPT_STATE_ARMED\n    beq app_open_armed\n    bl wg_again\n    cmp r0, #0\n    beq app_open_fail\napp_open_armed:\n    str r5, [r4, #SCRIPT_APPS_OPEN]\n", 1]]],
  // what is a plugin's right is WASP 303's too: its screen, the LEDs, its kept values
  // the model gave korg.display.popups to the display's list and lost whose choice it is
  ["src/script/runtime.mjs", [
    ['if (name.startsWith("korg.display."))', 'if (name.startsWith("korg.display.") && !HOLD_CALLS.includes(name))', 1],
  ]],
  // the firmware's value window (sample, knobs) also stands over our own pages; a plugin of the card keeps the whole display as before
  ["tools/patch/script_display.s", [
    ["    mov r6, #22\n    bl display_draw_text\n    ldr r2, =HOOK_RUNTIME\n", "    mov r6, #22\n    bl display_draw_text\n    bl wg_words\n    ldr r2, =HOOK_RUNTIME\n", 1],
    ["    cmp r1, #1\n    beq blit_go\n    cmp r1, #MENU_SCREEN\n", "    cmp r1, #1\n    bne blit_app_menu\n    ldr r2, [r3, #SCRIPT_ENTRY_BLOB]\n    ldr r3, =OURS_FROM\n    cmp r2, r3\n    bhs blit_menu\n    b blit_go\nblit_app_menu:\n    cmp r1, #MENU_SCREEN\n", 1],
  ]],
  ["tools/patch/script_hooks.s", [
    // the keys LPF, HPF and BPF go on to GABBER, TRIBE and FRENCH (firmware/wasp_keys.s)
    ["    bl shortcut_input\n    cmp r0, #0\n    ldr r0, [sp, #8]\n    bne input_drop\n", "    bl shortcut_input\n    cmp r0, #0\n    ldr r0, [sp, #8]\n    bne input_drop\n    bl wasp_keys_input\n    cmp r0, #0\n    ldr r0, [sp, #8]\n    bne input_drop\n", 1],
    // the firmware must see the finger leave the touchpad while a page is open, or the master effect stays where it was; not when the page has the pad
    ["    cmp r1, #13\n    beq input_pass\ninput_mask:\n", "    cmp r1, #13\n    beq input_pass\n    cmp r1, #34\n    bne input_mask\n    ldr r1, [r4, #RT_CAPTURE_MASK]\n    tst r1, #32\n    beq input_pass\ninput_mask:\n", 1],
    ["    cmp r0, #ERR_OK\n    beq frame_dispatched\n    mov r0, r4\n", "    cmp r0, #ERR_OK\n    beq frame_dispatched\n    bl wasp_guard\n    cmp r0, #0\n    bne frame_dispatched\n    mov r0, r4\n", 1],
    ["    bl menu_ask_frame            ; the question", "    bl wasp_keys_frame\n    bl wasp_leave_frame\n    bl menu_ask_frame            ; the question", 1],
    ["    ldr r3, =HOOK_POOL\n    cmp r2, r3\n    blo frame_app_ok", "    ldr r3, =OURS_FROM\n    cmp r2, r3\n    blo frame_app_ok", 1],
    // the main dial belongs to WASP 303 while its screen is open; the firmware would choose another pattern with it
    ["input_mask_app:\n    orr r1, r1, #1\n", `input_mask_app:
    orr r1, r1, #1
    cmp r6, #1
    bne input_mask_go
    ldrb r0, [r5, #0x0d]
    cmp r0, #0
    bne input_mask_go
    ldr r2, [r2, #SCRIPT_ENTRY_BLOB]
    ldr r3, =WASP_BLOCK
    cmp r2, r3
    ldrne r3, =EUCLID_BLOCK
    cmpne r2, r3
    ldrne r3, =KICK_BLOCK
    cmpne r2, r3
    ldrne r3, =INFO_BLOCK
    cmpne r2, r3
    orreq r1, r1, #2
`, 1],
  ]],
  ["tools/patch/script_hw.s", [["    ldr r3, =HOOK_POOL\n    cmp r2, r3\n    bxhs lr", "    ldr r3, =OURS_FROM\n    cmp r2, r3\n    bxhs lr", 1]]],
  ["tools/patch/script_store.s", [["    ldr r0, =HOOK_POOL\n    cmp r11, r0", "    ldr r0, =OURS_FROM\n    cmp r11, r0", 1]]],
  // the browser model answers our calls
  ["src/script/sim.mjs", [['        "korg.file.frame": (slots, file, index) => {\n', `        "korg.file.frame": (slots, file, index) => {
          if (file >= 100) { this.wasp?.push([file, index, Array.from(slots)]); if (file === 107 && (index & 255) === 0) this.kickOn = index >> 8; return file === 105 && index > 0 ? 1 : file === 107 && index === 253 ? this.kickOn ?? 0 : 0; }   // every effect fits behind every other; the kick is on as it was told
`, 1]]],
  // the card folder is KORG/wasptribe; a card with KORG/blechtribe (or hacktribe, electribe sampler) is asked about at the first start
  ["tools/patch/script_file.s", [["GIF_PATH_DIGITS, 26", "GIF_PATH_DIGITS, 25", 1], ["script_file_frame_glue:\n", "script_file_frame_glue:\n    cmp r1, #100\n    bhs w_glue\n    cmp r2, #0x10000\n    movhs r2, #0xFF00\n", 1]]],
  ["tools/patch/script_migrate.s", [
    [".equ MG_LATER_WAIT", ".equ MG_BLECH, 0xC2C             ; 1: choice 0 is KORG/blechtribe, not KORG/hacktribe\n.equ MG_LATER_WAIT", 1],
    ["    ldr r1, =mg_hack_samples\n    bl mg_exists\n", `    ldr r1, =mg_blech_samples
    bl mg_exists
    str r0, [r4, #MG_BLECH]
    cmp r0, #0
    bne mg_blech_has_samples
    ldr r1, =mg_hack_samples
    bl mg_exists
mg_blech_has_samples:
`, 1],
    ["    ldr r1, =mg_hack_pat\n    bl mg_exists\n", `    ldr r1, =mg_blech_pat
    bl mg_exists
    str r0, [r4, #MG_BLECH]
    cmp r0, #0
    bne mg_blech_has_pat
    ldr r1, =mg_hack_pat
    bl mg_exists
mg_blech_has_pat:
`, 1],
    ["    ldrhi r2, =mg_blue_folder\n", `    ldrhi r2, =mg_blue_folder
    bhs mg_folder_picked
    ldr r3, [r4, #MG_BLECH]
    cmp r3, #0
    ldrne r2, =mg_blech_folder
mg_folder_picked:
`, 1],
    ["    ldrhi r4, =mg_t_blue\n", `    ldrhi r4, =mg_t_blue
    bhs mg_title_picked
    ldr r0, [r8, #MG_BLECH]
    cmp r0, #0
    ldrne r4, =mg_t_blech
mg_title_picked:
`, 1],
    ["mg_hack_samples:\n", `mg_blech_samples:
    .asciz "SD:KORG/blechtribe/Sample/e2sSample.all"
mg_blech_folder:
    .asciz "SD:KORG/blechtribe"
mg_blech_pat:
    .asciz "SD:KORG/blechtribe/electribe_sampler_allpattern.e2sallpat"
mg_t_blech:
    .asciz "BLECHTRIBE"
mg_hack_samples:
`, 1],
    ['"NEW: BLECHTRIBE"', '"NEW: WASPTRIBE"', 1],
    // Doom's own program opens KORG/blechtribe/Doom, so its files stay there
    ['    .asciz "Gif"\n    .asciz "Doom"\n', '    .asciz "Gif"\n', 1],
  ]],
  // the emulator's cases expect the same
  ["tools/emu/menu_cases.py", [
    ['LIST_PAGES = ["FEATURES", "PLUGINS", "CUSTOMIZATION"]', 'LIST_PAGES = ["FEATURES", "PLUGINS", "CUSTOMIZATION", "WASP 303", "WASP KICK", "EUCLID", "WASP INFO"]', 1],
    ['"BLECH"', `"${W}"`, 9], ['r"BLECH \\d', 'r"WASP \\d\\.\\d', 1],
    ['stock[0] == {"R": 1.0, "G": 1.0, "B": 1.0}', 'stock[0] == {"R": 1.0, "G": 1.0, "B": 0}', 1],
    ['lights["stock"] == [255, 255, 255]', 'lights["stock"] == [255, 255, 0]', 1],
    ["lit and pins(bare) == GPIO_PINS", "lit and pins(bare) == 0x18", 1],
  ]],
];
// the 5 x 7 font of the menus, with our letters (firmware/schrift.mjs)
{
  const path = join(UPSTREAM, "data/script/font.mjs"), text = readFileSync(path, "utf8"), from = text.indexOf("const ROWS = [") + 14, to = text.indexOf("];", from);
  const rows = menuFont(text.slice(from, to).match(/"[0-9a-f]{10}"/g).map(r => r.slice(1, -1)));
  writeFileSync(path, `${text.slice(0, from)}\n  ${rows.map(r => `"${r}"`).join(", ")},\n${text.slice(to)}`);
}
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

for (const f of ["wasp_glue.s", "wasp_keys.s", "wasp_303.s", "wasp_menu.s"]) copyFileSync(join(ROOT, "firmware", f), join(UPSTREAM, "tools/patch", f));
run("npm", ["ci", "--no-audit", "--no-fund"], UPSTREAM);
run("npm", ["run", "setup:emu"], UPSTREAM);
console.log("\nFertig. Weiter mit: npm run firmware -- SYSTEM.VSB");
