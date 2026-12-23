{
const { Engine, OSCS, FILTER_TYPES, MODS, MFX, INSERTS, BEATS, GROOVES, nextFilter, newPart, newPattern, newStep, drumKit } = E, FX = [...FILTERS, ...INSERTS];
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"], noteName = n => NOTE[n % 12] + (Math.floor(n / 12) - 1);
const samples = new Map(drumKit(48000).map(s => [s.slot, s]));
const oscName = slot => OSCS.find(o => o.slot === slot)?.name ?? samples.get(slot)?.name ?? "leer";
let P, part = 0, mode = "TRIGGER", bar = 0, cursor = 0, step = -1, playing = false, rec = false, octave = 48, info = null, splash = performance.now() + 1700, dirty = true;
let accent = 2, tb = true, line = 0, pat = 0, next = -1, browse = -1, menu = null, shift = false;
const edited = new Map(), lastFilter = [], wasp303 = { on: 0, part: 0, accent: 2, kind: 0, row: 0 }, sets = Array.from({ length: 64 }, (_, i) => i);
const undo = [];

/* ---------- audio: a worklet, or a ScriptProcessor where the page may not load one */
let ctx = null, port = null, starting = null, out = null, volume = 100, power = true;
const loudness = () => { if (out) out.gain.setTargetAtTime(power ? (volume / 100) ** 2 : 0, ctx.currentTime, 0.015); };
let quiet = false;                                          // a pattern is made that nobody plays yet
const tell = m => { if (port && !quiet) port(m); };
function handle(engine, m) {
  if (m.load) engine.load(m.load); if (m.set) engine.set(...m.set); if (m.step) engine.setStep(...m.step); if (m.sample) engine.sample(...m.sample);
  if (m.trig) engine.trigger(...m.trig); if (m.off !== undefined) engine.release(m.off); if (m.play) engine.play(); if (m.stop) engine.stop(); if (m.queue) engine.queue(m.queue); if (m.jump !== undefined) engine.jump(m.jump);
}
const processor = `const E=(${engineModule})(),handle=${handle};registerProcessor("wasp",class extends AudioWorkletProcessor{constructor(o){super();this.e=new E.Engine(sampleRate,o.processorOptions.fx);this.e.report=m=>this.port.postMessage(m);this.port.onmessage=m=>handle(this.e,m.data)}process(i,o){this.e.process(o[0][0],o[0][1]);return true}})`;
function audio() {
  if (ctx) { if (ctx.state !== "running") ctx.resume(); return starting; }
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
  ctx.resume(); out = ctx.createGain(); out.gain.value = (volume / 100) ** 2; out.connect(ctx.destination);
  starting = (async () => {
    const heard = m => { step = m.step; dirty = true; if (m.loaded) arrived(); if (step >= 0) passed(step); if (m.step >= 0 && rec === "wait") rec = true; };
    try {
      const url = URL.createObjectURL(new Blob([processor], { type: "text/javascript" }));
      await ctx.audioWorklet.addModule(url);
      const node = new AudioWorkletNode(ctx, "wasp", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { fx: FX } });
      node.port.onmessage = e => heard(e.data); node.connect(out); port = m => node.port.postMessage(m);
    } catch {
      const engine = new Engine(ctx.sampleRate, FX), node = ctx.createScriptProcessor(1024, 0, 2);
      engine.report = heard; node.onaudioprocess = e => engine.process(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1));
      node.connect(out); port = m => handle(engine, m); window.waspNode = node;
    }
    for (const s of samples.values()) tell({ sample: [s.slot, s.rate, s.data] });
    tell({ load: P });
  })();
  return starting;
}

/* ---------- state */
let saver = 0;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const persist = () => { store("wasptribe.pattern2", JSON.stringify(P)); store("wasptribe.now", pat); store("wasptribe.open", edited.has(pat) ? 1 : 0); };
const keep = () => { if (quiet) return; edited.set(pat, P); clearTimeout(saver); saver = setTimeout(persist, 400); };
const remember = () => { undo.push(JSON.stringify({ ...P, at: pat })); if (undo.length > 40) undo.shift(); };
function set(key, value, who = part) { if (who < 0) P[key] = value; else P.parts[who][key] = value; tell({ set: [who, key, value] }); keep(); }
function setStep(i, s, who = part) { P.parts[who].steps[i] = s; tell({ step: [who, i, s] }); keep(); }
function show(title, value) { info = { title, value: String(value), until: performance.now() + 1300 }; dirty = true; }
const count = () => P.bars * 16;

function acid(who = part, seed = Math.random) {
  const pool = [0, 0, 0, 12, 3, 7, 10, 1, 12, 5], a = P.parts[who];
  const sound = { osc: a.osc === 2 ? 2 : 1, oscEdit: 0, filter: 6, cutoff: 34, reso: 104, egInt: 30, attack: 0, decay: 50, ampEg: 1, level: 118, glide: 0, acid: 1, mod: 0, ifx: 14, ifxOn: tb ? 1 : 0, ifxEdit: 104 };
  if (!a.acid) for (const k in sound) set(k, sound[k], who);
  for (let i = 0; i < 64; i++) {
    const on = i % 16 === 0 || seed() < 0.72;
    setStep(i, { on: on ? 1 : 0, note: 36 + pool[Math.floor(seed() * 10)], vel: seed() < 0.08 + accent * 0.1 ? 127 : 84, gate: seed() < 0.24 ? 127 : 52 }, who);
  }
}
function demo() {
  P = newPattern(); P.name = "Wespennest"; P.tempo = 156; P.bars = 2; P.mfx = 1; P.x = 0.5; P.y = 0.45;
  const put = (i, osc, steps, o = {}) => { Object.assign(P.parts[i], { osc, ampEg: 0, ...o }); for (let s = 0; s < 64; s++) if (steps.includes(s % 16)) P.parts[i].steps[s] = { ...newStep(), on: 1, note: 48 }; };
  put(0, 501, [0, 4, 8, 12], { level: 118, send: 0 }); put(1, 502, []); put(2, 506, [4, 12], { level: 116 }); put(3, 504, []);
  put(4, 507, [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15], { level: 66, pan: 14 }); put(5, 508, [2, 6, 10, 14], { level: 90, pan: -10 }); put(6, 510, [3, 11, 14], { level: 96, pan: 24 }); put(7, 513, [], { level: 60 });
  put(9, 19, [2, 6, 10, 14], { level: 118, ampEg: 1, decay: 34, filter: 3, cutoff: 46, reso: 40, egInt: 20, oscEdit: 50, send: 0 });
  P.parts[9].steps.forEach(s => { s.note = 36; });
  put(10, 516, [], { level: 60 }); put(11, 176, [0, 6], { level: 100, ampEg: 1, decay: 74, filter: 13, cutoff: 78, reso: 70, egInt: 18, oscEdit: 40, mod: 1, modSpeed: 14, modDepth: 40 });
  P.parts[11].steps.forEach((s, i) => { s.note = i % 16 ? 63 : 60; if (i >= 16 && i % 16 === 6) s.on = 0; });
  [[1, 502], [3, 504], [7, 513], [10, 516], [12, 35], [13, 30], [14, 143], [15, 512]].forEach(([i, o]) => { P.parts[i].osc = o; });
  let n = 7; const seeded = () => (n = n * 16807 % 2147483647) / 2147483647;
  acid(8, seeded); part = 8;
}
// A saved or imported pattern may hold anything: every number goes back into its range, or to its first value.
const RANGES = { tempo: [20, 300], swing: [-48, 48], bars: [1, 4], level: [0, 127], mfx: [0, MFX.length - 1], beat: [0, 4], key: [0, 11], scale: [0, 24], chord: [0, 5], chainTo: [-1, 249], chainRepeat: [1, 64], arp: [0, 4], x: [0, 1], y: [0, 1], tube: [0, 7], arpPart: [0, 15],
  osc: [1, 999], filter: [0, 16], mod: [0, MODS.length - 1], egInt: [-63, 63], pan: [-63, 63], pitch: [-63, 63], ifx: [0, FX.length], lastStep: [0, 15], voice: [0, 3], motion: [0, 2], groove: [0, GROOVES.length - 1], accent: [0, 4], note: [0, 127], vel: [1, 127], gate: [0, 127] };
const FLAGS = new Set(["on", "mute", "send", "ifxOn", "ampEg", "scaleMode", "sLoop", "sGain", "sSlice", "mfxOn", "arpOn", "metro", "alt1314", "alt1516", "acid"]);
const sane = (o, first) => { for (const k in o) if (typeof first[k] === "number" || FLAGS.has(k)) { const [lo, hi] = FLAGS.has(k) ? [0, 1] : RANGES[k] ?? [0, 127]; o[k] = Number.isFinite(o[k]) ? clamp(o[k], lo, hi) : first[k] ?? 0; if (k !== "x" && k !== "y" && !k.startsWith("arp")) o[k] = Math.round(o[k]); } return o; };
function loadPattern(text) {
  try { const q = JSON.parse(text); if (!Array.isArray(q.parts) || q.parts.length !== 16) return false;
    P = sane(Object.assign(newPattern(), q), newPattern()); P.name = String(P.name).slice(0, 15); P.mfxOn = P.arpOn = P.metro = 0;
    P.parts = q.parts.map(a => { const f = sane({ ...newPart(), ...a }, newPart()); f.steps = Array.from({ length: 64 }, (_, i) => { const s = sane({ ...newStep(), ...(a.steps?.[i]) }, newStep()); if (s.more) s.more = Array.isArray(s.more) ? s.more.filter(Number.isFinite).slice(0, 3).map(n => clamp(Math.round(n), 0, 127)) : []; return s; });
      const mot = {}; for (const k in f.mot ?? {}) if (KNOBS.some(x => x[0] === k) && Array.isArray(f.mot[k])) { const [, , lo, hi] = KNOBS.find(x => x[0] === k); mot[k] = Array.from({ length: 64 }, (_, i) => (Number.isFinite(f.mot[k][i]) ? clamp(f.mot[k][i], lo, hi) : null)); } f.mot = Object.keys(mot).length ? mot : null; return f; }); return true;
  } catch { return false; }
}

/* ---------- display, 128 x 64 */
const lcd = $("lcd").getContext("2d"), dots = new Uint8Array(8192);
const text = (t, x, y, on = 1) => { for (const ch of String(t)) { const g = FONT[ch.charCodeAt(0) - 32] ?? FONT[31]; for (let c = 0; c < 5; c++) for (let r = 0; r < 7; r++) if (g[c] >> r & 1 && x + c < 128 && y + r < 64) dots[(y + r) * 128 + x + c] = on; x += 6; } };
const box = (x, y, w, h, on = 1) => { for (let j = Math.max(0, y); j < Math.min(64, y + h); j++) for (let i = Math.max(0, x); i < Math.min(128, x + w); i++) dots[j * 128 + i] = on; };
function screen(now) {
  dots.fill(0);
  if (!power) { paint(); return; }
  const a = P.parts[part];
  if (now < splash) { for (let p = 0; p < 8; p++) for (let c = 0; c < 128; c++) { const b = parseInt(SPLASH.substr((p * 128 + c) * 2, 2), 16); for (let r = 0; r < 8; r++) dots[(p * 8 + r) * 128 + c] = b >> (7 - r) & 1 ^ 1; } if (now > splash - 1100) { const t = `${Math.min(100, Math.round((now - splash + 1100) / 9))}%`; text(t, 126 - t.length * 6, 56); } }
  else if (info && now < info.until) {
    box(6, 10, 116, 44); box(8, 12, 112, 40, 0);
    text(info.title.slice(0, 18), 14, 18); text(info.value.slice(0, 18), 14, 32);
    if (info.bar !== undefined) box(14, 44, Math.round(info.bar * 100), 4);
  } else if (view(now)) { /* a menu or an app is on the display */ }
  else {
    const head = `${String(pat + 1).padStart(3, "0")}${edited.has(pat) ? "*" : " "}${P.name}`;
    box(0, 0, 128, 11); text(head.slice(0, 17), 3, 2, 0); text(P.tempo, 125 - String(P.tempo).length * 6, 2, 0);
    text(`Part:${String(part + 1).padStart(2, "0")}`, 3, 15); { const t = next >= 0 ? `NEXT:${String(next + 1).padStart(3, "0")}` : browse >= 0 ? `VIEW:${String(browse + 1).padStart(3, "0")}` : mode.slice(0, 9); text(t, 125 - t.length * 6, 15); }
    text(`OSC ${a.osc} ${oscName(a.osc)}`.slice(0, 20), 3, 26); text(`FLT ${FILTER_TYPES[a.filter].name}`, 3, 36);
    text(`IFX ${a.ifxOn && a.ifx ? FX[a.ifx - 1].name : "OFF"}`, 3, 46);
    for (let i = 0; i < 16; i++) { const s = (step >= 0 ? step - step % 16 : bar * 16) + i, on = a.steps[s].on; box(3 + i * 8 - 2, 57, 6, on ? 6 : 2); if (s === step) box(1 + i * 8, 55, 6, 1); }
  }
  paint();
}
function paint() {
  const [paper, ink] = lcdColors(); lcd.fillStyle = paper; lcd.fillRect(0, 0, 512, 256); lcd.fillStyle = ink;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (dots[y * 128 + x]) lcd.fillRect(x * 4, y * 4, 4, 4);
}

/* ---------- controls */
const KNOBS = [["cutoff", "Cutoff", 0, 127], ["reso", "Resonanz", 0, 127], ["egInt", "EG Int", -63, 63], ["decay", "Decay", 0, 127], ["attack", "Attack", 0, 127], ["oscEdit", "Osc Edit", 0, 127], ["ifxEdit", "IFX Edit", 0, 127],
  ["level", "Level", 0, 127], ["pan", "Pan", -63, 63], ["pitch", "Pitch", -63, 63], ["glide", "Glide", 0, 127], ["modSpeed", "Mod Speed", 0, 127], ["modDepth", "Mod Depth", 0, 127], ["send", "MFX Send", 0, 1]];
$("knobs").innerHTML = KNOBS.map(([k, n, a, b]) => `<div class="kn" id="kn-${k}" tabindex="0" role="slider" aria-label="${n}" aria-valuemin="${a}" aria-valuemax="${b}"><i></i><span>${n}</span><b></b></div>`).join("");
const MODES = ["TRIGGER", "SEQUENCER", "KEYBOARD", "CHORD", "STEP JUMP", "PATTERN SET", "MUTE"], idOf = m => m.replace(" ", "");
$("modes").innerHTML = MODES.map(m => `<button id="m-${idOf(m)}">${{ TRIGGER: "Trigger", SEQUENCER: "Steps", KEYBOARD: "Tasten", CHORD: "Akkorde", "STEP JUMP": "Step Jump", "PATTERN SET": "Pattern Set", MUTE: "Part Mute" }[m]}</button>`).join("");
$("bars").innerHTML = [0, 1, 2, 3].map(i => `<button id="bar${i}" aria-label="Takt ${i + 1}">${i + 1}</button>`).join("");
$("pads").innerHTML = Array.from({ length: 16 }, (_, i) => `<button id="pad${i}"><span>${i + 1}</span><small></small></button>`).join("");
$("mod").innerHTML = MODS.map((m, i) => `<option value="${i}">${m.name}</option>`).join("");
$("mfx").innerHTML = MFX.map((m, i) => `<option value="${i}">${m}</option>`).join("");
$("ifx").innerHTML = `<option value="0">OFF</option>` + ["LPF", "HPF", "BPF", "ACID", "MEHR"].map(g => `<optgroup label="${g === "MEHR" ? "Weitere Effekte" : g}">${FX.map((f, i) => f.group === g ? `<option value="${i + 1}">${f.name}</option>` : "").join("")}</optgroup>`).join("");
function oscList() {
  const s = $("osc"); s.textContent = "";
  const add = (label, list) => { const g = document.createElement("optgroup"); g.label = label; for (const [v, n] of list) { const o = document.createElement("option"); o.value = v; o.textContent = `${v} ${n}`; g.append(o); } s.append(g); };
  add("Oszillatoren", OSCS.slice(0, 16).map(o => [o.slot, o.name])); add("Samples", [...samples.values()].sort((a, b) => a.slot - b.slot).map(o => [o.slot, o.name])); add("Hacktribe-Oszillatoren", OSCS.slice(16).map(o => [o.slot, o.name]));
}
const pressed = (id, on) => $(id).setAttribute("aria-pressed", on ? "true" : "false");
function draw() {
  const a = P.parts[part];
  for (const [k, , lo, hi] of KNOBS) { const e = $(`kn-${k}`); e.style.setProperty("--v", (a[k] - lo) / (hi - lo)); e.lastChild.textContent = k === "send" ? (a[k] ? "an" : "aus") : a[k]; e.setAttribute("aria-valuenow", a[k]); }
  $("osc").value = a.osc; $("mod").value = a.mod; $("ifx").value = a.ifxOn ? a.ifx : 0; $("mfx").value = P.mfx; $("len").value = P.bars;
  for (const id of ["tempo", "swing"]) if (document.activeElement !== $(id)) $(id).value = P[id];
  const fam = a.filter ? (a.filter <= 6 ? 0 : a.filter <= 11 ? 1 : 2) : -1; [0, 1, 2].forEach(i => pressed(`k${i}`, i === fam));
  MODES.forEach(m => pressed(`m-${idOf(m)}`, m === mode)); [0, 1, 2, 3].forEach(i => { const off = i >= P.bars && mode !== "PATTERN SET"; pressed(`bar${i}`, i === bar); $(`bar${i}`).disabled = off; $(`bar${i}`).style.opacity = off ? 0.35 : 1; });
  const s = a.steps[cursor]; $("stepedit").style.display = mode === "SEQUENCER" ? "" : "none";
  $("stepname").textContent = `Step ${cursor + 1}`; $("note").textContent = noteName(s.note); pressed("acc", s.vel > 96); pressed("tie", s.gate > 96);
  $("awave").textContent = a.osc === 2 ? "PULSE" : "SAW"; $("aacc").textContent = `Accent ${accent}`; $("aifx").textContent = tb ? "TB Acid an" : "TB Acid aus"; pressed("aifx", tb);
  pressed("rec", rec); $("play").classList.toggle("go", playing); $("undo").disabled = !undo.length;
  const d = $("touch").firstChild; d.style.left = P.x * 100 + "%"; d.style.top = (1 - P.y) * 100 + "%"; drawPanel(); dirty = true;
}
let lit = "";
function pads() {
  const a = P.parts[part];
  const state = Array.from({ length: 16 }, (_, i) => {
    let c = "", t = "";
    if (mode === "SEQUENCER") { const n = bar * 16 + i, s = a.steps[n]; if (s.on) c = "on"; if (n === cursor) c += " sel"; if (n === step) c = "now"; t = s.on ? noteName(s.note) + (s.gate > 96 ? " ~" : "") + (s.vel > 96 ? " !" : "") : ""; }
    else if (mode === "KEYBOARD") { const n = scaleNote(i); t = noteName(n); if (a.steps[cursor]?.note === n) c = "sel"; }
    else if (mode === "CHORD") t = chordName(i);
    else if (mode === "STEP JUMP") { const n = bar * 16 + i; t = `Step ${n + 1}`; if (a.steps[n].on) c = "on"; if (n === step) c = "now"; }
    else if (mode === "PATTERN SET") { const n = sets[bar * 16 + i]; t = `${String(n + 1).padStart(3, "0")} ${nameOf(n)}`; if (n === pat) c = "sel"; if (n === next) c += " on"; }
    else { const q = P.parts[i]; t = oscName(q.osc); if (i === part) c = "sel"; if (q.mute) c += " off"; if (step >= 0 && q.steps[step].on && !q.mute) c += " on"; }
    if (menu?.app === "steps") { const n = bar * 16 + i, q = P.parts[wasp303.part].steps[n]; return [q.on && (wasp303.kind ? q.vel > 96 : q.gate > 96) ? "on" : "", q.on ? noteName(q.note) : ""]; }
    return [c, t];
  });
  const key = JSON.stringify(state); if (key === lit) return; lit = key;
  state.forEach(([c, t], i) => { const e = $(`pad${i}`); e.className = c; e.lastChild.textContent = t; });
}
function frame(now) { if (animated()) dirty = true; if (dirty || now < splash + 100 || (info && now < info.until + 60)) { dirty = false; screen(now); pads(); } requestAnimationFrame(frame); }

function turn(k, v) {
  const [, name, lo, hi] = KNOBS.find(x => x[0] === k); v = clamp(Math.round(v), lo, hi); if (v === P.parts[part][k]) return;
  if (k === "oscEdit" && wasp303.on && wasp303.part === part) { k = "glide"; set(k, v); show("GLIDE", v); info.bar = v / 127; draw(); return; }
  if (rec && playing && step >= 0 && k !== "send") motion(k, v);
  set(k, v); show(name, k === "send" ? (v ? "ON" : "OFF") : v); info.bar = (v - lo) / (hi - lo); draw();
}
for (const [k, , lo, hi] of KNOBS) {
  const e = $(`kn-${k}`); let from = null;
  e.onpointerdown = ev => { if (k === "send") { turn(k, 1 - P.parts[part][k]); return; } e.setPointerCapture(ev.pointerId); from = [ev.clientY, ev.clientX, P.parts[part][k]]; };
  e.onpointermove = ev => { if (from) turn(k, from[2] + ((from[0] - ev.clientY) + (ev.clientX - from[1]) * 0.5) * (hi - lo) / 170); };
  e.onpointerup = e.onpointercancel = () => { from = null; };
  e.ondblclick = () => turn(k, newPart()[k]);
  e.onkeydown = ev => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[ev.key]; if (d) { ev.preventDefault(); turn(k, P.parts[part][k] + d); } };
  e.addEventListener("wheel", ev => { if (document.activeElement !== e) return; ev.preventDefault(); turn(k, P.parts[part][k] - Math.sign(ev.deltaY) * 2); }, { passive: false });
}
async function padDown(i) {
  if (!power) return;
  await audio();
  const record = (who, note, more) => { if (rec && playing && step >= 0) setStep(step, { on: 1, note, vel: 96, gate: 60, ...(more ? { more } : {}) }, who); };
  if (specialPad(i)) { draw(); return; }
  if (mode === "TRIGGER") { part = i; tell({ trig: [i, P.parts[i].acid ? 36 : 48, 100, 0.2] }); record(i, 48); }
  else if (mode === "MUTE") { set("mute", P.parts[i].mute ? 0 : 1, i); show(`Part ${i + 1}`, P.parts[i].mute ? "MUTE" : "ON"); }
  else if (mode === "KEYBOARD") { const n = scaleNote(i); tell({ trig: [part, n, 100, 8] }); record(part, stored(n)); if (!playing) setStep(cursor, { ...P.parts[part].steps[cursor], note: stored(n) }); }
  else if (mode === "CHORD") { const [n, ...more] = chordNotes(i).map(stored); tell({ trig: [part, chordNotes(i), 100, 8] }); record(part, n, more); if (!playing) setStep(cursor, { ...P.parts[part].steps[cursor], note: n, more }); show("Chord", chordName(i)); }
  else if (mode === "STEP JUMP") { tell({ jump: bar * 16 + i }); if (!playing) play(); }
  else if (mode === "PATTERN SET") { if (useShift()) { sets[bar * 16 + i] = pat; store("wasptribe.sets", JSON.stringify(sets)); show("PATTERN SET", `Pad ${i + 1}: ${pat + 1}`); } else goPattern(sets[bar * 16 + i]); }
  else if (useShift()) cursor = bar * 16 + i;
  else { const n = bar * 16 + i, s = P.parts[part].steps[n]; remember(); cursor = n; setStep(n, { ...s, on: s.on ? 0 : 1 }); }
  draw();
}
const fingers = new Set();
const padUp = () => { if (mode === "KEYBOARD" || mode === "CHORD") tell({ off: part }); if (mode === "STEP JUMP") tell({ jump: -1 }); };
for (let i = 0; i < 16; i++) { const e = $(`pad${i}`); e.onpointerdown = ev => { ev.preventDefault(); fingers.add(ev.pointerId); padDown(i); }; e.onclick = ev => { if (ev.detail === 0) { padDown(i); setTimeout(padUp, 200); } }; }
// a finger or the mouse may leave the pad before it lets go
for (const t of ["pointerup", "pointercancel"]) addEventListener(t, ev => { if (fingers.delete(ev.pointerId)) padUp(); });
const click = (id, f) => { $(id).onclick = () => { f(); draw(); }; };
MODES.forEach(m => click(`m-${idOf(m)}`, () => { if (mode === m && m === "KEYBOARD") { octave = octave >= 72 ? 24 : octave + 12; show("Oktave", noteName(octave)); } mode = m; }));
[0, 1, 2, 3].forEach(i => click(`bar${i}`, () => { bar = i; cursor = i * 16 + cursor % 16; }));
[0, 1, 2].forEach(i => click(`k${i}`, () => { if (useShift()) { const a = P.parts[part]; if (a.filter) { lastFilter[part] = a.filter; set("filter", 0); } else set("filter", lastFilter[part] || [1, 7, 12][i]); show("Filter", FILTER_TYPES[P.parts[part].filter].name); return; } set("filter", nextFilter(i, P.parts[part].filter)); show("Filter", FILTER_TYPES[P.parts[part].filter].name); }));
$("osc").onchange = e => { set("osc", +e.target.value); set("ampEg", +e.target.value > 500 ? 0 : 1); show(`OSC ${e.target.value}`, oscName(+e.target.value)); draw(); };
$("mod").onchange = e => { set("mod", +e.target.value); if (!P.parts[part].modDepth) set("modDepth", 60); show("Mod Type", MODS[+e.target.value].name); draw(); };
$("ifx").onchange = e => { const v = +e.target.value; if (v) set("ifx", v); set("ifxOn", v ? 1 : 0); show("IFX Type", v ? FX[v - 1].name : "OFF"); draw(); };
$("mfx").onchange = e => { set("mfx", +e.target.value, -1); show("MFX Type", MFX[P.mfx]); draw(); };
$("len").onchange = e => { set("bars", +e.target.value, -1); if (bar >= P.bars) { bar = 0; cursor %= 16; } draw(); };
for (const [id, a, b] of [["tempo", 20, 300], ["swing", -48, 48]]) $(id).onchange = e => { const v = clamp(Math.round(+e.target.value || P[id]), a, b); e.target.value = v; set(id, v, -1); draw(); };
const edit = f => { remember(); const s = { ...P.parts[part].steps[cursor], on: 1 }; f(s); setStep(cursor, s); };
click("ndn", () => edit(s => { s.note = clamp(s.note - 1, 0, 127); })); click("nup", () => edit(s => { s.note = clamp(s.note + 1, 0, 127); }));
click("acc", () => edit(s => { s.vel = s.vel > 96 ? 84 : 127; if (!P.parts[part].acid) set("acid", 1); })); click("tie", () => edit(s => { s.gate = s.gate > 96 ? 52 : 127; }));
click("a303", () => { remember(); acid(); show("WASP 303", `Linie ${++line}`); });
click("awave", () => { set("osc", P.parts[part].osc === 2 ? 1 : 2); show("WASP 303", oscName(P.parts[part].osc)); });
click("aacc", () => { accent = (accent + 1) % 4; show("Accent", accent); });
click("aifx", () => { tb = !tb; if (P.parts[part].acid) { set("ifx", 14); set("ifxOn", tb ? 1 : 0); } });
click("undo", () => { const q = undo.pop(); if (q) { const o = JSON.parse(q); if (o.at !== undefined && o.at !== pat) { pat = o.at; delete o.at; } loadPattern(q); delete P.at; tell({ load: P }); keep(); } });
click("demo", () => { remember(); demo(); tell({ load: P }); keep(); bar = 0; cursor = 0; });
click("clearpart", () => { remember(); P.parts[part].steps = Array.from({ length: 64 }, newStep); tell({ load: P }); keep(); show(`Part ${part + 1}`, "leer"); });
click("clearall", () => { remember(); const n = newPattern(); n.parts.forEach((q, i) => { q.osc = i < 9 ? 501 + i : [1, 19, 23, 31, 143, 176, 209][i - 9]; q.ampEg = i < 9 ? 0 : 1; }); P = n; tell({ load: P }); keep(); part = 0; });
async function play() { if (!power) return; await audio(); if (useShift()) { tell({ stop: 1 }); } playing = true; tell({ play: 1 }); draw(); }
function stop() { playing = false; rec = false; tell({ stop: 1 }); step = -1; draw(); }
$("play").onclick = play; $("stop").onclick = stop; click("rec", () => { rec = !rec; if (rec && !playing) play(); });
let taps = [];
click("tap", () => { if (menuTap()) return; const n = performance.now(); taps = taps.filter(t => n - t < 2500).slice(-4); taps.push(n); if (taps.length > 2) { set("tempo", clamp(Math.round(60000 * (taps.length - 1) / (n - taps[0])), 20, 300), -1); show("Tempo", P.tempo); } });

/* touchpad */
let holdFx = false, touching = false;
const fxOn = () => { if (!touchPlay()) set("mfxOn", touching || holdFx ? 1 : 0, -1); };
const move = (x, y) => { if (touchMove(clamp(x, 0, 1), clamp(y, 0, 1))) { draw(); return; } set("x", clamp(x, 0, 1), -1); set("y", clamp(y, 0, 1), -1); show(MFX[P.mfx], `X ${Math.round(P.x * 127)}  Y ${Math.round(P.y * 127)}`); draw(); };
const at = ev => { const r = $("touch").getBoundingClientRect(); move((ev.clientX - r.left) / r.width, 1 - (ev.clientY - r.top) / r.height); };
$("touch").onpointerdown = ev => { $("touch").setPointerCapture(ev.pointerId); touching = true; at(ev); fxOn(); audio(); };
$("touch").onpointermove = ev => { if (touching) at(ev); };
$("touch").onpointerup = $("touch").onpointercancel = () => { touching = false; fxOn(); };
$("touch").onkeydown = ev => { const d = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[ev.key]; if (d) { ev.preventDefault(); move(P.x + d[0], P.y + d[1]); } };
click("hold", () => { holdFx = !holdFx; pressed("hold", holdFx); fxOn(); });

/* samples */
const say = t => { $("msg").textContent = t; };
function addSamples(list) {
  for (const w of list) { const data = w.channels.length > 1 ? w.channels[0].map((v, i) => (v + w.channels[1][i]) / 2) : w.channels[0]; samples.set(w.slot, { slot: w.slot, name: cleanName(w.name), rate: w.rate, data }); tell({ sample: [w.slot, w.rate, data] }); }
  if (list.length) { set("osc", list[0].slot); set("ampEg", 0); set("acid", 0); }
  oscList(); draw();
}
$("wav").onchange = async ev => {
  const list = [], bad = [], taken = new Set(samples.keys());
  for (const f of ev.target.files) try { const slot = nextSlot(taken, 517); taken.add(slot); list.push({ slot, name: f.name.replace(/\.\w+$/, ""), ...await decode(f) }); } catch (e) { bad.push(`${f.name}: ${e.message}`); }
  ev.target.value = ""; addSamples(list); say(`${list.length} geladen${list.length ? `, Part ${part + 1} spielt ${cleanName(list[0].name)}` : ""}.${bad.length ? " " + bad.join(", ") : ""}`);
};

/* computer keyboard: 4 x 4 block, space plays */
const KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyA", "KeyS", "KeyD", "KeyF", "KeyZ", "KeyX", "KeyC", "KeyV"];
addEventListener("keydown", ev => { if (/INPUT|SELECT|BUTTON/.test(ev.target.tagName) || ev.repeat || ev.ctrlKey || ev.metaKey) return; if (ev.code === "Space") { ev.preventDefault(); playing ? stop() : play(); } const i = KEYS.indexOf(ev.code); if (i >= 0) padDown(i); });
addEventListener("keyup", ev => { if (KEYS.includes(ev.code)) padUp(); });

/* PANEL */
const hot = window.claude?.hot;
if (!loadPattern(hot?.data?.pattern ?? store("wasptribe.pattern2") ?? "")) { quiet = true; demo(); quiet = false; } else if (store("wasptribe.open") !== "0") edited.set(pat, P);
hot?.snapshot?.(() => ({ pattern: JSON.stringify(P) }));
oscList(); draw(); requestAnimationFrame(frame);
window.wasp = {
  get state() { return { power, volume, menu: menu && { list: menu.list, i: menu.i, app: menu.app }, pat, next, wasp303, playing, step, part, mode, cursor, audio: ctx?.state, worklet: !window.waspNode, pattern: P }; },
  add: addSamples, start: play, stop, lcd: $("lcd"), pads: () => lit,
};
}
