{
const { Engine, OSCS, FILTER_TYPES, MODS, MFX, nextFilter, newPart, newPattern, newStep, drumKit } = E;
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"], noteName = n => NOTE[n % 12] + (Math.floor(n / 12) - 1);
const samples = new Map(drumKit(48000).map(s => [s.slot, s]));
const oscName = slot => OSCS.find(o => o.slot === slot)?.name ?? samples.get(slot)?.name ?? "leer";
let P, part = 0, mode = "TRIGGER", bar = 0, cursor = 0, step = -1, playing = false, rec = false, octave = 48, info = null, splash = performance.now() + 1700, dirty = true;
let accent = 2, tb = true, line = 0;
const undo = [];

/* ---------- audio: a worklet, or a ScriptProcessor where the page may not load one */
let ctx = null, port = null, starting = null;
const tell = m => { if (port) port(m); };
function handle(engine, m) {
  if (m.load) engine.load(m.load); if (m.set) engine.set(...m.set); if (m.step) engine.setStep(...m.step); if (m.sample) engine.sample(...m.sample);
  if (m.trig) engine.trigger(...m.trig); if (m.off !== undefined) engine.release(m.off); if (m.play) engine.play(); if (m.stop) engine.stop();
}
const processor = `const E=(${engineModule})(),handle=${handle};registerProcessor("wasp",class extends AudioWorkletProcessor{constructor(o){super();this.e=new E.Engine(sampleRate,o.processorOptions.fx);this.e.report=m=>this.port.postMessage(m);this.port.onmessage=m=>handle(this.e,m.data)}process(i,o){this.e.process(o[0][0],o[0][1]);return true}})`;
function audio() {
  if (ctx) { if (ctx.state !== "running") ctx.resume(); return starting; }
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" });
  ctx.resume();
  starting = (async () => {
    const heard = m => { step = m.step; dirty = true; if (m.step >= 0 && rec === "wait") rec = true; };
    try {
      const url = URL.createObjectURL(new Blob([processor], { type: "text/javascript" }));
      await ctx.audioWorklet.addModule(url);
      const node = new AudioWorkletNode(ctx, "wasp", { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { fx: FILTERS } });
      node.port.onmessage = e => heard(e.data); node.connect(ctx.destination); port = m => node.port.postMessage(m);
    } catch {
      const engine = new Engine(ctx.sampleRate, FILTERS), node = ctx.createScriptProcessor(1024, 0, 2);
      engine.report = heard; node.onaudioprocess = e => engine.process(e.outputBuffer.getChannelData(0), e.outputBuffer.getChannelData(1));
      node.connect(ctx.destination); port = m => handle(engine, m); window.waspNode = node;
    }
    for (const s of samples.values()) tell({ sample: [s.slot, s.rate, s.data] });
    tell({ load: P });
  })();
  return starting;
}

/* ---------- state */
let saver = 0;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const keep = () => { clearTimeout(saver); saver = setTimeout(() => store("wasptribe.pattern", JSON.stringify(P)), 400); };
const remember = () => { undo.push(JSON.stringify(P)); if (undo.length > 40) undo.shift(); };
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
  put(0, 19, [0, 4, 8, 12], { level: 118, send: 0 }); put(1, 20, []); put(2, 24, [4, 12], { level: 116 }); put(3, 22, []);
  put(4, 25, [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15], { level: 66, pan: 14 }); put(5, 26, [2, 6, 10, 14], { level: 90, pan: -10 }); put(6, 28, [3, 11, 14], { level: 96, pan: 24 }); put(7, 31, [], { level: 60 });
  put(9, 422, [2, 6, 10, 14], { level: 118, ampEg: 1, decay: 34, filter: 3, cutoff: 46, reso: 40, egInt: 20, oscEdit: 50, send: 0 });
  P.parts[9].steps.forEach(s => { s.note = 36; });
  put(10, 34, [], { level: 60 }); put(11, 474, [0, 6], { level: 100, ampEg: 1, decay: 74, filter: 13, cutoff: 78, reso: 70, egInt: 18, oscEdit: 40, mod: 1, modSpeed: 14, modDepth: 40 });
  P.parts[11].steps.forEach((s, i) => { s.note = i % 16 ? 63 : 60; if (i >= 16 && i % 16 === 6) s.on = 0; });
  [[1, 20], [3, 22], [7, 31], [10, 34], [12, 438], [13, 433], [14, 466], [15, 30]].forEach(([i, o]) => { P.parts[i].osc = o; });
  let n = 7; const seeded = () => (n = n * 16807 % 2147483647) / 2147483647;
  acid(8, seeded); part = 8;
}
function loadPattern(text) {
  try { const q = JSON.parse(text); if (!Array.isArray(q.parts) || q.parts.length !== 16) return false;
    P = Object.assign(newPattern(), q); P.parts = q.parts.map(a => { const f = { ...newPart(), ...a }; f.steps = Array.from({ length: 64 }, (_, i) => ({ ...newStep(), ...(a.steps?.[i]) })); return f; }); return true;
  } catch { return false; }
}

/* ---------- display, 128 x 64 */
const lcd = $("lcd").getContext("2d"), dots = new Uint8Array(8192);
const text = (t, x, y, on = 1) => { for (const ch of String(t)) { const g = FONT[ch.charCodeAt(0) - 32] ?? FONT[31]; for (let c = 0; c < 5; c++) for (let r = 0; r < 7; r++) if (g[c] >> r & 1 && x + c < 128 && y + r < 64) dots[(y + r) * 128 + x + c] = on; x += 6; } };
const box = (x, y, w, h, on = 1) => { for (let j = Math.max(0, y); j < Math.min(64, y + h); j++) for (let i = Math.max(0, x); i < Math.min(128, x + w); i++) dots[j * 128 + i] = on; };
function screen(now) {
  dots.fill(0);
  const a = P.parts[part];
  if (now < splash) { for (let p = 0; p < 8; p++) for (let c = 0; c < 128; c++) { const b = parseInt(SPLASH.substr((p * 128 + c) * 2, 2), 16); for (let r = 0; r < 8; r++) dots[(p * 8 + r) * 128 + c] = b >> (7 - r) & 1; } }
  else if (info && now < info.until) {
    box(6, 10, 116, 44); box(8, 12, 112, 40, 0);
    text(info.title.slice(0, 18), 14, 18); text(info.value.slice(0, 18), 14, 32);
    if (info.bar !== undefined) box(14, 44, Math.round(info.bar * 100), 4);
  } else {
    box(0, 0, 128, 11); text(P.name.slice(0, 15), 3, 2, 0); text(P.tempo, 125 - String(P.tempo).length * 6, 2, 0);
    text(`Part:${String(part + 1).padStart(2, "0")}`, 3, 15); text(mode.slice(0, 9), 125 - mode.slice(0, 9).length * 6, 15);
    text(`OSC ${a.osc} ${oscName(a.osc)}`.slice(0, 20), 3, 26); text(`FLT ${FILTER_TYPES[a.filter].name}`, 3, 36);
    text(`IFX ${a.ifxOn && a.ifx ? FILTERS[a.ifx - 1].name : "OFF"}`, 3, 46);
    for (let i = 0; i < 16; i++) { const s = (step >= 0 ? step - step % 16 : bar * 16) + i, on = a.steps[s].on; box(3 + i * 8 - 2, 57, 6, on ? 6 : 2); if (s === step) box(1 + i * 8, 55, 6, 1); }
  }
  // DISPLAY INVERT is on by default: lit dots on dark. The start image comes with its own polarity, a set bit is a dark dot.
  if (now < splash) for (let i = 0; i < 8192; i++) dots[i] ^= 1;
  lcd.fillStyle = "#1a1503"; lcd.fillRect(0, 0, 512, 256); lcd.fillStyle = "#ffd400";
  for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (dots[y * 128 + x]) lcd.fillRect(x * 4, y * 4, 4, 4);
}

/* ---------- controls */
const KNOBS = [["cutoff", "Cutoff", 0, 127], ["reso", "Resonanz", 0, 127], ["egInt", "EG Int", -63, 63], ["decay", "Decay", 0, 127], ["attack", "Attack", 0, 127], ["oscEdit", "Osc Edit", 0, 127], ["ifxEdit", "IFX Edit", 0, 127],
  ["level", "Level", 0, 127], ["pan", "Pan", -63, 63], ["pitch", "Pitch", -63, 63], ["glide", "Glide", 0, 127], ["modSpeed", "Mod Speed", 0, 127], ["modDepth", "Mod Depth", 0, 127], ["send", "MFX Send", 0, 1]];
$("knobs").innerHTML = KNOBS.map(([k, n, a, b]) => `<div class="kn" id="kn-${k}" tabindex="0" role="slider" aria-label="${n}" aria-valuemin="${a}" aria-valuemax="${b}"><i></i><span>${n}</span><b></b></div>`).join("");
const MODES = ["TRIGGER", "SEQUENCER", "KEYBOARD", "MUTE"];
$("modes").innerHTML = MODES.map(m => `<button id="m-${m}">${{ TRIGGER: "Trigger", SEQUENCER: "Steps", KEYBOARD: "Tasten", MUTE: "Mute" }[m]}</button>`).join("");
$("bars").innerHTML = [0, 1, 2, 3].map(i => `<button id="bar${i}" aria-label="Takt ${i + 1}">${i + 1}</button>`).join("");
$("pads").innerHTML = Array.from({ length: 16 }, (_, i) => `<button id="pad${i}"><span>${i + 1}</span><small></small></button>`).join("");
$("mod").innerHTML = MODS.map((m, i) => `<option value="${i}">${m.name}</option>`).join("");
$("mfx").innerHTML = MFX.map((m, i) => `<option value="${i}">${m}</option>`).join("");
$("ifx").innerHTML = `<option value="0">OFF</option>` + ["LPF", "HPF", "BPF", "ACID"].map(g => `<optgroup label="${g}">${FILTERS.map((f, i) => f.group === g ? `<option value="${i + 1}">${f.name}</option>` : "").join("")}</optgroup>`).join("");
function oscList() {
  const s = $("osc"); s.textContent = "";
  const add = (label, list) => { const g = document.createElement("optgroup"); g.label = label; for (const [v, n] of list) { const o = document.createElement("option"); o.value = v; o.textContent = `${v} ${n}`; g.append(o); } s.append(g); };
  add("Oszillatoren", OSCS.slice(0, 4).map(o => [o.slot, o.name])); add("Samples", [...samples.values()].sort((a, b) => a.slot - b.slot).map(o => [o.slot, o.name])); add("Hacktribe-Oszillatoren", OSCS.slice(4).map(o => [o.slot, o.name]));
}
const pressed = (id, on) => $(id).setAttribute("aria-pressed", on ? "true" : "false");
function draw() {
  const a = P.parts[part];
  for (const [k, , lo, hi] of KNOBS) { const e = $(`kn-${k}`); e.style.setProperty("--v", (a[k] - lo) / (hi - lo)); e.lastChild.textContent = k === "send" ? (a[k] ? "an" : "aus") : a[k]; e.setAttribute("aria-valuenow", a[k]); }
  $("osc").value = a.osc; $("mod").value = a.mod; $("ifx").value = a.ifxOn ? a.ifx : 0; $("mfx").value = P.mfx; $("len").value = P.bars;
  for (const id of ["tempo", "swing"]) if (document.activeElement !== $(id)) $(id).value = P[id];
  const fam = a.filter ? (a.filter <= 6 ? 0 : a.filter <= 11 ? 1 : 2) : -1; [0, 1, 2].forEach(i => pressed(`k${i}`, i === fam));
  MODES.forEach(m => pressed(`m-${m}`, m === mode)); [0, 1, 2, 3].forEach(i => { pressed(`bar${i}`, i === bar); $(`bar${i}`).disabled = i >= P.bars; $(`bar${i}`).style.opacity = i >= P.bars ? 0.35 : 1; });
  const s = a.steps[cursor]; $("stepedit").style.display = mode === "SEQUENCER" ? "" : "none";
  $("stepname").textContent = `Step ${cursor + 1}`; $("note").textContent = noteName(s.note); pressed("acc", s.vel > 96); pressed("tie", s.gate > 96);
  $("awave").textContent = a.osc === 2 ? "SQUARE" : "SAW"; $("aacc").textContent = `Accent ${accent}`; $("aifx").textContent = tb ? "TB Acid an" : "TB Acid aus"; pressed("aifx", tb);
  pressed("rec", rec); $("play").classList.toggle("go", playing); $("undo").disabled = !undo.length;
  const d = $("touch").firstChild; d.style.left = P.x * 100 + "%"; d.style.top = (1 - P.y) * 100 + "%"; dirty = true;
}
let lit = "";
function pads() {
  const a = P.parts[part];
  const state = Array.from({ length: 16 }, (_, i) => {
    let c = "", t = "";
    if (mode === "SEQUENCER") { const n = bar * 16 + i, s = a.steps[n]; if (s.on) c = "on"; if (n === cursor) c += " sel"; if (n === step) c = "now"; t = s.on ? noteName(s.note) + (s.gate > 96 ? " ~" : "") + (s.vel > 96 ? " !" : "") : ""; }
    else if (mode === "KEYBOARD") { t = noteName(octave + i); if (a.steps[cursor]?.note === octave + i) c = "sel"; }
    else { const q = P.parts[i]; t = oscName(q.osc); if (i === part) c = "sel"; if (q.mute) c += " off"; if (step >= 0 && q.steps[step].on && !q.mute) c += " on"; }
    return [c, t];
  });
  const key = JSON.stringify(state); if (key === lit) return; lit = key;
  state.forEach(([c, t], i) => { const e = $(`pad${i}`); e.className = c; e.lastChild.textContent = t; });
}
function frame(now) { if (dirty || now < splash + 100 || (info && now < info.until + 60)) { dirty = false; screen(now); pads(); } requestAnimationFrame(frame); }

function turn(k, v) {
  const [, name, lo, hi] = KNOBS.find(x => x[0] === k); v = clamp(Math.round(v), lo, hi); if (v === P.parts[part][k]) return;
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
  await audio();
  const record = (who, note) => { if (rec && playing && step >= 0) setStep(step, { on: 1, note, vel: 96, gate: 60 }, who); };
  if (mode === "TRIGGER") { part = i; tell({ trig: [i, P.parts[i].osc >= 19 && P.parts[i].osc < 422 ? 48 : P.parts[i].acid ? 36 : 48, 100, 0.2] }); record(i, 48); }
  else if (mode === "MUTE") { set("mute", P.parts[i].mute ? 0 : 1, i); show(`Part ${i + 1}`, P.parts[i].mute ? "MUTE" : "ON"); }
  else if (mode === "KEYBOARD") { const n = octave + i; tell({ trig: [part, n, 100, 8] }); record(part, n); if (!playing) setStep(cursor, { ...P.parts[part].steps[cursor], note: n }); }
  else { const n = bar * 16 + i, s = P.parts[part].steps[n]; remember(); cursor = n; setStep(n, { ...s, on: s.on ? 0 : 1 }); }
  draw();
}
const padUp = () => { if (mode === "KEYBOARD") tell({ off: part }); };
for (let i = 0; i < 16; i++) { const e = $(`pad${i}`); e.onpointerdown = ev => { ev.preventDefault(); padDown(i); }; e.onpointerup = e.onpointercancel = padUp; e.onclick = ev => { if (ev.detail === 0) { padDown(i); setTimeout(padUp, 200); } }; }
const click = (id, f) => { $(id).onclick = () => { f(); draw(); }; };
MODES.forEach(m => click(`m-${m}`, () => { if (mode === m && m === "KEYBOARD") { octave = octave >= 72 ? 24 : octave + 12; show("Oktave", noteName(octave)); } mode = m; }));
[0, 1, 2, 3].forEach(i => click(`bar${i}`, () => { bar = i; cursor = i * 16 + cursor % 16; }));
[0, 1, 2].forEach(i => click(`k${i}`, () => { set("filter", nextFilter(i, P.parts[part].filter)); show("Filter", FILTER_TYPES[P.parts[part].filter].name); }));
$("osc").onchange = e => { set("osc", +e.target.value); set("ampEg", +e.target.value >= 19 && +e.target.value < 422 || +e.target.value > 500 ? 0 : 1); show(`OSC ${e.target.value}`, oscName(+e.target.value)); draw(); };
$("mod").onchange = e => { set("mod", +e.target.value); if (!P.parts[part].modDepth) set("modDepth", 60); show("Mod Type", MODS[+e.target.value].name); draw(); };
$("ifx").onchange = e => { const v = +e.target.value; if (v) set("ifx", v); set("ifxOn", v ? 1 : 0); show("IFX Type", v ? FILTERS[v - 1].name : "OFF"); draw(); };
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
click("undo", () => { const q = undo.pop(); if (q) { loadPattern(q); tell({ load: P }); keep(); } });
click("demo", () => { remember(); demo(); tell({ load: P }); keep(); bar = 0; cursor = 0; });
click("clearpart", () => { remember(); P.parts[part].steps = Array.from({ length: 64 }, newStep); tell({ load: P }); keep(); show(`Part ${part + 1}`, "leer"); });
click("clearall", () => { remember(); const n = newPattern(); n.parts.forEach((q, i) => { q.osc = i < 9 ? 19 + i : [1, 422, 426, 434, 466, 474, 482][i - 9]; q.ampEg = i < 9 ? 0 : 1; }); P = n; tell({ load: P }); keep(); part = 0; });
async function play() { await audio(); playing = true; tell({ play: 1 }); draw(); }
function stop() { playing = false; rec = false; tell({ stop: 1 }); step = -1; draw(); }
$("play").onclick = play; $("stop").onclick = stop; click("rec", () => { rec = !rec; if (rec && !playing) play(); });
let taps = [];
click("tap", () => { const n = performance.now(); taps = taps.filter(t => n - t < 2500).slice(-4); taps.push(n); if (taps.length > 2) { set("tempo", clamp(Math.round(60000 * (taps.length - 1) / (n - taps[0])), 20, 300), -1); show("Tempo", P.tempo); } });

/* touchpad */
let holdFx = false, touching = false;
const fxOn = () => set("mfxOn", touching || holdFx ? 1 : 0, -1);
const move = (x, y) => { set("x", clamp(x, 0, 1), -1); set("y", clamp(y, 0, 1), -1); show(MFX[P.mfx], `X ${Math.round(P.x * 127)}  Y ${Math.round(P.y * 127)}`); draw(); };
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
  for (const f of ev.target.files) try { const slot = nextSlot(taken, 35); taken.add(slot); list.push({ slot, name: f.name.replace(/\.\w+$/, ""), ...await decode(f) }); } catch (e) { bad.push(`${f.name}: ${e.message}`); }
  ev.target.value = ""; addSamples(list); say(`${list.length} geladen${list.length ? `, Part ${part + 1} spielt ${cleanName(list[0].name)}` : ""}.${bad.length ? " " + bad.join(", ") : ""}`);
};

/* computer keyboard: 4 x 4 block, space plays */
const KEYS = ["Digit1", "Digit2", "Digit3", "Digit4", "KeyQ", "KeyW", "KeyE", "KeyR", "KeyA", "KeyS", "KeyD", "KeyF", "KeyZ", "KeyX", "KeyC", "KeyV"];
addEventListener("keydown", ev => { if (/INPUT|SELECT|BUTTON/.test(ev.target.tagName) || ev.repeat || ev.ctrlKey || ev.metaKey) return; if (ev.code === "Space") { ev.preventDefault(); playing ? stop() : play(); } const i = KEYS.indexOf(ev.code); if (i >= 0) padDown(i); });
addEventListener("keyup", ev => { if (KEYS.includes(ev.code)) padUp(); });

const hot = window.claude?.hot;
if (!loadPattern(hot?.data?.pattern ?? store("wasptribe.pattern") ?? "")) demo();
hot?.snapshot?.(() => ({ pattern: JSON.stringify(P) }));
oscList(); draw(); requestAnimationFrame(frame);
window.wasp = {
  get state() { return { playing, step, part, mode, cursor, audio: ctx?.state, worklet: !window.waspNode, pattern: P }; },
  add: addSamples, start: play, stop, lcd: $("lcd"), pads: () => lit,
};
}
