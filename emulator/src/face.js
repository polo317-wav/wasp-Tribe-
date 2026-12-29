/* ---------- the front: keys, dials, pads and touchpad send the panel's messages to the firmware in the worker, its display and lights come back */
{
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), box = $("machine");
const ROOT = document.currentScript?.dataset.root ?? "";
let worker = null, on = false, ready = false, ctx = null, gain = null, node = null, last = { leds: new Uint8Array(96), heads: null, steps: 0 }, version = "", x = 0.5, touching = false;
const say = t => { $("msg").textContent = t; };

/* what stays in this browser: the firmware file, the flash with the patterns, the samples */
const db = new Promise(done => { try { const r = indexedDB.open("wasptribe", 1); r.onupgradeneeded = () => r.result.createObjectStore("files"); r.onsuccess = () => done(r.result); r.onerror = r.onblocked = () => done(null); } catch { done(null); } });
const memory = {}, store = async (mode, f) => { const d = await db; if (!d) return undefined; return new Promise(done => { try { const t = d.transaction("files", mode), r = f(t.objectStore("files")); t.oncomplete = () => done(r.result); t.onerror = t.onabort = () => done(undefined); } catch { done(undefined); } }); };
const load = async k => memory[k] ?? await store("readonly", s => s.get(k)), keep = (k, v) => { memory[k] = v; return store("readwrite", s => (v === undefined ? s.delete(k) : s.put(v, k))); };

/* ---------- sound */
async function audio() {
  if (ctx) { if (ctx.state !== "running") ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }); ctx.resume();
  gain = ctx.createGain(); gain.gain.value = ($("vol").value / 100) ** 2; gain.connect(ctx.destination);
  try { await ctx.audioWorklet.addModule(`${ROOT}arm/live.js?v=${STAMP}`); node = new AudioWorkletNode(ctx, "wasp", { numberOfInputs: 0, outputChannelCount: [2] }); node.connect(gain); wire(); }
  catch (e) { say(`Kein Ton: ${e.message}`); }
}
/** A line of its own between the worker and the sound, so that a busy page does not delay a note. */
function wire() { if (!worker || !node) return; const c = new MessageChannel(); node.port.postMessage({ port: c.port1 }, [c.port1]); worker.postMessage({ sound: c.port2 }, [c.port2]); }

/* ---------- power */
let wasm = null;
async function power() {
  const vsb = await load("vsb"); if (!vsb) return;
  wasm ??= await (await fetch(`${ROOT}arm/machine.wasm?v=${STAMP}`)).arrayBuffer();
  worker?.terminate(); worker = new Worker(`${ROOT}arm/worker.mjs?v=${STAMP}`, { type: "module" }); worker.onmessage = e => heard(e.data); worker.onerror = e => { off(); say(`Der Emulator startet hier nicht: ${e.message ?? "Browser zu alt"}`); };
  version = kindOf(vsb); $("own").hidden = !version; $("gokick").hidden = before(version, KICK_SINCE);
  const flash = await load("flash"), files = [["KORG/wasptribe/Sample/e2sSample.all", await load("samples") ?? kit()]], fx = await load("fx"); if (fx && version) files.push(["KORG/wasptribe/Presets/e2sFx.all", fx]);
  worker.postMessage({ boot: { wasm, vsb, files, flash, program: DEMO } }); wire();
  on = true; ready = false; $("need").hidden = true; box.classList.remove("off"); $("power").disabled = false; light(); say("Startet ...");
}
let ownKit; const kit = () => (ownKit ??= buildSampleFile(drumKit(44100).map(s => ({ slot: s.slot, name: s.name, rate: s.rate, channels: [s.data] }))));
function off() { on = ready = false; down.clear(); worker?.terminate(); worker = null; node?.port.postMessage({ reset: 1 }); last.leds = new Uint8Array(96); box.classList.add("off"); show({ screen: new Uint8Array(1024), leds: last.leds, light: [0, 0, 0] }); }
const before = (v, w) => { const a = v.split(".").map(Number), b = w.split(".").map(Number); for (let i = 0; i < 4; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0); return false; }; const older = v => before(v, VERSION), KICK_SINCE = "0.3.1.0";
function heard(m) {
  if (m.screen) { show(m); if (m.booted && !ready) { ready = true; say(version ? (older(version) ? `Hier läuft noch Wasptribe ${version}. Neu ist ${VERSION}: Hol sie dir im Baukasten und wähle sie über Andere Firmware.` : `Wasptribe ${version} läuft. PLAY startet den Beat.`) : "Diese Firmware ist kein Wasptribe, darum fehlen WASP 303 und Wespe. PLAY startet den Beat."); } }
  if (m.heads) { last.heads = m.heads; last.steps = m.steps; chosen = m.part; knobs(); }
  if (m.flash) keep("flash", m.flash);
  if (m.off) { off(); say("Ausgeschaltet."); }
  if (m.slow !== undefined) say(m.slow > 0.04 ? `Dein Gerät ist gerade zu langsam: Der Beat läuft nur mit etwa ${Math.round((1 - m.slow) * 100)} % Tempo, die BPM-Zahl stimmt trotzdem. Hilft oft: Stromsparmodus aus, andere Tabs und Apps schließen.` : "Läuft wieder mit vollem Tempo.");
  if (m.failed) { const fresh = !ready; off(); say(`Angehalten: ${m.failed}`); if (fresh && /SYSTEM\.VSB/.test(m.failed)) { keep("vsb"); $("need").hidden = false; $("need").children[1].textContent = m.failed; } }
}
const demo = () => { if (ready) worker.postMessage({ program: DEMO }); };
const read = async f => new Uint8Array(await f.arrayBuffer());
/** The SYSTEM.VSB of a ZIP, found through the list at its end; any other file as it is. */
async function unpack(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength); if (b.length < 22 || v.getUint32(0, true) !== 0x04034b50) return b;
  let end = b.length - 22; while (end > 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  for (let at = v.getUint32(end + 16, true), n = v.getUint16(end + 10, true); n-- && v.getUint32(at, true) === 0x02014b50;) {
    const len = v.getUint16(at + 28, true), name = new TextDecoder().decode(b.subarray(at + 46, at + 46 + len)), packed = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), o = v.getUint32(at + 42, true);
    if (/(^|\/)SYSTEM\.VSB$/i.test(name) && !/__MACOSX/.test(name)) {
      const from = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), data = b.slice(from, from + size); if (!packed) return data;
      if (typeof DecompressionStream === "undefined") throw new Error("Dieser Browser kann die ZIP nicht öffnen. Tippe sie in der App Dateien an und wähle dann die SYSTEM.VSB daraus.");
      return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    }
    at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  throw new Error("In der ZIP ist keine SYSTEM.VSB.");
}
/** Wasptribe says its version in the image; the others have none of our pages. */
function kindOf(b) { let s = ""; for (let i = 0; i < b.length; i += 65536) { s = s.slice(-40) + new TextDecoder("latin1").decode(b.subarray(i, i + 65536)); const m = s.match(/WASP(?:TRIBE)? (\d+\.\d[\d.]*)/); if (m) return m[1]; } return ""; }
/** Another firmware: only a good file replaces the one kept here, and the flash with the patterns stays, as on the device. */
async function take(file) { if (!file) return; try { const b = await unpack(await read(file)); (await import(new URL(`${ROOT}arm/worker.mjs?v=${STAMP}`, document.baseURI))).checkSampler(b); await keep("vsb", b); } catch (e) { say(e.message); if (!$("need").hidden) $("need").children[1].textContent = e.message; return; } dispatchEvent(new Event("wasp-firmware")); audio(); power(); }
for (const id of ["vsb", "vsb2"]) $(id).onchange = e => { take(e.target.files[0]); e.target.value = ""; };
async function samples(bytes) { await keep("samples", bytes); if (on) { say("Neue Karte, startet neu ..."); power(); } }
$("all").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; const b = await read(f); try { const n = readSampleFile(b).list.length; if (!n) throw new Error("In der Datei ist kein Sample"); await samples(b); say(`${n} Samples liegen auf der Karte.`); } catch (x) { say(x.message); } };
for (const e of document.querySelectorAll("[data-go]")) e.onclick = () => { if (!ready) return; audio(); const [top, page] = e.dataset.go.split(",").map(Number); worker.postMessage({ go: [top, top === 1 && page > 4 && $("gokick").hidden ? page - 1 : page] }); $("lcd").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
$("demo").onclick = () => { audio(); demo(); };
let sure = 0;
$("wipe").onclick = async () => { if (!sure || performance.now() - sure > 4000) { sure = performance.now(); say("Nochmal drücken: Patterns, Samples und Firmware werden aus diesem Browser gelöscht."); return; } sure = 0; for (const k of ["vsb", "flash", "samples", "fx"]) await keep(k); off(); $("power").disabled = true; $("need").hidden = false; say("Alles gelöscht."); };
$("power").onclick = () => {
  audio(); if (!on) { power(); return; }
  worker.postMessage({ power: true }); say("Schaltet aus ...");
};
$("vol").oninput = e => { if (gain) gain.gain.setTargetAtTime((e.target.value / 100) ** 2, ctx.currentTime, 0.015); };

/* ---------- display and lights */
const lcd = $("lcd").getContext("2d"), dots = new OffscreenCanvasOrNot(128, 64), dc = dots.getContext("2d"), image = dc.createImageData(128, 64);
function OffscreenCanvasOrNot(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function show(m) {
  const [r, g, b] = m.light ?? [0, 0, 0], paper = on && r + g + b ? [Math.max(20, r), Math.max(16, g * (b ? 0.97 : 0.83)), b] : [18, 16, 9], ink = on ? [paper[0] * 0.09, paper[1] * 0.08, paper[2] * 0.09] : paper;
  for (let y = 0; y < 64; y++) for (let i = 0; i < 128; i++) { const c = m.screen[(y >> 3) * 128 + i] >> (y & 7) & 1 ? ink : paper, o = (y * 128 + i) * 4; image.data[o] = c[0]; image.data[o + 1] = c[1]; image.data[o + 2] = c[2]; image.data[o + 3] = 255; }
  dc.putImageData(image, 0, 0); lcd.imageSmoothingEnabled = false; lcd.drawImage(dots, 0, 0, 512, 256); last.leds = m.leds; light();
}
// key number: its light, a second blue one
const LED = { 0: 0x12, 1: 0x13, 2: 0x09, 3: 0x14, 4: 0x1a, 5: 0x1b, 6: 0x1c, 7: 0x1d, 8: 0x05, 9: 0x07, 10: 0x0a, 11: 0x1e, 12: 0x06, 13: 0x08, 14: 0x0b, 15: 0x1f, 16: 0x20, 17: 0x21, 18: 0x0c, 19: 0x22, 20: 0x0d, 21: 0x23, 22: 0x0e, 23: 0x24, 24: 0x25, 25: 0x26, 26: 0x0f, 27: 0x27, 28: 0x28, 29: 0x29, 30: 0x2a, 31: 0x2b, 32: 0x10, 33: 0x11 }, BLUE = { 28: 0x16, 29: 0x17, 30: 0x18, 31: 0x19 };
const keys = [...box.querySelectorAll("[data-k]")];
$("pads").innerHTML = Array.from({ length: 16 }, (_, i) => `<button id="pad${i}" aria-label="Pad ${i + 1}">${i + 1}</button>`).join("");
const pads = Array.from({ length: 16 }, (_, i) => $(`pad${i}`));
let lit = "", chosen = 0;
function light() {
  const l = last.leds, key = l.join(); if (key === lit) return; lit = key;
  for (const e of keys) { const k = +e.dataset.k, a = l[LED[k]] / 255, b = (l[BLUE[k]] ?? 0) / 255; const w = Math.max(a, b); e.style.setProperty("--c", w < 0.02 ? "rgba(136,136,136,.4)" : b > a ? `rgba(63,123,255,${0.35 + w * 0.65})` : `rgba(255,59,31,${0.35 + w * 0.65})`); }
  pads.forEach((e, i) => { e.style.setProperty("--a", `rgba(255,59,31,${l[0x2c + 2 * i] / 255 * 0.92})`); e.style.setProperty("--e", `rgba(77,141,255,${l[0x2d + 2 * i] / 255})`); });
  $("play").classList.toggle("go", l[9] > 0); $("power").setAttribute("aria-pressed", on);
}

/* ---------- controls */
const send = (...m) => { if (on) worker.postMessage({ panel: m }); };
const down = new Map(); let latch = false;                  // SHIFT: a short tap holds it for the next key
const press = (k, v) => send(0, k, v, 0, 0);
function shiftOff() { if (latch) { latch = false; press(10, 0); $("shift").classList.remove("down"); $("shift").setAttribute("aria-pressed", "false"); } }
const letGo = id => { const f = down.get(id); if (f) { down.delete(id); f(); } };
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, e => letGo(e.pointerId));
const hold = (e, start, end) => {
  e.addEventListener("pointerdown", ev => { if (ev.button) return; ev.preventDefault(); e.focus({ preventScroll: true }); audio(); letGo(ev.pointerId); start(); down.set(ev.pointerId, end); });
  e.addEventListener("click", ev => { if (ev.detail === 0) { audio(); start(); setTimeout(end, 90); } });       // keyboard and screen reader
  e.addEventListener("contextmenu", ev => ev.preventDefault());
};
for (const e of keys) {
  const k = +e.dataset.k; let since = 0;
  if (k === 10) hold(e, () => { since = performance.now(); if (latch) { since = -1e9; return; } press(10, 1); e.classList.add("down"); }, () => { if (performance.now() - since < 350) { latch = true; e.setAttribute("aria-pressed", "true"); } else { latch = true; shiftOff(); } });
  else hold(e, () => press(k, 1), () => { press(k, 0); shiftOff(); });
}
/* the SAMPLE/OSC dial as two keys, one step each; held they go on */
for (const e of box.querySelectorAll("[data-osc]")) { let run = 0; const step = () => send(1, 1, 0, +e.dataset.osc & 255, 0); hold(e, () => { clearInterval(run); step(); const from = performance.now(); run = setInterval(() => { if (performance.now() - from > 450) step(); }, 110); }, () => { clearInterval(run); shiftOff(); }); }
pads.forEach((e, i) => hold(e, () => send(4, i, 0, 100, 1), () => { send(4, i, 0, 0, 0); shiftOff(); }));

/* knobs: the firmware takes raw 0 to 255; encoders send steps */
const s8 = v => (v > 127 ? v - 256 : v), plain = o => h => h[o] * 2 + (h[o] > 63 ? 1 : 0), both = o => h => clamp(Math.round((s8(h[o]) + 63) / 126 * 255), 0, 255);
const KNOBS = [["osc", "SAMPLE/OSC", 1], ["cutoff", "CUTOFF", 2], ["mod", "MOD TYPE", 3], ["ifx", "IFX TYPE", 4]], TURN = [["pitch", "PITCH", 2, both(36)], ["edit", "OSC EDIT", 9, plain(11)], ["reso", "RESONANCE", 3, plain(14)], ["eg", "EG INT", 4, both(15)], ["speed", "MOD SPEED", 10, plain(17)], ["depth", "MOD DEPTH", 5, plain(18)], ["attack", "ATTACK", 6, plain(20)], ["decay", "DECAY", 8, plain(21)], ["level", "LEVEL", 0, plain(24)], ["pan", "PAN", 1, both(25)], ["iedit", "IFX EDIT", 7, plain(34)]];
$("knobs").innerHTML = KNOBS.map(([k, n]) => `<div class="kn end" id="kn-${k}" tabindex="0" role="spinbutton" aria-label="${n}"><canvas width="17" height="17"></canvas><span>${n}</span></div>`).join("") + TURN.map(([k, n]) => `<div class="kn" id="kn-${k}" tabindex="0" role="slider" aria-label="${n}" aria-valuemin="0" aria-valuemax="255"><canvas width="17" height="17"></canvas><span>${n}</span></div>`).join("");
/* a knob in 17 x 17 pixels: a ring that fills up and a dark cap with a pointer; one without an end has its ring lit all round */
const RING = [], CAP = []; for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) { const r = Math.hypot(x - 8, y - 8); if (r > 7 && r < 8.6) RING.push([x, y, (Math.atan2(x - 8, 8 - y) * 180 / Math.PI + 495) % 360]); else if (r < 6.4) CAP.push([x, y, r < 5.3 ? "#2b2b2b" : x + y < 16 ? "#8a8a8a" : "#000"]); }
function dial(e, turn, open) {
  const g = e.firstChild.getContext("2d"), way = (open ? turn : turn * 270 - 135) * Math.PI / 180; g.clearRect(0, 0, 17, 17);
  for (const [x, y, at] of RING) if (open || at < 274) { g.fillStyle = open || at <= turn * 270 + 1 ? "#000" : "#fff"; g.fillRect(x, y, 1, 1); }
  for (const [x, y, c] of CAP) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
  g.fillStyle = "#fbd200"; for (let r = 1.5; r < 5; r += .5) g.fillRect(Math.round(8 + Math.sin(way) * r), Math.round(8 - Math.cos(way) * r), 1, 1);
}
const values = {}, busy = {};
function knobs() { const h = last.heads?.subarray(chosen * 48, chosen * 48 + 48); if (!h) return; for (const [k, , , f] of TURN) if (!(performance.now() - busy[k] < 600)) set(k, f(h)); }
const set = (k, v) => { values[k] = v; const e = $(`kn-${k}`); dial(e, v / 255); e.setAttribute("aria-valuenow", v); };
const drag = (e, take) => {
  let from = null; e.onpointerdown = ev => { ev.preventDefault(); e.focus({ preventScroll: true }); audio(); e.setPointerCapture(ev.pointerId); from = [ev.clientX, ev.clientY]; };
  e.onpointermove = ev => { if (!from) return; const d = (from[1] - ev.clientY) + (ev.clientX - from[0]) * 0.6; from = [ev.clientX, ev.clientY]; take(d); }; e.onpointerup = e.onpointercancel = () => { from = null; };
  e.onkeydown = ev => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key]; if (d) { ev.preventDefault(); take(d * 5); } };
  e.addEventListener("wheel", ev => { if (document.activeElement !== e) return; ev.preventDefault(); take(-Math.sign(ev.deltaY) * 5); }, { passive: false });
};
for (const [k, , n, f] of TURN) { set(k, f(new Uint8Array(48).fill(64))); let sent = -1; drag($(`kn-${k}`), d => { busy[k] = performance.now(); const v = clamp(values[k] + d * 1.6, 0, 255); set(k, v); if (Math.round(v) !== sent) { sent = Math.round(v); send(2, n, 0, sent, 0); } }); }
for (const [k, , n] of KNOBS) { let rest = 0, a = 0; const e = $(`kn-${k}`); dial(e, 0, true); drag(e, d => { rest += d / (n === 2 ? 2.4 : 7); const v = Math.trunc(rest); if (v) { rest -= v; a += v * 15; dial(e, a, true); send(1, n, 0, clamp(v, -30, 30) & 255, 0); } }); }
{ const e = $("dial"); let from = null, rest = 0, angle = 0;
  const go = v => { rest += v; const n = Math.trunc(rest); if (n) { rest -= n; angle += n * 15; e.style.setProperty("--a", `${angle}deg`); send(1, 0, 0, clamp(n, -30, 30) & 255, 0); } };
  const where = ev => { const b = e.getBoundingClientRect(); return Math.atan2(ev.clientY - b.top - b.height / 2, ev.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  e.onpointerdown = ev => { audio(); e.setPointerCapture(ev.pointerId); from = where(ev); rest = 0; }; e.onpointerup = e.onpointercancel = () => { from = null; shiftOff(); };
  e.onpointermove = ev => { if (from === null) return; const a = where(ev); let d = a - from; if (d > 180) d -= 360; if (d < -180) d += 360; from = a; go(d / 15); };
  e.addEventListener("wheel", ev => { ev.preventDefault(); go(-Math.sign(ev.deltaY)); }, { passive: false });
  e.onkeydown = ev => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key]; if (d) { ev.preventDefault(); go(d); } };
  for (const [id, d] of [["less1", -1], ["more1", 1]]) { let t; hold($(id), () => { go(d); t = setTimeout(() => { t = setInterval(() => go(d), 80); }, 400); }, () => { clearTimeout(t); clearInterval(t); shiftOff(); }); } }

/* touchpad: a finger is a key of its own (0x22) and a position from 0 to 1023 */
{ const e = $("touch"), dot = e.firstChild;
  const at = ev => { const r = e.getBoundingClientRect(); x = clamp((ev.clientX - r.left) / r.width, 0, 1); const y = 1 - clamp((ev.clientY - r.top) / r.height, 0, 1), a = Math.round(40 + x * 940), b = Math.round(40 + y * 940); dot.style.left = x * 100 + "%"; dot.style.top = (1 - y) * 100 + "%"; send(5, a >> 8, a & 255, b >> 8, b & 255); };
  e.onpointerdown = ev => { ev.preventDefault(); audio(); e.setPointerCapture(ev.pointerId); touching = true; at(ev); press(0x22, 1); }; e.onpointermove = ev => { if (touching) at(ev); };
  e.onpointerup = e.onpointercancel = () => { if (touching) { touching = false; press(0x22, 0); shiftOff(); } }; }

/* computer keyboard: 4 x 4 block, space plays */
const BLOCK = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyA", "KeyS", "KeyD", "KeyF", "KeyZ", "KeyX", "KeyC", "KeyV"];
addEventListener("keydown", ev => { if (/INPUT|SELECT|BUTTON/.test(ev.target.tagName) || ev.repeat || ev.ctrlKey || ev.metaKey || !on) return; if (ev.code === "Space") { ev.preventDefault(); const k = last.leds[9] ? 1 : 2; press(k, 1); setTimeout(() => press(k, 0), 80); } const i = BLOCK.indexOf(ev.code); if (i >= 0) { audio(); send(4, i, 0, 100, 1); } });
addEventListener("keyup", ev => { const i = BLOCK.indexOf(ev.code); if (i >= 0) send(4, i, 0, 0, 0); });

show({ screen: new Uint8Array(1024), leds: last.leds, light: [0, 0, 0] });
load("vsb").then(v => { if (v) { $("need").hidden = true; $("power").disabled = false; say("Firmware liegt bereit. Ein / Aus schaltet ein."); } });
window.wasp = {
  get state() { const h = last.heads?.subarray(chosen * 48, chosen * 48 + 48), l = last.leds; return { on, ready, playing: l[9] > 0, part: chosen, seq: l[0x23] > 0, trigger: l[0x22] > 0, filter: h?.[12] ?? 0, cutoff: h?.[13] ?? 0, ifx: h?.[33] ?? 0, x, touching, steps: last.steps, osc: h ? h[8] | h[9] << 8 : 0, audio: ctx?.state, msg: $("msg").textContent }; },
  samples, start: take, firmware: () => load("vsb"),
  async effects(bytes) { await keep("fx", bytes); if (on) { say("Neue Effekte auf der Karte, startet neu ..."); power(); } },
};
}
