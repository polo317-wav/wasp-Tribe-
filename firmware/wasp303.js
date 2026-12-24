// WASP 303: der eigene Reiter im Menue. MODE ON macht aus OSC EDIT des 303-Parts Glide und spielt Slides und Accents;
// das macht firmware/wasp_303.s bei jeder Note, hier wird nur eingestellt. EDIT waehlt die Zeile, das Hauptrad aendert sie.
// TAP: NOTES, SLIDE, ACCENT und zurueck. Dort setzen die Pads, EDIT waehlt den Step, das Hauptrad seine Note. EXIT schliesst.
korg.app("WASP 303", "TOOLS");

const OSC_EDIT = 9;
const STEPS = 48;
const names = [0, 0, 0, 12, 3, 7, 10, 1, 12, 5];
const old = new Array(768);
let on = 0;
let part = 0;
let accent = 2;
let wave = 0;
let shown = 0;
let row = 0;
let page = 0;
let cur = 0;
let last = 36;
let held = 0;
let seed = 1;
let first = 1;
let nr = 0;
let job = -1;
let tie = 0;
let saw = 0;
let paint = 0;

function rnd(n) {
  seed = (seed * 1103 + 12345) & 0xFFFFFF;
  return (seed >> 8) % n;
}

// An den Teil in der Firmware, der die Noten spielt. OSC EDIT gehoert nur uns, wenn 303 an und der 303-Part gewaehlt ist
function setup() {
  korg.file.frame(old, 102, on + part * 2 + accent * 32);
  let want = on == 1 && korg.selectedPart == part ? 1 : 0;
  if (want != held) { held = want; korg.knobHold(OSC_EDIT, held); }
}

function slid(s) {
  return korg.seq.getOn(part, s) == 1 && korg.seq.getGate(part, s) > 96;
}

function hot(s) {
  return korg.seq.getOn(part, s) == 1 && korg.seq.getVelocity(part, s) > 119;
}

// Einen Step mit derselben Note neu schreiben: der Trigger folgt dann dem Slide davor. Akkorde bleiben, wie sie sind.
function renew(s, velocity) {
  if (korg.seq.getOn(part, s) == 0 || korg.seq.getNote(part, s, 1) >= 0) return;
  korg.seq.setStep(part, s, korg.seq.getNote(part, s, 0), velocity);
}

function after(s) {
  let end = korg.parts[part].lastStep;
  s += 1;
  if (end > 0 && s % 16 >= end) s = s - s % 16 + 16;
  return s >= korg.current.length * 16 ? 0 : s;
}

function setGlide(v) {
  if (v < 0) v = 0;
  if (v > 127) v = 127;
  if (shown == 0) korg.display.popups(1);
  korg.parts[part].glide = v;
  if (shown == 0) korg.display.popups(0);
}

// Wer Sound, Linie oder Slide nimmt, will die 303 hoeren. Glide braucht eine Stimme (MONO 1)
function start() {
  on = 1;
  if (korg.parts[part].voiceAssign != 0) korg.parts[part].voiceAssign = 0;
  if (korg.parts[part].glide == 0) setGlide(46);
  setup();
}

function sound() {
  korg.parts[part].sample = wave - 1;
  korg.parts[part].oscEdit = 0;
  korg.parts[part].filterType = 6;
  korg.parts[part].cutoff = 38;
  korg.parts[part].resonance = 98;
  korg.parts[part].egInt = 34;
  korg.parts[part].attack = 0;
  korg.parts[part].decay = 44;
  korg.parts[part].level = 100;
  start();
}

// Linie 0 ist, was vorher da war. Jede andere kommt aus ihrer Nummer, darum findet das Rad sie rueckwaerts wieder.
// Geschrieben wird sie von "frame" in Stuecken: mehr auf einmal erlaubt die Firmware einem Reiter nicht. Ein Dreh faengt von vorn an.
function line(d) {
  if (nr + d < 0 || nr + d > 999) return;
  if (nr == 0 && korg.read.patternBytes(old, -1, 0x800 + part * 0x330 + STEPS) == 0) return;
  nr += d;
  tie = 0;
  job = nr == 0 ? -1 : 0;
  if (nr == 0) korg.seq.writeSteps(old, part, 0);
}

function some() {
  let n = korg.current.length * 16;
  let base = 36 + korg.current.key;
  for (let j = 0; j < 8 && job < n; j += 1) {
    let s = job;
    // jeder Takt wiederholt den ersten, nur seine letzten vier Steps wechseln
    if (s % 16 == 0) seed = first + nr * 7919;
    if (s % 16 == 12) seed += s * 977;
    let play = rnd(100) < 72;
    let note = base + names[rnd(10)];
    let loud = rnd(100) < 30 ? 127 : 84;
    let slide = rnd(100) < 24;
    if (s % 16 == 0 || play || tie) {
      korg.seq.setStep(part, s, note, loud);
      korg.seq.setGate(part, s, slide ? 127 : 72);
      tie = slide;
    } else if (korg.seq.getOn(part, s) == 1) korg.seq.setStep(part, s, -1, 0);
    job += 1;
  }
  if (job < n) return;
  job = -1;
  if (tie) renew(0, korg.seq.getVelocity(part, 0));
}

function name(n) {
  let k = n % 12;
  let t = k < 5 ? k / 2 : (k + 1) / 2;
  let sharp = k < 5 ? k % 2 : (k + 1) % 2;
  if (t == 0) korg.display.text("C", 0, 57);
  if (t == 1) korg.display.text("D", 0, 57);
  if (t == 2) korg.display.text("E", 0, 57);
  if (t == 3) korg.display.text("F", 0, 57);
  if (t == 4) korg.display.text("G", 0, 57);
  if (t == 5) korg.display.text("A", 0, 57);
  if (t == 6) korg.display.text("B", 0, 57);
  if (sharp == 1) korg.display.text("#", 6, 57);
  korg.display.number(n / 12 - 1, 12, 57);
}

// Feld umkehren und Drehregler: firmware/wasp_menu.s
function inv(x, y, w, h) {
  korg.file.frame(old, 103, x + y * 128 + w * 8192 + h * 2097152);
}

function dial(x, y, v) {
  korg.file.frame(old, 104, x + y * 128 + v * 8192);
}

function drawSteps() {
  let bar = cur / 16;
  korg.display.textNumber("BAR ", bar + 1, 96, 1);
  inv(0, 0, 128, 9);
  korg.display.text("NOTE", 3, 11);
  korg.display.text("SLIDE", 41, 11);
  korg.display.text("ACCENT", 85, 11);
  if (page == 1) inv(0, 10, 30, 9);
  if (page == 2) inv(38, 10, 36, 9);
  if (page == 3) inv(82, 10, 42, 9);
  let low = 127;
  for (let i = 0; i < 16; i += 1) {
    let s = bar * 16 + i;
    if (korg.seq.getOn(part, s) == 1 && korg.seq.getNote(part, s, 0) < low) low = korg.seq.getNote(part, s, 0);
  }
  for (let i = 0; i < 16; i += 1) {
    let s = bar * 16 + i;
    let x = 1 + i * 8;
    if (korg.seq.getOn(part, s) == 1) {
      let y = korg.seq.getNote(part, s, 0) - low;
      if (y > 22) y = 22;
      y = 44 - y;
      korg.display.rect(x, y, 5, 3);
      if (slid(s)) korg.display.rect(x + 5, y + 1, 3, 1);
      if (hot(s)) korg.display.rect(x, 49, 5, 3);
    } else korg.display.rect(x + 2, 46, 1, 1);
    if (s == cur) korg.display.rect(x, 54, 5, 1);
  }
  if (korg.seq.getOn(part, cur) == 1) name(korg.seq.getNote(part, cur, 0));
  korg.display.text(page == 3 ? "TAP: BACK" : "TAP: NEXT", 73, 57);
}

// Sechs Kacheln, drei nebeneinander: EDIT geht durch, die gewaehlte hat einen vollen Titel
function draw() {
  korg.display.clear();
  korg.display.text("WASP 303", 2, 1);
  if (page > 0) { drawSteps(); return; }
  korg.display.textNumber("PART ", part + 1, 84, 1);
  inv(0, 0, 128, 9);
  korg.display.rect(42, 10, 1, 54);
  korg.display.rect(85, 10, 1, 54);
  korg.display.rect(0, 36, 128, 1);
  korg.display.text("MODE", 3, 11);
  korg.display.text(on == 1 ? "ON" : "OFF", 3, 24);
  korg.display.text("PART", 46, 11);
  korg.display.number(part + 1, 46, 24);
  korg.display.text("GLIDE", 89, 11);
  dial(88, 21, korg.parts[part].glide);
  korg.display.number(korg.parts[part].glide, 106, 25);
  korg.display.text("ACCENT", 3, 38);
  dial(3, 48, accent * 31);
  korg.display.number(accent, 22, 52);
  korg.display.text("SOUND", 46, 38);
  korg.display.text(wave == 0 ? "TURN" : wave == 1 ? "SAW" : "PULSE", 46, 51);
  korg.display.text("LINE", 89, 38);
  if (nr == 0) korg.display.text("NEW", 89, 51);
  else korg.display.number(nr, 89, 51);
  if (on == 1) inv(0, 21, 18, 13);
  inv(row % 3 * 43, 10 + row / 3 * 27, 42, 9);
}

function lights() {
  if (page == 0) return;
  let bar = cur / 16;
  for (let i = 0; i < 16; i += 1) {
    let s = bar * 16 + i;
    let lit = page == 1 ? s == cur : page == 2 ? slid(s) : hot(s);
    korg.led(korg.led.PAD_1_RED + i * 2, lit ? 255 : 0);
    korg.led(korg.led.PAD_1_BLUE + i * 2, lit == 0 && korg.seq.getOn(part, s) == 1 ? 255 : 0);
  }
}

function show() {
  paint = 1;
}

// Hoechstens eine Arbeit je Bild
korg.onEvent("frame", () => {
  if (saw == 1) { saw = 0; sound(); setup(); return; }
  if (job >= 0) { some(); if (paint == 0 || job % 16 != 8) return; }
  if (shown == 0 || paint == 0) return;
  if (paint == 1) { draw(); paint = 2; }
  else { lights(); paint = 0; }
});

function flip(to) {
  page = to;
  korg.padHold(page > 0 ? 1 : 0);
  korg.ledHold(page > 0 ? 1 : 0);
  if (cur >= korg.current.length * 16) cur = 0;
  show();
}

function tone(d) {
  if (korg.seq.getOn(part, cur) == 0 || korg.seq.getNote(part, cur, 1) >= 0) return;
  let n = korg.seq.getNote(part, cur, 0) + d;
  if (n < 0 || n > 127) return;
  last = n;
  korg.seq.setStep(part, cur, n, korg.seq.getVelocity(part, cur));
}

korg.onEvent("ready", () => {
  korg.display.popups(0);
  on = korg.store.get(0, 0);
  part = korg.store.get(1, 0);
  accent = korg.store.get(2, 2);
  setup();
});

korg.onEvent("open", () => {
  shown = 1;
  page = 0;
  row = 0;
  cur = 0;
  nr = 0;
  wave = 0;
  first = korg.millis() & 0xFFFFFF;
  korg.keyHold(korg.key.TAP, 1);
  if (on == 0 && korg.selectedPart < 16) part = korg.selectedPart;
  last = 36 + korg.current.key;
  show();
});

korg.onEvent("close", () => {
  shown = 0;
  korg.keyHold(korg.key.TAP, 0);
  if (page > 0) { korg.ledHold(0); korg.padHold(0); }
  page = 0;
  korg.store.set(0, on);
  korg.store.set(1, part);
  korg.store.set(2, accent);
  korg.store.save();
});

korg.onEvent("encoder", (index, delta) => {
  if (shown == 0 || index != 0) return;
  let d = delta > 0 ? 1 : -1;
  if (page > 0) { tone(d); show(); return; }
  if (row == 0) { if (d > 0) start(); else on = 0; }
  if (row == 1 && job < 0) { part = (part + d + 16) % 16; wave = 0; nr = 0; }
  if (row == 2) setGlide(korg.parts[part].glide + delta);
  if (row == 3) { accent += d; if (accent < 0) accent = 0; if (accent > 4) accent = 4; }
  if (row == 4) { wave += d; if (wave < 1) wave = 1; if (wave > 2) wave = 2; saw = 1; }
  if (row == 5) { line(d); if (nr > 0) start(); }
  setup();
  show();
});

korg.onEvent("buttonPress", (key) => {
  if (shown == 0) return;
  if (key == korg.key.TAP) { flip((page + 1) % 4); return; }
  let d = 0;
  if (key == korg.key.EDIT_RIGHT) d = 1;
  if (key == korg.key.EDIT_LEFT) d = -1;
  if (d == 0) return;
  let n = korg.current.length * 16;
  if (page > 0) cur = (cur + d + n) % n;
  else row = (row + d + 6) % 6;
  show();
});

korg.onEvent("pad", (index, down, velocity) => {
  if (page == 0 || down == 0) return;
  let s = cur / 16 * 16 + index;
  let same = s == cur;
  cur = s;
  if (korg.seq.getOn(part, s) == 0) {
    if (page == 1) { korg.seq.setStep(part, s, last, 84); korg.seq.setGate(part, s, 72); }
  } else if (page == 1) {
    // der erste Druck waehlt den Step, der zweite schaltet ihn aus
    if (same) korg.seq.setStep(part, s, -1, 0);
    else last = korg.seq.getNote(part, s, 0);
  } else if (page == 2) {
    korg.seq.setGate(part, s, slid(s) ? 72 : 127);
    let n = after(s);
    renew(n, korg.seq.getVelocity(part, n));
    start();
  } else {
    renew(s, hot(s) ? 90 : 127);
    if (on == 0) start();
  }
  show();
});

korg.onEvent("knob", (index, value) => {
  if (held == 1 && index == OSC_EDIT) { setGlide(value / 2); if (page == 0) show(); }
});

korg.onEvent("partChange", () => { setup(); });
korg.onEvent("patternChange", () => { nr = 0; job = -1; if (cur >= korg.current.length * 16) cur = 0; setup(); show(); });
