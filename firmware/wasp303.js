// WASP 303: der eigene Reiter im Menue. MODE ON macht aus OSC EDIT des 303-Parts Glide und spielt Slides und Accents;
// das macht firmware/wasp_303.s bei jeder Note, hier wird nur eingestellt. Das Hauptrad waehlt die Kachel, MENU nimmt sie, dann aendert das Rad
// ihren Wert, MENU noch einmal laesst sie los. EDIT < und > blaettern, TAP auch.
// TAP: FX, NOTES, SLIDE, ACCENT und zurueck. FX: der eigene Effekt der 303 hinter dem Insert-Effekt (nach dem Einschalten immer aus), und der
// Cutoff, der von Note zu Note wandert. Auf den Stepseiten setzen die Pads, das Hauptrad waehlt den Step, nach MENU seine Note. EXIT schliesst.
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
let val = 0;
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
let kind = 0;
let amount = 6;
let tint = 64;
let loud = 7;
let sweep = 0;
let span = 16;
let stray = 0;
let load = 0;
let cell = 0;
let pick = -1;
let hush = 0;
let tap = 0;
let turned = 0;
let spot = -1;
let home = -1;
let nrs = 0;
let alive = 0;
// Stand vor der letzten Aenderung, fuer Zurueck
const was = new Array(28);
// ein Step vor dem letzten Griff an ein Pad, und der Step dahinter: SLIDE stellt auch dessen Trigger
const one = new Array(12);
const two = new Array(12);

function rnd(n) {
  seed = (seed * 1103 + 12345) & 0xFFFFFF;
  return (seed >> 8) % n;
}

// An den Teil in der Firmware, der die Noten spielt. OSC EDIT gehoert nur uns, wenn 303 an und der 303-Part gewaehlt ist
function setup() {
  korg.file.frame(old, 102, on + part * 2 + accent * 32);
  let want = on == 1 && korg.selectedPart == part ? 1 : 0;
  held = want;
  korg.knobHold(OSC_EDIT, held);                         // jedes Mal: nach TAP + STOP zweimal haelt sie ihn nicht mehr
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
  if (nr == 0) home = part;                              // zu diesem Part gehoeren die alten Steps
  nr += d;
  nrs = nr;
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

// Das Wertefenster der Firmware zu, sobald hier jemand weiterarbeitet
function shut() {
  korg.file.frame(old, 105, 0);
}

// Ein Byte in den Zustand der Maschinenroutine: 0 Baustein, 1 bis 9 seine Werte, 16 bis 18 der wandernde Cutoff, 255 laden
function put(place, v) {
  korg.file.frame(old, 106, place + v * 256);
}

function wander() {
  put(16, sweep);
  put(17, span);
  put(18, stray);
}

function unit(k) {
  return k == 0 ? 0 : k == 1 ? 16 : k == 2 ? 5 : k == 3 ? 6 : 10;
}

// Hinter dem Ringmodulator und hinter Presets mit zwei Stufen geht nichts (w3_fits)
function fits(k) {
  return korg.file.frame(old, 105, part + 1 + unit(k) * 16);
}

function among(a, b) {
  return kind >= a && kind <= b;
}

// 1 DRIVE, 2 LOUD, 3 EQ, 4 bis 6 LPF, HPF, BPF: nur Bausteine, die fertige Presets auf dieser Stufe haben.
// Werte im Bereich, den Korgs eigene Effekte auf dieser Stufe haben
function effect() {
  for (let i = 1; i < 16; i += 1) put(i, 255);
  put(0, unit(kind));
  if (kind == 1) { put(1, 27 + amount * 10); put(2, (41 - amount * 3) * (3 + loud) / 10); }
  if (kind == 2) { put(3, 48 - amount); put(7, amount * 127 / 10); put(8, 50 + amount + loud * 2); }
  if (kind == 3) { put(1, 57 + loud * 7); put(6, 36 + amount); put(9, 26 + tint / 6); }
  if (among(4, 6)) { put(1, 100); put(2, kind == 4 ? 2 : 9 - kind); put(3, tint); put(4, amount * 10); }
  put(255, 0);
}

// Acht Kacheln, vier nebeneinander: EDIT geht durch, die gewaehlte hat einen vollen Titel
function grid() {
  korg.display.textNumber("PART ", part + 1, 84, 1);
  inv(0, 0, 128, 9);
  for (let i = 1; i < 4; i += 1) korg.display.rect(i * 32, 10, 1, 54);
  korg.display.rect(0, 36, 128, 1);
}

function round(i, v, most) {
  let x = i % 4 * 32 + 1;
  let y = i / 4 * 27 + 21;
  dial(x, y, v * 127 / most);
  korg.display.number(v, x + 14, y + 4);
}

// IFX 2 ist unser Effekt hinter dem Insert-Effekt, IFX 1 der Insert-Effekt des Parts, wie am Rad IFX TYPE
function fxName(x, y) {
  if (fits(kind) == 0) { korg.display.text("---", x + 2, y); return; }
  korg.display.text(kind == 0 ? "OFF" : kind == 1 ? "DRIVE" : kind == 2 ? "LOUD" : kind == 3 ? "EQ" : kind == 4 ? "LPF" : kind == 5 ? "HPF" : "BPF", x, y);
}

function drawIfx() {
  korg.display.text("IFX 1", 98, 38);
  if (korg.parts[part].ifxOn == 1) korg.display.number(korg.parts[part].ifxType + 1, 99, 51);
  else korg.display.text("OFF", 99, 51);
}

function mark(i) {
  inv(i % 4 * 32 + (i % 4 > 0 ? 1 : 0), 10 + i / 4 * 27, i % 4 > 0 ? 31 : 32, val ? 26 : 9);
}

function drawFx() {
  korg.display.text("FX", 60, 1);
  grid();
  korg.display.text("IFX 2", 1, 11);
  fxName(1, 24);
  korg.display.text(kind == 3 ? "BASS" : among(4, 6) ? "RESO" : "AMT", 35, 11);
  round(1, amount, 10);
  korg.display.text(kind == 3 ? "HIGH" : among(4, 6) ? "FREQ" : "TONE", 66, 11);
  if (kind < 3) korg.display.text("---", 67, 24);
  else round(2, tint, 127);
  korg.display.text("VOL", 99, 11);
  if (among(4, 6)) korg.display.text("---", 99, 24);
  else round(3, loud, 10);
  korg.display.text("SWEEP", 1, 38);
  round(4, sweep, 10);
  korg.display.text("TIME", 35, 38);
  korg.display.number(span, 35, 51);
  korg.display.text("RAND", 66, 38);
  round(6, stray, 10);
  drawIfx();
  mark(cell);
}

function drawSteps() {
  let bar = cur / 16;
  korg.display.textNumber("PART ", part + 1, 53, 1);
  korg.display.textNumber("BAR ", bar + 1, 97, 1);
  inv(0, 0, 128, 9);
  korg.display.text("NOTE", 3, 11);
  korg.display.text("SLIDE", 41, 11);
  korg.display.text("ACCENT", 85, 11);
  if (page == 2) inv(0, 10, 30, 9);
  if (page == 3) inv(38, 10, 36, 9);
  if (page == 4) inv(82, 10, 42, 9);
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
  if (val) inv(0, 56, 30, 8);
  korg.display.number(page + 1, 109, 57);
  korg.display.text("/5", 115, 57);
}

function draw() {
  korg.display.clear();
  korg.display.text("WASP 303", 2, 1);
  if (page == 1) { drawFx(); return; }
  if (page > 1) { drawSteps(); return; }
  korg.display.text(on == 1 ? "ON" : "OFF", 60, 1);
  grid();
  korg.display.text("MODE", 2, 11);
  korg.display.text(on == 1 ? "ON" : "OFF", 3, 24);
  korg.display.text("PART", 35, 11);
  korg.display.number(part + 1, 35, 24);
  korg.display.text("GLIDE", 66, 11);
  round(2, korg.parts[part].glide, 127);
  korg.display.text("ACC", 99, 11);
  round(3, accent, 4);
  korg.display.text("SOUND", 1, 38);
  korg.display.text(wave == 0 ? "TURN" : wave == 1 ? "SAW" : "PULSE", 1, 51);
  korg.display.text("LINE", 35, 38);
  if (nr == 0) korg.display.text("NEW", 35, 51);
  else korg.display.number(nr, 35, 51);
  korg.display.text("FX", 67, 38);
  korg.display.text("MENU", 67, 51);
  korg.display.text("IFX 2", 98, 38);
  fxName(98, 51);
  if (on == 1) inv(0, 21, 18, 13);
  mark(row);
}

// TAP kurz: naechste Seite. TAP halten: Hilfe, und das Rad nimmt dabei die letzte Aenderung zurueck
function assist() {
  korg.display.clear();
  korg.display.text("HILFE", 2, 1);
  inv(0, 0, 128, 9);
  korg.display.text(page == 0 ? "LINE WUERFELT NOTEN" : page == 1 ? "IFX 2 HINTER IFX 1" : page == 2 ? "PAD: STEP AN, AUS" : page == 3 ? "PAD: SLIDE" : "PAD: ACCENT", 3, 12);
  korg.display.text("RAD: AUSWAHL", 3, 22);
  korg.display.text("MENU, RAD: WERT", 3, 32);
  korg.display.text("EDIT < >: SEITE", 3, 42);
  korg.display.text("TAP+RAD: ZURUECK", 3, 51);
}

function note(s) {
  return korg.seq.getOn(part, s) == 1 ? korg.seq.getNote(part, s, 0) : -1;
}

// Ein neuer Griff an ein Feld merkt sich vorher alles; wer am selben Feld weiterdreht, aendert daran nichts
function remember(place) {
  if (place == spot && place != 99 && korg.millis() - turned < 2000) { turned = korg.millis(); return; }
  spot = place;
  turned = korg.millis();
  was[0] = on;
  was[1] = part;
  was[2] = accent;
  was[3] = wave;
  was[4] = nr;
  was[5] = kind;
  was[6] = amount;
  was[7] = tint;
  was[8] = loud;
  was[9] = sweep;
  was[10] = span;
  was[11] = stray;
  was[12] = cur;
  was[13] = note(cur);
  was[14] = korg.parts[part].glide;
  was[15] = korg.parts[part].ifxOn;
  was[16] = korg.parts[part].ifxType;
  was[17] = korg.parts[part].sample;
  was[18] = korg.parts[part].oscEdit;
  was[19] = korg.parts[part].filterType;
  was[20] = korg.parts[part].cutoff;
  was[21] = korg.parts[part].resonance;
  was[22] = korg.parts[part].egInt;
  was[23] = korg.parts[part].attack;
  was[24] = korg.parts[part].decay;
  was[25] = korg.parts[part].level;
  was[26] = korg.parts[part].voiceAssign;
}

function backSound() {
  korg.parts[part].sample = was[17];
  korg.parts[part].oscEdit = was[18];
  korg.parts[part].filterType = was[19];
  korg.parts[part].cutoff = was[20];
  korg.parts[part].resonance = was[21];
  korg.parts[part].egInt = was[22];
  korg.parts[part].attack = was[23];
  korg.parts[part].decay = was[24];
  korg.parts[part].level = was[25];
}

function restore() {
  if (spot < 0 || job >= 0) return;
  let place = spot;
  spot = -1;
  part = was[1];
  nr = part == home ? nrs : 0;
  if (place == 99) {
    korg.seq.writeSteps(one, part, was[12]);
    korg.seq.writeSteps(two, part, after(was[12]));
    pick = -1;
    on = was[0];
    korg.parts[part].voiceAssign = was[26];
    korg.parts[part].glide = was[14];
    setup();
    return;
  }
  if (place > 99) {
    if (was[13] >= 0 && korg.seq.getOn(part, was[12]) == 1) korg.seq.setStep(part, was[12], was[13], korg.seq.getVelocity(part, was[12]));
    return;
  }
  if (place == 5) { line(was[4] - nr); }
  on = was[0];
  accent = was[2];
  if (place == 4) { wave = was[3]; backSound(); }
  kind = was[5];
  amount = was[6];
  tint = was[7];
  loud = was[8];
  sweep = was[9];
  span = was[10];
  stray = was[11];
  korg.parts[part].voiceAssign = was[26];
  korg.parts[part].glide = was[14];
  if (korg.parts[part].ifxType != was[16]) korg.parts[part].ifxType = was[16];
  if (korg.parts[part].ifxOn != was[15]) korg.parts[part].ifxOn = was[15];
  wander();
  setup();
  load = 6;
  hush = 5;
}

function lights() {
  if (page < 2) return;
  let bar = cur / 16;
  for (let i = 0; i < 16; i += 1) {
    let s = bar * 16 + i;
    let lit = page == 2 ? s == cur : page == 3 ? slid(s) : hot(s);
    korg.led(korg.led.PAD_1_RED + i * 2, lit ? 255 : 0);
    korg.led(korg.led.PAD_1_BLUE + i * 2, lit == 0 && korg.seq.getOn(part, s) == 1 ? 255 : 0);
  }
}

function show() {
  paint = 1;
}

// Hoechstens eine Arbeit je Bild
korg.onEvent("frame", () => {
  if (load > 0) { load -= 1; if (load == 0) { effect(); return; } }
  if (saw == 1) { saw = 0; sound(); setup(); hush = 5; return; }
  if (hush > 0) { hush -= 1; shut(); }
  if (tap > 0 && tap < 14) { tap += 1; if (tap == 14) { assist(); return; } }
  if (tap == 14) return;
  if (job >= 0) { some(); if (paint == 0 || job % 16 != 8) return; }
  if (shown == 0 || paint == 0) return;
  if (paint == 1) { draw(); paint = 2; }
  else { lights(); paint = 0; }
});

function flip(to) {
  page = to;
  val = 0;
  pick = -1;
  korg.padHold(page > 1 ? 1 : 0);
  korg.ledHold(page > 1 ? 1 : 0);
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

// Wer mitten im Schreiben schliesst, bekommt die Line trotzdem ganz: "frame" kommt nur bei offener Seite. Part und Pattern sind dann noch
// dieselben: ein anderes Pattern setzt job zurueck. War die Seite ausgeschaltet (TAP + STOP), weiss sie das nicht mehr und laesst den Rest.
function finish() {
  let t = korg.millis();
  if (t - alive > 1000) job = -1;
  alive = t;
  if (shown == 0 && job >= 0) some();
}

korg.onEvent("ready", () => {
  korg.display.popups(0);
  on = korg.store.get(0, 0);
  part = korg.store.get(1, 0);
  accent = korg.store.get(2, 2);
  sweep = korg.store.get(3, 0);
  span = korg.store.get(4, 16);
  stray = korg.store.get(5, 0);
  wander();
  setup();
  korg.every(40, finish);
});

korg.onEvent("open", () => {
  shown = 1;
  for (let k = 10; k < 34; k += 1) if (k < 12 || k == 15 || k == 16 || k > 17) korg.passKeys(k, 1);   // SHIFT, PART, die Pad-Modi, Filtertasten und Takte bleiben bedienbar
  row = 0;
  cur = 0;
  tap = 0;
  spot = -1;
  flip(0);
  held = 0;
  setup();
  wave = 0;
  if (job < 0) { nr = 0; home = -1; first = korg.millis() & 0xFFFFFF; }   // sonst schreibt die letzte Line noch
  korg.keyHold(korg.key.TAP, 1);
  if (on == 0 && job < 0 && korg.selectedPart < 16) part = korg.selectedPart;
  last = 36 + korg.current.key;
  show();
});

korg.onEvent("close", () => {
  shown = 0;
  if (load > 0) { load = 0; effect(); }
  korg.keyHold(korg.key.TAP, 0);
  if (page > 1) { korg.ledHold(0); korg.padHold(0); }
  page = 0;
  korg.store.set(0, on);
  korg.store.set(1, part);
  korg.store.set(2, accent);
  korg.store.set(3, sweep);
  korg.store.set(4, span);
  korg.store.set(5, stray);
  korg.store.save();
});

// 0 ist IFX aus, darueber die Nummern wie am Rad IFX TYPE. Das Fenster der Firmware zeigt den Namen
function turnIfx(d) {
  let t = korg.parts[part].ifxOn == 1 ? korg.parts[part].ifxType + 1 + d : d > 0 ? korg.parts[part].ifxType + 1 : 0;
  if (t < 1) korg.parts[part].ifxOn = 0;
  else if (t <= 100) {
    korg.parts[part].ifxOn = 1;
    korg.display.popups(1);
    korg.parts[part].ifxType = t - 1;
    korg.display.popups(0);
  }
}

function to(v, d, most) {
  v += d;
  return v < 0 ? 0 : v > most ? most : v;
}

// Der Effekt sitzt hinter dem Insert-Effekt des Parts und braucht ihn eingeschaltet
function turnKind(d) {
  let k = kind + d;
  while (k > 0 && k < 7 && fits(k) == 0) k += d;
  if (k < 0 || k > 6) return;
  kind = k;
  if (kind > 0) { if (korg.parts[part].ifxOn == 0) korg.parts[part].ifxOn = 1; if (on == 0) start(); }
  load = 6;
}

function fxTurn(d) {
  if (cell == 7) { turnIfx(d); return; }
  if (cell > 3) {
    if (cell == 4) sweep = to(sweep, d, 10);
    if (cell == 5) { if (d > 0 && span < 64) span *= 2; if (d < 0 && span > 4) span = span / 2; }
    if (cell == 6) stray = to(stray, d, 10);
    wander();
    if (on == 0) start();
    return;
  }
  if (cell == 0) { turnKind(d); return; }
  if (cell == 1) amount = to(amount, d, 10);
  if (cell == 2) tint = to(tint, d * 4, 127);
  if (cell == 3) loud = to(loud, d, 10);
  load = 6;
}

function scroll(d) {
  let n = korg.current.length * 16;
  if (page == 1) cell = (cell + d + 8) % 8;
  else if (page > 1) { cur = (cur + d + n) % n; pick = -1; }
  else row = (row + d + 8) % 8;
}

korg.onEvent("encoder", (index, delta) => {
  if (shown == 0 || index != 0) return;
  let d = delta > 0 ? 1 : -1;
  shut();
  if (tap > 0) { tap = 15; restore(); show(); return; }
  if (val == 0) { scroll(d); show(); return; }
  remember(page == 1 ? 20 + cell : page > 1 ? 100 + cur : row);
  if (page == 1) { fxTurn(d); setup(); show(); return; }
  if (page > 1) { tone(d); show(); return; }
  if (row == 0) { if (d > 0) start(); else on = 0; }
  if (row == 1 && job < 0) { part = (part + d + 16) % 16; wave = 0; nr = part == home ? nrs : 0; }
  if (row == 2) setGlide(korg.parts[part].glide + delta);
  if (row == 3) { accent += d; if (accent < 0) accent = 0; if (accent > 4) accent = 4; }
  if (row == 4) { wave += d; if (wave < 1) wave = 1; if (wave > 2) wave = 2; saw = 1; }
  if (row == 5) { line(d); if (nr > 0) start(); }
  if (row == 7) turnKind(d);
  setup();
  show();
});

korg.onEvent("buttonPress", (key) => {
  if (shown == 0) return;
  shut();
  if (key == korg.key.TAP) { tap = 1; return; }
  if (key == korg.key.EDIT_RIGHT) flip((page + 1) % 5);
  if (key == korg.key.EDIT_LEFT) flip((page + 4) % 5);
  if (key != korg.key.MENU) return;
  if (page == 0 && row == 6) flip(1);
  else val = 1 - val;
  show();
});

korg.onEvent("buttonRelease", (key) => {
  if (key != korg.key.TAP || tap == 0) return;
  if (tap < 14) flip((page + 1) % 5);
  tap = 0;
  show();
});

korg.onEvent("pad", (index, down, velocity) => {
  if (page < 2 || down == 0) return;
  let s = cur / 16 * 16 + index;
  let same = s == pick;
  cur = s;
  pick = s;
  remember(99);
  was[12] = s;
  korg.read.patternBytes(one, -1, 0x800 + part * 0x330 + STEPS + s * 12);
  korg.read.patternBytes(two, -1, 0x800 + part * 0x330 + STEPS + after(s) * 12);
  if (korg.seq.getOn(part, s) == 0) {
    if (page == 2) { korg.seq.setStep(part, s, last, 84); korg.seq.setGate(part, s, 72); }
  } else if (page == 2) {
    // der erste Druck waehlt den Step, der zweite schaltet ihn aus
    if (same) korg.seq.setStep(part, s, -1, 0);
    else last = korg.seq.getNote(part, s, 0);
  } else if (page == 3) {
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
korg.onEvent("patternChange", () => { nr = 0; job = -1; spot = -1; home = -1; if (cur >= korg.current.length * 16) cur = 0; setup(); show(); });
