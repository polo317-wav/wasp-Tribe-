/* ---------- the front panel: power, volume, dial, menus. Runs inside app.js (tools/build-emulator.mjs puts it there) */
const SCALES = [["Chromatic", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]], ["Ionian", [0, 2, 4, 5, 7, 9, 11]], ["Dorian", [0, 2, 3, 5, 7, 9, 10]], ["Phrygian", [0, 1, 3, 5, 7, 8, 10]], ["Lydian", [0, 2, 4, 6, 7, 9, 11]], ["Mixolydian", [0, 2, 4, 5, 7, 9, 10]],
  ["Aeolian", [0, 2, 3, 5, 7, 8, 10]], ["Locrian", [0, 1, 3, 5, 6, 8, 10]], ["Harm Minor", [0, 2, 3, 5, 7, 8, 11]], ["Melo Minor", [0, 2, 3, 5, 7, 9, 11]], ["Major Blues", [0, 2, 3, 4, 7, 9]], ["Minor Blues", [0, 3, 5, 6, 7, 10]],
  ["Diminished", [0, 2, 3, 5, 6, 8, 9, 11]], ["Com. Dim", [0, 1, 3, 4, 6, 7, 9, 10]], ["Major Penta", [0, 2, 4, 7, 9]], ["Minor Penta", [0, 3, 5, 7, 10]], ["Raga", [0, 1, 4, 5, 7, 8, 11]], ["Arabic", [0, 2, 4, 5, 6, 8, 10]], ["Spanish", [0, 1, 3, 4, 5, 7, 8, 10]],
  ["Gypsy", [0, 2, 3, 6, 7, 8, 11]], ["Hawaiian", [0, 2, 3, 7, 9]], ["Pelog", [0, 1, 3, 7, 8]], ["Japanese", [0, 1, 5, 7, 8]], ["Whole Tone", [0, 2, 4, 6, 8, 10]], ["Octave", [0]]];
const CHORDS = [["Triad", [0, 2, 4]], ["Seventh", [0, 2, 4, 6]], ["Sus 4", [0, 3, 4]], ["Power", [0, 4, 7]], ["Ninth", [0, 2, 4, 8]], ["Octaves", [0, 7, 14]]];
const OPEN = ["OFF", "ON"], ARPS = ["NOTE", "OCTAVE", "UP DOWN", "FIFTHS", "RANDOM"], three = n => String(n).padStart(3, "0");
const degree = i => { const s = SCALES[P.scale][1]; return P.key + s[(i % s.length + s.length) % s.length] + 12 * Math.floor(i / s.length); };
const scaleNote = i => clamp(octave + degree(i), 0, 127), stored = n => clamp(n - (P.parts[part].scaleMode ? P.key : 0), 0, 127);
const chordNotes = i => CHORDS[P.chord][1].map(d => clamp(octave + degree(i + d), 0, 127)), chordName = i => { const [a, b, c] = chordNotes(i).map(n => n - chordNotes(i)[0]); return NOTE[chordNotes(i)[0] % 12] + (P.chord ? ` ${CHORDS[P.chord][0]}` : b === 3 ? (c === 6 ? " dim" : " m") : b === 4 && c === 8 ? " aug" : ""); };
const useShift = () => { const on = shift; if (on) { shift = false; } return on; };

/* patterns: a bank of 250 in the browser, a copy in work for each one changed */
const pack = p => JSON.stringify({ ...p, parts: p.parts.map(a => ({ ...a, steps: a.steps.map((s, i) => (s.on || s.note !== 48 || s.more ? [i, s] : null)).filter(Boolean) })) });
const unpack = t => { const p = JSON.parse(t); p.parts.forEach(a => { const f = Array.from({ length: 64 }, newStep); for (const [i, s] of a.steps) f[i] = s; a.steps = f; }); return p; };
let bank = {}; try { bank = JSON.parse(store("wasptribe.bank") ?? "{}") ?? {}; } catch { /* a damaged bank is an empty one */ }
try { const q = JSON.parse(store("wasptribe.sets") ?? "null"); if (Array.isArray(q) && q.length === 64) q.forEach((n, i) => { sets[i] = n; }); } catch { /* the first 64 stay */ }
const starter = () => { const n = newPattern(); n.parts.forEach((q, i) => { q.osc = i < 9 ? 501 + i : [1, 19, 23, 31, 143, 176, 209][i - 9]; q.ampEg = i < 9 ? 0 : 1; }); return n; };
const nameOf = n => edited.get(n)?.name ?? (bank[n] ? (bank[n].match(/"name":"([^"]*)"/)?.[1] ?? "") : n === 0 ? "Wespennest" : "Init");
function pattern(n) {
  if (edited.has(n)) return edited.get(n);
  const keepP = P, keepPart = part; let q; quiet = true;
  if (bank[n]) { loadPattern(JSON.stringify(unpack(bank[n]))); q = P; } else if (n === 0) { demo(); q = P; } else q = starter();
  P = keepP; part = keepPart; quiet = false; return q;
}
let coming = null;
function arrived() { if (!coming) return; pat = next; P = coming; coming = null; next = -1; if (bar >= P.bars) bar = 0; draw(); persist(); }
function goPattern(n) {
  browse = -1; if (n === pat) { next = -1; coming = null; return; }
  coming = pattern(n); next = n;
  if (playing) tell({ queue: coming }); else { arrived(); tell({ load: P }); }
}
let times = 1;
function passed(at) {                                       // once a step, from the sound engine
  if (at === 0 && playing && P.chainTo >= 0 && next < 0) { if (times >= P.chainRepeat) { times = 1; goPattern(P.chainTo); } else times++; }
  if (erase && P.parts[part].steps[at].on) { setStep(at, { ...P.parts[part].steps[at], on: 0 }); }
}
function motion(k, v) { const a = P.parts[part]; a.mot ??= {}; a.mot[k] ??= Array(64).fill(null); a.mot[k][step] = v; set("mot", a.mot); if (!a.motion) set("motion", 1); }

/* what the display looks like, and the pads */
const look = { hue: 50, bright: 15, invert: 1, pads: 0 }, PADS = [["RED", "#e2401b"], ["BLUE", "#2f6bff"], ["PINK", "#ff4fb0"], ["YELLOW", "#ffb000"]];
try { Object.assign(look, JSON.parse(store("wasptribe.look") ?? "{}")); } catch { /* yellow */ }
const lcdColors = () => { if (!power) return ["#0b0a06", "#0b0a06"]; const f = 0.3 + look.bright / 15 * 0.7, ink = look.hue === 50 ? `rgb(${255 * f | 0} ${212 * f | 0} 0)` : `hsl(${look.hue} 100% ${50 * f}%)`; return look.invert ? ["#1a1503", ink] : [ink, "#1a1503"]; };
const dress = () => { store("wasptribe.look", JSON.stringify(look)); $("pads").style.setProperty("--r", PADS[look.pads][1]); dirty = true; };

/* the pages: title, what it shows, what the dial does, what ENTER does */
const pg = (title, v, t, e) => ({ title, v, t, e });
const pick = (title, key, names, who) => pg(title, () => names[(who() ?? P)[key]] ?? "", d => put(key, clamp((who() ?? P)[key] + Math.sign(d), 0, names.length - 1), who));
const range = (title, key, lo, hi, who, shown = v => v) => pg(title, () => shown((who() ?? P)[key]), d => put(key, clamp((who() ?? P)[key] + d, lo, hi), who));
const put = (key, v, who) => set(key, v, who() ? part : -1), ofPattern = () => null, ofPart = () => P.parts[part];
const stepNow = () => P.parts[part].steps[cursor], stepPut = o => setStep(cursor, { ...stepNow(), ...o });
const act = (title, e, v = () => "press [Enter]") => pg(title, v, null, e);
const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-+.!#&";
let letter = 0, target = 0, metro = 0, confirmPat = 0, tapMotion = 1, tubeOn = 0, tubeDrive = 5, taking = null, copied = null;
const metroSet = () => set("metro", metro === 2 || (metro === 1 && rec) ? 1 : 0, -1), tubeSet = () => set("tube", tubeOn ? tubeDrive : 0, -1);
const done = t => { show(menu ? page().title : "WASP", t); };
const save = (name, blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
const RING = {
  Pattern: [
    pg("PATTERN NAME", () => { const n = P.name.padEnd(12).slice(0, 12); return `${n.slice(0, letter)}[${n[letter]}]${n.slice(letter + 1)}`.trimEnd(); }, d => { const n = P.name.padEnd(12).slice(0, 12).split(""); n[letter] = LETTERS[(LETTERS.indexOf(n[letter]) + d + LETTERS.length * 9) % LETTERS.length]; set("name", n.join("").trimEnd() || "A", -1); }, () => { letter = (letter + 1) % 12; }),
    range("TEMPO", "tempo", 20, 300, ofPattern), range("SWING", "swing", -48, 48, ofPattern), pg("LENGTH", () => `${P.bars} BAR`, d => { set("bars", clamp(P.bars + Math.sign(d), 1, 4), -1); if (bar >= P.bars) { bar = 0; cursor %= 16; } }),
    pick("BEAT", "beat", BEATS.map(b => b[0]), ofPattern), pick("KEY", "key", NOTE, ofPattern), pick("SCALE", "scale", SCALES.map(s => s[0]), ofPattern), pick("CHORD SET", "chord", CHORDS.map(s => s[0]), ofPattern), range("PATTERN LEVEL", "level", 0, 127, ofPattern),
    pick("GATE ARP", "arp", ARPS, ofPattern), pick("MFX TYPE", "mfx", MFX, ofPattern), pick("ALT 13/14", "alt1314", OPEN, ofPattern), pick("ALT 15/16", "alt1516", OPEN, ofPattern),
    pg("CHAIN TO", () => (P.chainTo < 0 ? "OFF" : `${three(P.chainTo + 1)} ${nameOf(P.chainTo)}`.slice(0, 15)), d => set("chainTo", clamp(P.chainTo + d, -1, 249), -1)), range("CHAIN REPEAT", "chainRepeat", 1, 64, ofPattern),
  ],
  Part: [
    pg("PART", () => `${part + 1} ${oscName(P.parts[part].osc)}`.slice(0, 15), d => { part = (part + Math.sign(d) + 16) % 16; }), pg("LAST STEP", () => P.parts[part].lastStep || 16, d => { const v = clamp((P.parts[part].lastStep || 16) + d, 1, 16); set("lastStep", v % 16); }),
    pick("VOICE ASSIGN", "voice", ["MONO 1", "MONO 2", "POLY 1", "POLY 2"], ofPart), pick("AMP EG", "ampEg", OPEN, ofPart), pick("MFX SEND", "send", OPEN, ofPart), pick("SCALE MODE", "scaleMode", OPEN, ofPart),
    pick("MOTION SEQ", "motion", ["OFF", "SMOOTH", "TRIG HOLD"], ofPart), pick("GROOVE TYPE", "groove", GROOVES.map(g => g.name), ofPart), range("GROOVE DEPTH", "grooveDepth", 0, 127, ofPart), range("OSC PITCH", "pitch", -63, 63, ofPart), range("OSC GLIDE", "glide", 0, 127, ofPart),
  ],
  Step: [
    pg("STEP", () => `${cursor + 1} ${stepNow().on ? "ON" : "OFF"}`, d => { cursor = clamp(cursor + Math.sign(d), 0, count() - 1); bar = cursor >> 4; }, () => stepPut({ on: stepNow().on ? 0 : 1 })), pg("NOTE", () => noteName(stepNow().note), d => stepPut({ note: clamp(stepNow().note + d, 0, 127) })),
    ...[2, 3, 4].map(n => pg(`NOTE ${n}`, () => (stepNow().more?.[n - 2] === undefined ? "OFF" : noteName(stepNow().more[n - 2])), d => { const m = [...(stepNow().more ?? [])]; if (m.length < n - 2) return; if (m[n - 2] === undefined) { if (d > 0) m[n - 2] = stepNow().note + 12; } else { m[n - 2] = clamp(m[n - 2] + d, 0, 127); if (d < 0 && m[n - 2] <= stepNow().note) m.splice(n - 2); } stepPut({ more: m }); })),
    pg("GATE TIME", () => (stepNow().gate > 96 ? "TIE" : `${Math.round(stepNow().gate / 0.96)}%`), d => stepPut({ gate: stepNow().gate > 96 ? (d < 0 ? 96 : 127) : stepNow().gate + d > 96 ? 127 : clamp(stepNow().gate + d, 0, 96) })), pg("VELOCITY", () => stepNow().vel, d => stepPut({ vel: clamp(stepNow().vel + d, 1, 127) })),
  ],
  Sample: [
    act("RECORD SAMPLE", () => micro(), () => (taking ? "REC  [Enter]=STOP" : "press [Enter]")), range("START POINT", "sStart", 0, 126, ofPart, v => `${Math.round(v / 1.27)}%`), range("END POINT", "sEnd", 1, 127, ofPart, v => `${Math.round(v / 1.27)}%`), pick("LOOP", "sLoop", OPEN, ofPart), pick("PLAY LEVEL", "sGain", ["NORMAL", "+12dB"], ofPart),
    pg("TIME SLICE", () => OPEN[P.parts[part].sSlice], d => { const on = d > 0 ? 1 : 0; if (on && !P.parts[part].sSlice) { remember(); for (let i = 0; i < 16; i++) setStep(i, { ...newStep(), on: 1, gate: 96 }); } set("sSlice", on); }),
    act("DELETE SAMPLE", () => { const n = P.parts[part].osc; if (n < 517 || !samples.has(n)) return done("only own ones"); samples.delete(n); tell({ sample: [n] }); set("osc", 501); oscList(); done("deleted"); }),
  ],
  Global: [
    pg("METRONOME", () => ["OFF", "REC", "REC/PLAY"][metro], d => { metro = clamp(metro + Math.sign(d), 0, 2); metroSet(); }), pg("CHAIN MODE", () => (P.chainTo < 0 ? "OFF" : "ON"), d => { if (d < 0) set("chainTo", -1, -1); else if (P.chainTo < 0) set("chainTo", (pat + 1) % 250, -1); }),
    act("MIDI IN", () => midi(), () => midiText), pg("VOLUME", () => volume, d => { volume = clamp(volume + d, 0, 100); loudness(); }),
  ],
  Data: [
    act("INIT PATTERN", () => { remember(); P = starter(); tell({ load: P }); keep(); done("OK"); }), act("INIT PART", () => { remember(); const o = P.parts[part].osc; P.parts[part] = { ...newPart(), osc: o, ampEg: o > 500 ? 0 : 1 }; tell({ load: P }); keep(); done("OK"); }),
    act("CLEAR SEQUENCE", () => { remember(); P.parts[part].steps = Array.from({ length: 64 }, newStep); tell({ load: P }); keep(); done("OK"); }), act("CLEAR MOTION", () => { set("mot", null); set("motion", 0); done("OK"); }),
    act("COPY PART", () => { copied = JSON.stringify(P.parts[part]); done(`Part ${part + 1}`); }), act("PASTE PART", () => { if (!copied) return done("nothing copied"); remember(); P.parts[part] = JSON.parse(copied); tell({ load: P }); keep(); done("OK"); }),
    act("EXPORT PATTERN", () => { save(`wasptribe-${three(pat + 1)}.json`, new Blob([pack(P)], { type: "application/json" })); done("exported"); }), act("IMPORT PATTERN", () => { const f = document.createElement("input"); f.type = "file"; f.accept = ".json"; f.onchange = async () => { try { remember(); const ok = loadPattern(JSON.stringify(unpack(await f.files[0].text()))); if (!ok) throw 0; tell({ load: P }); keep(); done("imported"); } catch { undo.pop(); done("file error"); } draw(); }; f.click(); }),
    act("EXPORT AUDIO", () => { done("Writing..."); setTimeout(() => { save(`${P.name.replace(/\W+/g, "-")}.wav`, bounce()); done("exported"); }, 60); }),
    act("FACTORY RESET", () => { if (!menu.sure) { menu.sure = true; return done("Enter = reset"); } bank = {}; edited.clear(); store("wasptribe.bank", "{}"); sets.forEach((_, i) => { sets[i] = i; }); pat = 0; P = null; P = pattern(0); part = 8; tell({ load: P }); done("OK"); }),
  ],
  WASP: [act("FEATURES", () => into("Feature")), act("PLUGINS", () => done("no card here")), act("CUSTOMIZATION", () => into("Custom")), act("WASP 303", () => { menu.app = "303"; }), act(`WASPTRIBE ${VERSION}`, null, () => "HACKTRIBE"), act("WESPE", () => { menu.app = "wespe"; })],
};
const SUB = {
  Feature: [pg("PATTERN CONFIRM", () => OPEN[confirmPat], d => { confirmPat = d > 0 ? 1 : 0; }), pg("TAP MOTION", () => OPEN[tapMotion], d => { tapMotion = d > 0 ? 1 : 0; }), pg("TUBE", () => OPEN[tubeOn], d => { tubeOn = d > 0 ? 1 : 0; tubeSet(); }), pg("TUBE DRIVE", () => tubeDrive, d => { tubeDrive = clamp(tubeDrive + Math.sign(d), 1, 7); tubeSet(); })],
  Custom: [pg("BACKLIGHT HUE", () => (look.hue === 50 ? "STOCK" : look.hue), d => { look.hue = (look.hue + d * 5 + 720) % 360; dress(); }), pg("INTENSITY", () => look.bright, d => { look.bright = clamp(look.bright + Math.sign(d), 0, 15); dress(); }), pg("DISPLAY INVERT", () => OPEN[look.invert], d => { look.invert = d > 0 ? 1 : 0; dress(); }), pg("PAD COLOR", () => PADS[look.pads][0], d => { look.pads = clamp(look.pads + Math.sign(d), 0, PADS.length - 1); dress(); })],
  Write: [pg("WRITE PATTERN", () => `${three(target + 1)} ${nameOf(target)}`.slice(0, 15), d => { target = clamp(target + d, 0, 249); }, () => { bank[target] = pack(P); store("wasptribe.bank", JSON.stringify(bank)); if (!store("wasptribe.bank")?.includes(`"${target}"`)) { done("not saved"); return; } if (target !== pat) { edited.delete(pat); pat = target; } edited.delete(pat); clearTimeout(saver); persist(); menu = null; show("WRITE", `${three(pat + 1)} saved`); })],
};
const TABS = Object.keys(RING), pages = () => RING[menu.list] ?? SUB[menu.list], page = () => pages()[menu.i];
const into = list => { menu = { list, i: 0, back: menu }; };
let lastMenu = { list: "Pattern", i: 0 };
function step2(d) {                                        // EDIT < >: through the pages, and on into the next menu
  if (!menu) { menu = d > 0 ? { list: "Pattern", i: 0 } : { list: "WASP", i: 0 }; return; }
  menu.sure = false;
  const at = TABS.indexOf(menu.list), n = pages().length;
  if (at < 0) { menu.i = (menu.i + d + n) % n; return; }
  if (useShift()) { menu = { list: TABS[(at + d + TABS.length) % TABS.length], i: 0 }; return; }
  menu.i += d; if (menu.i < 0 || menu.i >= n) { const list = TABS[(at + d + TABS.length) % TABS.length]; menu = { list, i: d > 0 ? 0 : RING[list].length - 1 }; }
}
const ROWS = ["303 MODE", "PART", "GLIDE", "ACCENT", "SOUND", "NEW LINE"];
const set303 = () => { set("acid", wasp303.on, wasp303.part); set("accent", wasp303.accent, wasp303.part); };
function dial(d) {
  if (!power || !d) return; info = null;
  if (shift) d *= 10;
  if (menu?.app === "303") {
    const w = wasp303, a = P.parts[w.part], s = Math.sign(d);
    if (w.row === 0) { w.on = d > 0 ? 1 : 0; set303(); }
    if (w.row === 1) { const on = w.on; w.on = 0; set303(); w.part = (w.part + s + 16) % 16; w.on = on; part = w.part; set303(); }
    if (w.row === 2) set("glide", clamp(a.glide + d, 0, 127), w.part);
    if (w.row === 3) { w.accent = clamp(w.accent + s, 0, 4); set303(); }
    if (w.row === 4) { const o = { osc: d > 0 ? 2 : 1, oscEdit: 0, filter: 6, cutoff: 38, reso: 98, egInt: 34, attack: 0, decay: 44, ampEg: 1, level: 100 }; for (const k in o) set(k, o[k], w.part); if (!a.glide) set("glide", 46, w.part); }
    if (w.row === 5) { remember(); const was = a.acid; set("acid", 1, w.part); acid(w.part); set("acid", w.on || was || 0, w.part); }
  } else if (menu?.app === "steps") wasp303.kind = 1 - wasp303.kind;
  else if (menu?.app) return;
  else if (menu) page().t?.(d);
  else { const n = clamp((browse >= 0 ? browse : next >= 0 ? next : pat) + d, 0, 249); if (playing && confirmPat) browse = n; else goPattern(n); }
  draw();
}
function enter() {
  if (menu?.app) return;
  if (menu) { page().e?.(); if (menu && !menu.app) lastMenu = TABS.includes(menu.list) ? { ...menu } : lastMenu; }
  else if (browse >= 0) goPattern(browse); else menu = { ...lastMenu };
}
function leave() { if (menu?.app) { menu.app = null; return; } if (menu) { if (TABS.includes(menu.list)) lastMenu = { list: menu.list, i: menu.i }; menu = menu.back ?? null; } browse = -1; info = null; }
function menuTap() {
  if (menu?.app === "303") { menu.app = "steps"; part = wasp303.part; return true; }
  if (menu?.app === "steps") { menu.app = "303"; return true; }
  const a = P.parts[part]; if (tapMotion && a.mot) { set("motion", a.motion ? 0 : 1); show("MOTION SEQ", OPEN[a.motion ? 1 : 0]); return true; }
  return false;
}
function specialPad(i) {
  if (menu?.app === "steps") {
    const n = bar * 16 + i, w = wasp303, s = P.parts[w.part].steps[n]; if (!s.on) return true;
    setStep(n, w.kind ? { ...s, vel: s.vel > 96 ? 90 : 127 } : { ...s, gate: s.gate > 96 ? 72 : 127 }, w.part); if (!w.kind && !P.parts[w.part].glide) set("glide", 46, w.part); return true;
  }
  if (erase) { remember(); P.parts[i].steps.forEach((s, n) => { if (s.on) setStep(n, { ...s, on: 0 }, i); }); show("PART ERASE", `Part ${i + 1}`); return true; }
  return false;
}

/* menus on the display */
const animated = () => power && (menu?.app === "wespe" || !!taking);
const big = (t, x, y) => { for (const ch of String(t)) { const g = FONT[ch.charCodeAt(0) - 32] ?? FONT[31]; for (let c = 0; c < 5; c++) for (let r = 0; r < 7; r++) if (g[c] >> r & 1) box(x + c * 2, y + r * 2, 2, 2); x += 12; } };
function view(now) {
  if (!menu) return false;
  if (menu.app === "wespe") {
    const f = playing ? [2, 3, 4, 5][(Math.max(0, step) >> 1) % 4] : (now / 300 | 0) % 2, W = WESPE.width, y = playing ? 3 : 8, h = playing ? 57 : 27;
    WESPE.frames[f].forEach((b, i) => { for (let r = 0; r < 8; r++) if (b >> r & 1) dots[((i / W | 0) * 8 + r) * 128 + i % W] = 1; });
    box(56, y, 72, h); box(57, y + 1, 70, h - 2, 0); box(53, 20, 3, 1); box(54, 19, 2, 3);
    (playing ? ["Altaa, dit", "schiebt ja", "richtsch", "meen", "Freund!!!!"] : ["Hauste rinn", "meen Akhi"]).forEach((t, i) => text(t, 60, (playing ? 7 : 12) + i * (playing ? 10 : 11)));
    return true;
  }
  const w = wasp303;
  if (menu.app) {
    const a = P.parts[w.part]; text("WASP 303", 0, 0); text(`PART ${w.part + 1}`, 84, 0);
    if (menu.app === "303") { const v = [OPEN[w.on], w.part + 1, a.glide, w.accent, a.osc === 1 ? "SAW" : a.osc === 2 ? "PULSE" : "-", "TURN"]; text(">", 0, 11 + w.row * 9); ROWS.forEach((t, i) => { text(t, 8, 11 + i * 9); text(v[i], 74, 11 + i * 9); }); return true; }
    text(w.kind ? "PADS: ACCENT" : "PADS: SLIDE", 0, 11); text(`BAR ${bar + 1}`, 90, 11); text("S", 0, 35); text("A", 0, 47); text("TAP: BACK", 0, 57);
    for (let i = 0; i < 16; i++) { const s = a.steps[bar * 16 + i], x = 9 + i * 7 + (i >> 2) * 2; if (s.on) box(x, 23, 5, 8); else box(x, 30, 5, 1); if (s.on && s.gate > 96) box(x, 36, 7, 4); if (s.on && s.vel > 96) box(x, 47, 5, 7); }
    return true;
  }
  const v = String(page().v());
  box(0, 0, 88, 11); text(menu.list, 3, 2, 0); { const t = `${menu.i + 1}/${pages().length}`; text(t, 86 - t.length * 6, 2, 0); } text(P.tempo, 125 - String(P.tempo).length * 6, 2);
  box(0, 14, 128, 38); box(1, 15, 126, 36, 0); text(page().title, 8, 19); if (v.length <= 9) big(v, 8, 32); else text(v.slice(0, 19), 8, 35);
  text(`Part:${String(part + 1).padStart(2, "0")} ${oscName(P.parts[part].osc)}`.slice(0, 21), 1, 55);
  return true;
}

/* touchpad modes: the master effect, GATE ARP, TOUCH SCALE */
let tmode = "FX", lastTouch = -1, finger = [0.5, 0.5];
const touchPlay = () => {
  if (tmode === "ARP") { set("arpPart", part, -1); set("arpNote", P.parts[part].osc > 500 ? 48 : P.parts[part].steps[cursor].note, -1); set("arpOn", touching || holdFx ? 1 : 0, -1); return true; }
  if (tmode === "SCALE") { if (!touching) { tell({ off: part }); lastTouch = -1; } return true; }
  return false;
};
function touchMove(x, y) {
  if (tmode === "FX") return false;
  finger = [x, y];
  if (tmode === "ARP") { set("arpX", x, -1); set("arpY", y, -1); show("GATE ARP", `${["1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32"][Math.min(5, x * 6 | 0)]} ${ARPS[P.arp]}`); return true; }
  const i = Math.round(x * 15), n = clamp(48 + degree(i), 0, 127);
  if (n !== lastTouch) { lastTouch = n; audio()?.then(() => tell({ trig: [part, n, 40 + Math.round(y * 87), 6] })); if (rec && playing && step >= 0) setStep(step, { on: 1, note: stored(n), vel: 40 + Math.round(y * 87), gate: 60 }); show("TOUCH SCALE", noteName(n)); }
  return true;
}
for (const [id, m] of [["tfx", "FX"], ["tarp", "ARP"], ["tscale", "SCALE"]]) click(id, () => { set("arpOn", 0, -1); set("mfxOn", 0, -1); holdFx = false; pressed("hold", false); tmode = m; show(m === "FX" ? "MASTER FX" : m === "ARP" ? "GATE ARP" : "TOUCH SCALE", m === "FX" ? MFX[P.mfx] : m === "ARP" ? ARPS[P.arp] : SCALES[P.scale][0]); });

/* the keys */
let erase = false;
const press = (id, f) => { $(id).onclick = () => { if (!power) return; info = null; f(); draw(); }; };
press("menu", enter); press("exit", leave); press("shift", () => { shift = !shift; });
press("write", () => { if (menu?.list === "Write") page().e(); else { target = pat; menu = { list: "Write", i: 0 }; } });
for (const [id, d] of [["editl", -1], ["editr", 1]]) press(id, () => {
  if (menu?.app === "303") wasp303.row = (wasp303.row + d + 6) % 6; else if (menu?.app === "steps") bar = (bar + d + P.bars) % P.bars; else if (menu?.app) { menu.app = null; step2(d); } else step2(d);
});
for (const [id, d] of [["partl", -1], ["partr", 1]]) press(id, () => { part = (part + d + 16) % 16; show("PART", `${part + 1} ${oscName(P.parts[part].osc)}`); });
press("erase", () => {
  if (useShift()) { remember(); const a = P.parts[part]; for (let i = 0; i < count(); i++) setStep(i, { ...newStep(), on: Math.random() < 0.4 ? 1 : 0, note: a.osc > 500 ? 48 : 48 + SCALES[P.scale][1][Math.random() * SCALES[P.scale][1].length | 0], vel: 70 + Math.random() * 57 | 0 }); show("DICE", `Part ${part + 1}`); return; }
  erase = !erase; if (erase) show("PART ERASE", playing ? "running" : "press a pad");
});
press("ampeg", () => { set("ampEg", P.parts[part].ampEg ? 0 : 1); show("AMP EG", OPEN[P.parts[part].ampEg]); });
press("ifxon", () => { const a = P.parts[part]; if (!a.ifx) set("ifx", 14); set("ifxOn", a.ifxOn ? 0 : 1); show("IFX", a.ifxOn ? FX[a.ifx - 1].name : "OFF"); });
press("sendon", () => { set("send", P.parts[part].send ? 0 : 1); show("MFX SEND", OPEN[P.parts[part].send]); });
press("less1", () => dial(-1)); press("more1", () => dial(1));
{ const e = $("dial"); let from = null, rest = 0, angle = 0;
  const go = v => { rest += v; const n = Math.trunc(rest); if (n) { rest -= n; angle += n * 15; e.style.setProperty("--a", `${angle}deg`); dial(n); } };
  const where = ev => { const b = e.getBoundingClientRect(); return Math.atan2(ev.clientY - b.top - b.height / 2, ev.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  e.onpointerdown = ev => { e.setPointerCapture(ev.pointerId); from = where(ev); rest = 0; };
  e.onpointermove = ev => { if (from === null) return; const a = where(ev); let d = a - from; if (d > 180) d -= 360; if (d < -180) d += 360; from = a; go(d / 15); };
  e.onpointerup = e.onpointercancel = () => { from = null; };
  e.addEventListener("wheel", ev => { ev.preventDefault(); go(-Math.sign(ev.deltaY)); }, { passive: false });
  e.onkeydown = ev => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key]; if (d) { ev.preventDefault(); go(d); } if (ev.key === "Enter") { enter(); draw(); } };
}
$("vol").oninput = ev => { volume = +ev.target.value; loudness(); if (power) show("VOLUME", volume); draw(); };
$("power").onclick = () => {
  if (power) { stop(); power = false; menu = null; info = null; browse = -1; shift = erase = false; loudness(); setTimeout(() => { if (!power) ctx?.suspend(); }, 150); }
  else { power = true; splash = performance.now() + 2600; audio(); loudness(); }
  $("machine").classList.toggle("off", !power); draw();
};

/* sampling, MIDI, audio export */
async function micro() {
  if (taking) { taking(); return; }
  try {
    await audio(); const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = ctx.createMediaStreamSource(s), node = ctx.createScriptProcessor(4096, 1, 1), parts = []; let n = 0;
    taking = () => { if (!taking) return; taking = null; src.disconnect(); node.disconnect(); s.getTracks().forEach(t => t.stop()); const d = new Float32Array(n); let at = 0; for (const q of parts) { d.set(q, at); at += q.length; } let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m > 0) for (let i = 0; i < n; i++) d[i] *= 0.9 / m;
      const slot = nextSlot(new Set(samples.keys()), 517); addSamples([{ slot, name: `REC ${slot}`, rate: ctx.sampleRate, channels: [d] }]); done(`slot ${slot}`); draw(); };
    node.onaudioprocess = e => { if (!taking) return; const q = e.inputBuffer.getChannelData(0).slice(); parts.push(q); n += q.length; if (n > ctx.sampleRate * 10) taking(); };
    src.connect(node); node.connect(out);
  } catch { taking = null; done("no microphone"); }
  draw();
}
let midiText = "press [Enter]";
async function midi() {
  try { const m = await navigator.requestMIDIAccess(); let n = 0; for (const p of m.inputs.values()) { n++; p.onmidimessage = e => { const [s, a, v] = e.data, c = s & 15; if ((s & 0xf0) === 0x90 && v) { audio(); tell({ trig: [c, a, v, 8] }); if (rec && playing && step >= 0) setStep(step, { on: 1, note: a, vel: v, gate: 60 }, c); } else if ((s & 0xe0) === 0x80) tell({ off: c }); else if ((s & 0xf0) === 0xb0) { const k = { 74: "cutoff", 71: "reso", 7: "level" }[a]; if (k) { set(k, v, c); draw(); } } }; } midiText = n ? `${n} DEVICE${n > 1 ? "S" : ""}` : "NO DEVICE"; }
  catch { midiText = "NOT IN BROWSER"; }
  draw();
}
function bounce() {
  const sr = 44100, e = new Engine(sr, FX); for (const s of samples.values()) e.sample(s.slot, s.rate, s.data); e.load({ ...P, metro: 0, arpOn: 0 }); e.play();
  let len = 0; for (let i = 0; i < count(); i++) len += e.stepLength(i); const end = Math.ceil(len), n = end + sr, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 128) { if (i >= end && e.playing) e.stop(); e.process(L.subarray(i, i + 128), R.subarray(i, i + 128)); }
  const b = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); b.setUint32(4, 36 + n * 4, true); w(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, sr, true); b.setUint32(28, sr * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); w(36, "data"); b.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { b.setInt16(44 + i * 4, L[i] * 32767, true); b.setInt16(46 + i * 4, R[i] * 32767, true); }
  return new Blob([b], { type: "audio/wav" });
}
function drawPanel() {
  const a = P.parts[part];
  pressed("shift", shift); pressed("erase", erase); pressed("ampeg", a.ampEg); pressed("ifxon", a.ifxOn); pressed("sendon", a.send); pressed("menu", !!menu); pressed("power", power);
  pressed("tfx", tmode === "FX"); pressed("tarp", tmode === "ARP"); pressed("tscale", tmode === "SCALE"); if (+$("vol").value !== volume) $("vol").value = volume;
  if (tmode !== "FX") { const d = $("touch").firstChild; d.style.left = finger[0] * 100 + "%"; d.style.top = (1 - finger[1]) * 100 + "%"; }
  if (!!P.metro !== (metro === 2 || (metro === 1 && !!rec))) metroSet();
}
dress(); { const n = +(store("wasptribe.now") ?? 0); if (n >= 0 && n < 250) pat = n; }
