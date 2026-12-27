// SPDX-License-Identifier: GPL-2.0-only
/**
 * Runs the firmware (machine.wasm) in a worker and talks to the page by messages only.
 *   in   { program: { name, last, parts: [{ part, osc, keys, knobs, steps }] } } sets up a pattern through the panel |
 *        { boot: { wasm, vsb, files, flash, program (when the pattern is still the empty one) }, sound: MessagePort } | { panel: [5 bytes] } | { hold: [low, high] } | { power: held } | { save: true } | { stop: true } | { go: [level, page] of the menu WASP }
 *   out  { screen, leds, light, ms, booted } | { slow: the share of the time this device is too slow by, 0 when it keeps up again } | { failed } | { off } | { flash } ; to the sound port { events, now, parts, pattern } and { sample }
 */
import { Card } from "./card.mjs";
const RAM = 0xc0000000, SCREENS = 0x3404c0, PATTERN = 0x33e6a4, PART = 0x6b2428, SLOTS = 0x362ee8, META = 0x36ad88;
// assertion, flash read, DSP upload, full UART queue: where they lie in every 2.02 build of the Sampler, and the words that must be there
const PLACES = [0xc00298bc, 0xc001e4ac, 0xc0011ab8, 0xc0024cb4];
let m, mem, view, card, sound, timer, t0 = 0, booted = false, seen = 0, saved = 0, quiet = 0, uploads = 0, slots = "", last = "", lastPart = [], lastScreen = [], lastLeds = [], behind = 0, since = 0, lag = false, tick = 0, script = null, wake = 0, lastSteps = 0, lastPartNo = -1, first = null, live = false;
const u32 = o => view.getUint32(m.at_ram() + o, true);
const fresh = () => { if (mem.buffer !== m.memory.buffer || !view || view.buffer !== m.memory.buffer) { mem = new Uint8Array(m.memory.buffer); view = new DataView(m.memory.buffer); } };
export const isSampler = b => b.length === 0x200100 && String.fromCharCode(...b.subarray(0, 16)) === "KORG SYSTEM FILE" && WORDS.every((w, i) => new DataView(b.buffer, b.byteOffset).getUint32(PLACES[i] - RAM + 0x100, true) === w);
const WORDS = [0xe92d40f0, 0xe92d4800, 0xe92d4800, 0xe2477001];
/** The page asks this as well, before it replaces the firmware it keeps. */
export function checkSampler(b) { if (!isSampler(b)) throw new Error("Das ist keine SYSTEM.VSB 2.02 der roten Electribe 2 Sampler (Korg, Hacktribe, BLECHTRIBE oder Wasptribe)."); }

const text = (at, n) => String.fromCharCode(...mem.subarray(at, at + n));
async function boot({ wasm, vsb, files, flash, program }) {
  checkSampler(vsb);
  card = Card.with(files); first = program;
  const host = { card_read: (lba, to) => { const s = card.read(lba); if (s) mem.set(s, to); else mem.fill(0, to, to + 512); }, card_write: (lba, from) => card.write(lba, mem.slice(from, from + 512)) };
  m = (await WebAssembly.instantiate(wasm, { host })).instance.exports; mem = new Uint8Array(m.memory.buffer); view = new DataView(m.memory.buffer);
  const f = m.at_flash(); if (flash) mem.set(flash, f); else { mem.fill(0xff, f, f + 0x1000000); mem.set(new TextEncoder().encode("KORGele2sUSR\0\0\0\0"), f + 0x220000); factory(f + 0x800000); }
  mem.set(vsb.subarray(0x100), m.at_ram()); m.start(0x200000, ...PLACES, card.sectors);
  if (globalThis.DEBUG) globalThis.MM = m;
  booted = false; seen = saved = uploads = 0; slots = last = ""; lastPart = lastScreen = lastLeds = []; quiet = 0; script = null;
}
/** The tables of the factory bank with made-up names, as in BLECHTRIBE's factorybank.py: the firmware wants an entry for each factory slot. */
function factory(base) {
  const N = 411, put = (o, s) => [...s].forEach((c, i) => { mem[base + o + i] = c.charCodeAt(0); }), w = (o, ...v) => v.forEach((x, i) => view.setUint32(base + o + 4 * i, x, true)), h = (o, x) => view.setUint16(base + o, x, true);
  put(0, "KORGelec2PCM\x01\x01"); w(16, 0x40, 0x80, 0xc0, 0x1a90, 0x5b10, 0x74e0, 0x2790, 0xffffffff, N * 0x402);
  put(0x40, "DRMP"); w(0x44, 0x34, 1); put(0x60, "FacDrum\0\0\0\0\0"); w(0x6c, 30); put(0x80, "DRUM"); w(0x88, 16);
  put(0xc0, "MSPR"); w(0xc4, 0x20 + N * 16, N); put(0x1a90, "MSRL"); w(0x1a94, 0x20 + N * 8, N); put(0x2790, "MSVS"); w(0x2794, 0x20 + N * 32, N, 0, 1); view.setUint32(base + 0x279c, 0xffffffff, true); put(0x5b10, "SMPR"); w(0x5b14, 0x20 + N * 16, N); put(0x74e0, "SMPL");
  for (let i = 0; i < N; i++) {
    let o = 0xe0 + i * 16; put(o, `Fac${String(i + 1).padStart(3, "0")}  `); w(o + 8, i, 0);
    o = 0x1ab0 + i * 8; mem[base + o] = 0x7f; mem[base + o + 1] = 0; h(o + 2, i); h(o + 4, 0x4100);
    o = 0x27b0 + i * 32; put(o, "M       \x7f"); h(o + 16, i); h(o + 24, 0x8000);
    o = 0x5b30 + i * 16; w(o, i * 0x402, 0x400, 0x400); h(o + 12, 0x4e); h(o + 14, 1);
  }
}

/** Sets up a pattern as a person would, by keys, dials and knobs; only the steps are written straight into the pattern in work. */
function* setUp({ name, parts, last }) {
  const o = () => m.at_ram() + u32(PATTERN) - RAM + 4, key = function* (n) { m.panel(0, n, 1, 0, 0); yield 25; m.panel(0, n, 0, 0, 0); yield 25; }, pad = function* (n) { m.panel(4, n, 0, 40, 1); yield 40; m.panel(4, n, 0, 0, 0); yield 60; };
  if (m.at_leds() && mem[m.at_leds() + 9]) yield* key(1);
  yield* key(0x13); if (name) { mem.fill(0, o() + 16, o() + 32); mem.set(new TextEncoder().encode(name).subarray(0, 15), o() + 16); }
  for (const p of parts) {
    yield* pad(p.part); const head = () => o() + 0x800 + p.part * 0x330, osc = () => view.getUint16(head() + 8, true) + 1;
    for (let i = 0; i < 60 && osc() !== p.osc; i++) { const d = p.osc - osc(), n = Math.max(-60, Math.min(60, p.osc > 500 && osc() < 501 ? 60 : d)); m.panel(1, 1, 0, n & 255, 0); yield 30; }
    for (const [at, value, code] of p.press ?? []) for (let i = 0; i < 8 && mem[head() + at] !== value; i++) yield* key(code);
    for (const [index, value] of p.knobs ?? []) { m.panel(2, index, 0, value, 0); yield 15; }
    if (p.cutoff !== undefined) for (let i = 0; i < 12 && mem[head() + 13] !== p.cutoff; i++) { m.panel(1, 2, 0, Math.max(-60, Math.min(60, p.cutoff - mem[head() + 13])) & 255, 0); yield 25; }
    for (const [i, note, vel, gate] of p.steps) mem.set([1, gate, vel, 1, note + 1, 0, 0, 0], head() + 48 + i * 12);
  }
  yield* pad(last); yield* key(0x15); yield 2500;      // until the display has closed the last dial's window
}

/** Opens one of Wasptribe's own pages as the keys would: back to the main screen, then MENU with the menu WASP as the last one. */
function* goTo([level, page]) {
  const key = function* (n) { m.panel(0, n, 1, 0, 0); yield 50; m.panel(0, n, 0, 0, 0); yield 70; }, mgr = () => u32(SCREENS) - RAM, state = m.at_ram() + 0x1d6e00;
  for (let i = 0; i < 8 && (i < 2 || u32(mgr() + 0x2c) !== 1); i++) yield* key(13);   // twice at least: an open page of ours lies over the main screen's number
  if (u32(mgr() + 0x2c) !== 1) return;
  view.setUint32(m.at_ram() + mgr() + 0x60, 45, true); view.setUint32(state + 0xe0, level, true); view.setUint32(state + 0xe4, 0, true); view.setUint32(state + 4, 0, true);
  yield* key(9); if (level !== 1) return;
  for (let i = 0; i < 20 && u32(0x1d6e04) !== page; i++) { m.panel(1, 0, 0, u32(0x1d6e04) < page ? 1 : 255, 0); yield 120; }   // the main dial runs through the list
  yield* key(9);
}

/** What the sound engine needs besides the events: the parts' heads, the pattern's, and every sample that changed. */
/** Two byte arrays hold the same. */
function same(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
function hear() {
  const n = m.event_count(), at = m.at_events() / 8, all = new Float64Array(m.memory.buffer, 0), k = Math.min(n - seen, 4096), out = new Float64Array(k * 6);
  for (let i = 0; i < k; i++) out.set(all.subarray(at + (n - k + i) % 4096 * 6, at + (n - k + i) % 4096 * 6 + 6), i * 6);
  seen = n;
  const msg = { events: out, now: m.ms_now() }, p = u32(PATTERN);
  if (booted && p > RAM && p < RAM + 0x3ff0000) {
    const o = m.at_ram() + p - RAM + 4, heads = new Uint8Array(16 * 48 + 48);
    for (let i = 0; i < 16; i++) heads.set(mem.subarray(o + 0x800 + i * 0x330, o + 0x830 + i * 0x330), i * 48);
    heads.set(mem.subarray(o + 32, o + 80), 768);
    if (!same(heads, lastPart)) { lastPart = heads; msg.heads = heads; }
    let steps = lastSteps; if (tick % 8 === 0) { steps = 0; for (let i = 0; i < 16; i++) for (let k = 0; k < 64; k++) { const q = o + 0x830 + i * 0x330 + k * 12; for (let j = 0; j < 5; j++) steps = Math.imul(steps, 31) + mem[q + j] | 0; } }
    const part = u32(PART) & 15;
    if (msg.heads || steps !== lastSteps || part !== lastPartNo) { lastSteps = steps; lastPartNo = part; postMessage({ heads: heads.slice(), steps, part }); }
  }
  sound?.postMessage(msg, [out.buffer]);
}
function samples() {
  const r = m.at_ram(), key = `${m.sample_writes()}`; let sum = 0; for (let o = r + SLOTS + 500 * 16; o < r + SLOTS + 999 * 16; o += 4) sum = (sum * 31 + view.getUint32(o, true)) >>> 0;
  if (`${key} ${sum}` === slots) return; slots = `${key} ${sum}`;
  for (let i = 0; i < 999; i++) {
    const o = r + SLOTS + i * 16, q = r + META + i * 0x45c, start = view.getUint32(o, true), loop = view.getUint32(o + 4, true), end = view.getUint32(o + 8, true), from = view.getUint32(q, true), length = view.getUint32(q + 4, true), rate = view.getUint32(q + 16, true);
    if (!length || !rate || start + length > 0x2000000 || start < from) continue;
    const stereo = mem[q + 9], d = m.at_sdram() + start, n = Math.min(end + 2, length), pcm = new Int16Array(mem.slice(d, d + (n & ~1)).buffer);
    sound?.postMessage({ sample: { slot: i + 1, rate: rate * 2 ** (view.getInt8(q + 21) / 1200), stereo, loop: mem[o + 14] ? -1 : loop >> 1, gain: mem[q + 10] ? 4 : 1, pcm } }, [pcm.buffer]);
  }
}
function show() {
  if (script && !live) return;                              // a pattern is being set up by dials and knobs: the picture before it stays
  const s = m.state(), l = m.at_lcd(), screen = mem.slice(l, l + 1024); if (!(s & 4)) screen.fill(0); else if (s & 8) for (let i = 0; i < 1024; i++) screen[i] ^= 255;
  const leds = mem.slice(m.at_leds(), m.at_leds() + 96), light = [0, 1, 2].map(i => m.light_of(i)), key = [...light, booted].join();
  if (key !== last || !same(screen, lastScreen) || !same(leds, lastLeds)) { last = key; lastScreen = screen; lastLeds = leds; postMessage({ screen, leds, light, booted, ms: m.ms_now() }); }
}
function run() {
  fresh(); const s = m.state();
  if (s & 2) { clearInterval(timer); let t = ""; for (let i = m.at_failed(); mem[i]; i++) t += String.fromCharCode(mem[i]); postMessage({ failed: `${t.split(/[\\/]/).pop()} Zeile ${m.failed_line()}` }); return; }
  if (!(s & 1)) { clearInterval(timer); hear(); show(); keep(true); postMessage({ off: true }); return; }
  if (!booted) {                                            // the start runs as fast as this computer can
    const end = performance.now() + 30; do m.run(5); while (performance.now() < end && m.state() === s);
    const mgr = u32(SCREENS); if (mgr > RAM && mgr < RAM + 0x3ff0000 && u32(mgr - RAM + 0x2c) === 1) { booted = true; hear(); samples(); if (first && text(m.at_ram() + u32(PATTERN) - RAM + 20, 12) === "Init Pattern") { script = setUp(first); wake = m.ms_now() + 100; live = false; } }
    t0 = performance.now() - m.ms_now();
  } else if (script && !live) {
    const end = performance.now() + 30;
    while (script && performance.now() < end) { while (script && m.ms_now() >= wake) { const s = script.next(); if (s.done) script = null; else wake = m.ms_now() + s.value; } m.run(5); }
    hear(); t0 = performance.now() - m.ms_now();
  } else {
    while (script && m.ms_now() >= wake) { const s = script.next(); if (s.done) script = null; else wake = m.ms_now() + s.value; }
    let left = performance.now() - t0 - m.ms_now(); if (left > 300) { behind += left - 300; t0 += left - 300; left = 300; }      // too slow, or the tab slept: time is lost, not caught up
    if (performance.now() - since > 4000) { const share = behind / 4000; behind = 0; if (since && share < 1 && (share > 0.04 || lag)) { postMessage({ slow: share }); lag = share > 0.04; } since = performance.now(); }      // how much of it, for the page to say so
    for (const end = performance.now() + 40; left > 0 && performance.now() < end; left -= 10) m.run(Math.min(left, 10));      // in pieces, so keys and sound come through
    hear();
  }
  if (++tick % 6 === 0) show(); if (tick % 60 === 0) { if (booted) samples(); keep(false); }
}
/** Patterns and settings live in the flash: once it was written and has been quiet for a second it goes to the page. */
function keep(now) {
  const n = m.flash_writes(); if (n === saved) return; if (!now && n !== quiet) { quiet = n; return; }
  saved = n; const f = m.at_flash(), flash = mem.slice(f, f + 0x1000000); postMessage({ flash }, [flash.buffer]);
}
if (typeof self !== "undefined" && typeof self.postMessage === "function" && typeof document === "undefined") self.onmessage = async ({ data }) => {
  try {
    if (data.sound) { sound = data.sound; sound.onmessage = e => { if (m && e.data.peak) m.level(...e.data.peak); }; }
    if (data.boot) { clearInterval(timer); await boot(data.boot); timer = setInterval(run, 5); }
    if (data.program && m) { script = setUp(data.program); wake = m.ms_now(); live = false; }
    if (data.go && m && booted && !script) { script = goTo(data.go); wake = m.ms_now(); live = true; }
    if (data.panel && m && !script) m.panel(...data.panel);
    if (data.power !== undefined && m) { if (data.power) m.plug(0); m.power_key(data.power ? 1 : 0); }
    if (data.hold && m) m.hold(...data.hold);
    if (data.stop) { clearInterval(timer); if (m) keep(true); m = null; }
  } catch (e) { postMessage({ failed: e.message }); }
};
