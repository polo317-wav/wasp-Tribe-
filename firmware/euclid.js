// EUCLID: verteilt HITS Schlaege so gleichmaessig wie moeglich auf STEPS Schritte und schreibt sie in die Steps des gewaehlten Parts.
// Das Hauptrad waehlt die Zeile, nach MENU ihren Wert, die Pads waehlen den Part. EDIT < und > oder TAP: zweite Seite LINES, acht Acid-Lines, wie geschrieben oder
// mit ihren Toenen auf dem Kreis. BACK auf beiden Seiten holt die alten Steps zurueck.
korg.app("EUCLID", "TOOLS");

// Sinus mal 100 plus 100, 64 Schritte um den Kreis
const turn = [100, 110, 120, 129, 138, 147, 156, 163, 171, 177, 183, 188, 192, 196, 198, 200, 200, 200, 198, 196, 192, 188, 183, 177, 171, 163, 156, 147, 138, 129, 120, 110, 100, 90, 80, 71, 62, 53, 44, 37, 29, 23, 17, 12, 8, 4, 2, 0, 0, 0, 2, 4, 8, 12, 17, 23, 29, 37, 44, 53, 62, 71, 80, 90];
// Eigene Lines, je 16 Steps: 1 bis 4 Tribe und Acidcore, 5 bis 8 Hard Acid. 0 Pause, sonst Halbtoene ueber NOTE plus 1, 32 Accent, 64 Slide
const lines = [
  33, 1, 0, 77, 1, 0, 33, 4, 1, 0, 45, 65, 2, 1, 0, 11,
  33, 0, 1, 1, 45, 0, 65, 4, 38, 0, 1, 1, 77, 11, 0, 8,
  33, 13, 1, 65, 2, 0, 33, 13, 1, 71, 6, 0, 33, 1, 13, 0,
  33, 0, 0, 1, 65, 13, 0, 33, 0, 1, 72, 7, 0, 33, 1, 4,
  33, 1, 33, 77, 1, 1, 33, 66, 1, 33, 1, 77, 14, 33, 1, 1,
  33, 109, 1, 1, 36, 1, 77, 1, 33, 109, 1, 1, 39, 70, 4, 1,
  33, 65, 13, 1, 33, 65, 11, 1, 33, 65, 13, 1, 41, 72, 1, 13,
  33, 0, 65, 45, 1, 0, 65, 46, 1, 1, 33, 1, 77, 1, 34, 1
];
// Welche Halbtoene ueber dem Grundton eine Skala hat, ein Bit je Ton: wie geschrieben, Dur, Moll, Phrygisch, Harmonisch Moll, Dorisch, Blues, Pentatonik
const scales = [0xFFF, 0xAB5, 0x5AD, 0x5AB, 0x9AD, 0x6AD, 0x4E9, 0x4A9];
const tune = new Array(16);
const old = new Array(768);
// Was jeder Part zuletzt hier bekam: zwei Plaetze je Part, bis zum naechsten Pattern
const mem = new Array(32);
let shown = 0;
let part = 0;
let row = 1;
let steps = 16;
let hits = 4;
let rot = 0;
let acc = 0;
let note = 60;
let wrote = 0;
let kept = 0;
let now = -1;
let job = -1;
let text = 0;
let circle = 0;
let page = 0;
let val = 0;
let line = 0;
let mode = 0;
let turned = 0;
let count = 1;
let empty = 0;
let tie = 0;
let next = -1;
let scale = 0;
let tap = 0;
let spun = 0;
let spot = -1;
let alive = 0;
// Stand vor der letzten Aenderung, fuer Zurueck
const was = new Array(11);

function inv(x, y, w, h) {
  korg.file.frame(old, 103, x + y * 128 + w * 8192 + h * 2097152);
}

// 0 kein Schlag, 1 Schlag, 2 betont. Der erste Schlag liegt auf dem Schritt, den ROTATE nennt.
function at(i) {
  if (hits == 0) return 0;
  let k = (i % steps + steps - rot) % steps * hits;
  if (k % steps >= hits) return 0;
  return acc > 0 && k / steps * acc % hits < acc ? 2 : 1;
}

// Die Toene der Line ohne ihre Pausen, fuer MODE EUCL
function learn() {
  count = 0;
  for (let i = 0; i < 16; i += 1) {
    let v = lines[(line - 1) * 16 + i];
    if (v > 0) { tune[count] = v; count += 1; }
  }
}

// Was auf Schritt i steht, wie in lines; ohne Line der Kreis allein
function tone(i) {
  if (line > 0 && mode == 0) return lines[(line - 1) * 16 + (i + 16 - turned) % 16];
  let a = at(i);
  if (a == 0) return 0;
  if (line == 0) return a == 2 ? 33 : 1;
  let v = tune[((i % steps + steps - rot) % steps * hits / steps + turned) % count];
  if (v > 63 && at(i + 1) == 0) v -= 64;
  return a == 2 ? v | 32 : v;
}

// Die Skala des Patterns, wenn es sie hier gibt
function theirs() {
  let s = korg.current.scale;
  return s == 1 ? 1 : s == 6 ? 2 : s == 3 ? 3 : s == 8 ? 4 : s == 2 ? 5 : s == 11 ? 6 : s == 15 ? 7 : 0;
}

// Der naechste Ton der Skala, erst abwaerts gesucht
function fit(o) {
  let m = scales[scale];
  for (let d = 0; d < 3; d += 1) {
    if (m >> (o + 12 - d) % 12 & 1) return o - d;
    if (m >> (o + d) % 12 & 1) return o + d;
  }
  return o;
}

function keep() {
  kept = korg.read.patternBytes(old, -1, 0x800 + part * 0x330 + 48);
  wrote = 0;
  note = 60;
  empty = 1;
  line = 0;
  mode = 0;
  scale = theirs();
  for (let s = 63; s >= 0; s -= 1) if (korg.seq.getOn(part, s) == 1 && korg.seq.getNote(part, s, 0) >= 0) { note = korg.seq.getNote(part, s, 0); empty = 0; }
}

// Zu einem anderen Part erst, wenn der letzte seine Line ganz hat
function take(p) {
  next = -1;
  spot = -1;                                             // was der Griff davor merkte, gehoert zum Part davor
  part = p;
  keep();
  let m = mem[p * 2];
  if (m != 0) {
    line = m & 15;
    mode = m >> 4 & 1;
    turned = m >> 5 & 15;
    steps = m >> 9 & 63;
    hits = m >> 15 & 63;
    rot = m >> 21 & 31;
    acc = m >> 26 & 63;
    note = mem[p * 2 + 1] & 127;
    scale = mem[p * 2 + 1] >> 7;
    if (line > 0) learn();
  }
  show();
}

// Mehr als ein paar Steps auf einmal erlaubt die Firmware einem Reiter nicht: "frame" schreibt sie in Stuecken, ein Dreh faengt von vorn an
function write() {
  if (kept == 0) return;
  job = 0;
  tie = 0;
  wrote = 1;
  mem[part * 2] = line + mode * 16 + turned * 32 + (steps << 9) + (hits << 15) + (rot << 21) + (acc << 26);
  mem[part * 2 + 1] = note + scale * 128;
}

function undo() {
  job = -1;
  if (wrote == 1) korg.seq.writeSteps(old, part, 0);
  wrote = 0;
  mem[part * 2] = 0;
}

function some() {
  let n = korg.current.length * 16;
  let end = korg.parts[part].lastStep;
  for (let j = 0; j < 8 && job < n; j += 1) {
    // was der Part wegen LAST STEP nie spielt, zaehlt nicht mit
    let i = end == 0 ? job : job % 16 < end ? job / 16 * end + job % 16 : -1;
    let v = i < 0 ? 0 : tone(i);
    if (v > 0) {
      let n = note + fit(v % 32 - 1);
      korg.seq.setStep(part, job, n > 127 ? 127 : n, v & 32 ? 127 : 90);
      korg.seq.setGate(part, job, v > 63 ? 127 : 72);
      tie = v > 63;
    } else if (korg.seq.getOn(part, job) == 1) korg.seq.setStep(part, job, -1, 0);
    job += 1;
  }
  if (job < n) return;
  job = -1;
  // ein Slide auf dem letzten Step gehoert zum ersten: neu geschrieben folgt der ihm
  if (tie && korg.seq.getOn(part, 0) == 1) korg.seq.setStep(part, 0, korg.seq.getNote(part, 0, 0), korg.seq.getVelocity(part, 0));
}

function ring() {
  korg.display.clearRect(0, 10, 58, 54);
  for (let i = 0; i < steps; i += 1) {
    let a = i * 64 / steps;
    let x = 28 + (turn[a] - 100) * 23 / 100;
    let y = 36 - (turn[(a + 16) % 64] - 100) * 23 / 100;
    let v = at(i);
    if (v == 0) korg.display.rect(x, y, 2, 2);
    if (v == 1) korg.display.rect(x - 1, y - 1, 4, 4);
    if (v == 2) korg.display.rect(x - 2, y - 2, 6, 6);
  }
  if (now >= 0 && at(now) > 0) korg.display.rect(23, 32, 12, 10);
  else {
    korg.display.number(hits, hits > 9 ? 13 : 19, 33);
    korg.display.text("/", 25, 33);
    korg.display.number(steps, 31, 33);
  }
}

// Die 16 Steps der Line: hoch heisst hoeher, dick betont, ein Strich zum naechsten Slide
function plot() {
  korg.display.clearRect(0, 10, 58, 54);
  korg.display.text(line == 0 ? "OFF" : line < 5 ? "TRIBE" : "HARD", 1, 12);
  for (let i = 0; i < 16; i += 1) {
    let v = tone(i);
    let x = 1 + i * 7 / 2;
    if (v == 0) korg.display.rect(x, 53, 1, 1);
    else {
      let y = 50 - fit(v % 32 - 1) * 2;
      korg.display.rect(x, v & 32 ? y - 1 : y, 3, v & 32 ? 4 : 2);
      if (v > 63) korg.display.rect(x + 3, y, 1, 2);
    }
    if (now >= 0 && now % 16 == i) korg.display.rect(x, 58, 3, 2);
  }
}

// Grundton als Name, C 3 ist 48
function key(x, y) {
  let k = note % 12;
  let t = k < 5 ? k / 2 : (k + 1) / 2;
  korg.display.text(t == 0 ? "C" : t == 1 ? "D" : t == 2 ? "E" : t == 3 ? "F" : t == 4 ? "G" : t == 5 ? "A" : "B", x, y);
  if ((k < 5 ? k % 2 : (k + 1) % 2) == 1) korg.display.text("#", x + 6, y);
  korg.display.number(note / 12 - 1, x + 12, y);
}

function draw() {
  korg.display.clearRect(0, 0, 128, 10);
  korg.display.clearRect(58, 10, 70, 54);
  korg.display.text(page == 0 ? "EUCLID 1/2" : "LINES 2/2", 2, 1);
  korg.display.textNumber("PART ", part + 1, 84, 1);
  inv(0, 0, 128, 9);
  korg.display.text("KEY", 64, 47);
  key(106, 47);
  korg.display.text(wrote == 1 ? "BACK   OFF" : "BACK   ON", 64, 56);
  if (page == 0) {
    korg.display.textNumber("STEPS  ", steps, 64, 11);
    korg.display.textNumber("HITS   ", hits, 64, 20);
    korg.display.textNumber("ROTATE ", rot, 64, 29);
    korg.display.textNumber("ACCENT ", acc, 64, 38);
  } else {
    korg.display.textNumber("LINE   ", line, 64, 11);
    korg.display.text(mode == 0 ? "MODE  LINE" : "MODE  EUCL", 64, 20);
    korg.display.textNumber("ROTATE ", turned, 64, 29);
    korg.display.text("SCALE", 64, 38);
    korg.display.text(scale == 0 ? "OFF" : scale == 1 ? "MAJ" : scale == 2 ? "MIN" : scale == 3 ? "PHRY" : scale == 4 ? "HARM" : scale == 5 ? "DOR" : scale == 6 ? "BLUE" : "PENT", 101, 38);
  }
  inv(61, 10 + row * 9, val ? 66 : page == 1 && row < 2 ? 28 : row == 3 && page == 1 ? 34 : row == 0 ? 34 : row > 3 ? 28 : 40, 9);
}

// TAP kurz: naechste Seite. TAP halten: Hilfe, und das Rad nimmt dabei die letzte Aenderung zurueck
function assist() {
  korg.display.clear();
  korg.display.text("HILFE", 2, 1);
  inv(0, 0, 128, 9);
  korg.display.text(page == 0 ? "PAD WAEHLT DEN PART" : "LINE 1-4 TRIBE, 5-8", 3, 12);
  if (page == 1) korg.display.text("HARD ACID", 3, 21);
  korg.display.text("RAD: ZEILE, DANN MENU", 1, 31);
  korg.display.text("EDIT < >: SEITE", 3, 41);
  korg.display.text("TAP+RAD: ZURUECK", 3, 51);
}

// Ein neuer Griff an ein Feld merkt sich vorher alles
function remember(place) {
  if (place == spot && korg.millis() - spun < 2000) { spun = korg.millis(); return; }
  spot = place;
  spun = korg.millis();
  was[0] = steps;
  was[1] = hits;
  was[2] = rot;
  was[3] = acc;
  was[4] = note;
  was[5] = line;
  was[6] = mode;
  was[7] = turned;
  was[8] = scale;
  was[9] = wrote;
  was[10] = empty;
}

function restore() {
  if (spot < 0) return;
  spot = -1;
  steps = was[0];
  hits = was[1];
  rot = was[2];
  acc = was[3];
  note = was[4];
  line = was[5];
  mode = was[6];
  turned = was[7];
  scale = was[8];
  empty = was[10];
  if (line > 0) learn();
  if (was[9] == 1) write();
  else undo();
}

function show() {
  text = 1;
  circle = 1;
}

// Nach der Hilfe steht nichts mehr von der Seite da
function again() {
  korg.display.clear();
  show();
}

// Hoechstens eine Arbeit je Bild
korg.onEvent("frame", () => {
  if (tap > 0 && tap < 14) { tap += 1; if (tap == 14) { assist(); return; } }
  if (job >= 0) some();
  else if (tap == 14) return;
  else if (shown == 0) return;
  else if (next >= 0) { take(next); return; }
  else if (text == 1) { text = 0; draw(); return; }
  else if (circle == 1) { circle = 0; if (page == 0) ring(); else plot(); return; }
  if (shown == 1 && text == 1 && job % 16 == 8 && tap != 14) { text = 0; draw(); }
});

korg.onEvent("open", () => {
  shown = 1;
  for (let k = 10; k < 34; k += 1) if (k < 12 || k == 15 || k == 16 || k > 17) korg.passKeys(k, 1);   // SHIFT, PART, die Pad-Modi, Filtertasten und Takte bleiben bedienbar
  now = -1;
  page = 0;
  row = 1;
  val = 0;
  korg.keyHold(korg.key.TAP, 1);
  tap = 0;
  spot = -1;
  korg.display.clear();
  next = korg.selectedPart < 16 ? korg.selectedPart : part;
});

korg.onEvent("close", () => {
  shown = 0;
  korg.keyHold(korg.key.TAP, 0);
});

korg.onEvent("encoder", (index, delta) => {
  if (shown == 0 || index != 0 || next >= 0) return;
  let d = delta > 0 ? 1 : -1;
  korg.file.frame(old, 105, 0);
  if (tap > 0) { tap = 15; restore(); again(); return; }
  if (val == 0) { row = (row + d + 6) % 6; show(); return; }
  if (row < 5) remember(page * 8 + row);
  if (row == 5) { if (d > 0) undo(); else write(); show(); return; }
  if (page == 1) {
    if (row == 0) {
      line += d;
      if (line < 0) line = 0;
      if (line > 8) line = 8;
      if (line == 0) { undo(); show(); return; }
      if (empty == 1) { empty = 0; note = 36 + korg.current.key; }
      learn();
    }
    if (row == 1) mode = d > 0 ? 1 : 0;
    if (row == 2) turned = (turned + d + 16) % 16;
    if (row == 3) scale = (scale + d + 8) % 8;
  }
  if (page == 0 && row < 4 && line > 0) mode = 1;
  if (page == 0 && row == 0) { steps += d; if (steps < 2) steps = 2; if (steps > 32) steps = 32; }
  if (page == 0 && row == 1) hits += d;
  if (hits < 0) hits = 0;
  if (hits > steps) hits = steps;
  if (page == 0 && row == 2) rot = (rot + d + steps) % steps;
  if (rot >= steps) rot = 0;
  if (page == 0 && row == 3) acc += d;
  if (acc < 0) acc = 0;
  if (acc > hits) acc = hits;
  if (row == 4) { empty = 0; note += d; if (note < 0) note = 0; if (note > 127) note = 127; }
  write();
  show();
});

function flip() {
  page = 1 - page;
  row = 1 - page;
  val = 0;
}

korg.onEvent("buttonPress", (k) => {
  if (shown == 0) return;
  korg.file.frame(old, 105, 0);
  if (k == korg.key.TAP) { tap = 1; return; }
  if (k == korg.key.EDIT_RIGHT || k == korg.key.EDIT_LEFT) flip();
  if (k == korg.key.MENU) val = 1 - val;
  show();
});

korg.onEvent("buttonRelease", (k) => {
  if (k != korg.key.TAP || tap == 0) return;
  if (tap < 14) flip();
  tap = 0;
  again();
});

// Der Schritt, der gerade spielt: bei einem Schlag blitzt die Mitte
// Wer mitten im Schreiben schliesst, bekommt die Line trotzdem ganz: "frame" kommt nur bei offener Seite. Part und Pattern sind dann noch
// dieselben: ein anderes Pattern setzt job zurueck. War die Seite ausgeschaltet (TAP + STOP), weiss sie das nicht mehr und laesst den Rest.
function finish() {
  let t = korg.millis();
  if (t - alive > 1000) job = -1;
  alive = t;
  if (shown == 0 && job >= 0) some();
}

korg.onEvent("ready", () => { korg.every(40, finish); });

korg.onEvent("step", (s) => {
  if (shown == 0) return;
  let end = korg.parts[part].lastStep;
  now = end == 0 ? s : s % 16 < end ? s / 16 * end + s % 16 : -1;
  circle = 1;
});
korg.onEvent("stop", () => { now = -1; circle = 1; });
korg.onEvent("partChange", (p) => { if (shown == 1 && p < 16) next = p; });
korg.onEvent("patternChange", () => {
  job = -1;
  for (let i = 0; i < 32; i += 2) mem[i] = 0;
  if (next < 0) next = part;
});
