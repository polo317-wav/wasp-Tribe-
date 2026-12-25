// EUCLID: verteilt HITS Schlaege so gleichmaessig wie moeglich auf STEPS Schritte und schreibt sie in die Steps des gewaehlten Parts.
// EDIT waehlt die Zeile, das Hauptrad aendert sie, die Pads waehlen den Part. TAP holt die alten Steps zurueck und wieder den Kreis.
korg.app("EUCLID", "TOOLS");

// Sinus mal 100 plus 100, 64 Schritte um den Kreis
const turn = [100, 110, 120, 129, 138, 147, 156, 163, 171, 177, 183, 188, 192, 196, 198, 200, 200, 200, 198, 196, 192, 188, 183, 177, 171, 163, 156, 147, 138, 129, 120, 110, 100, 90, 80, 71, 62, 53, 44, 37, 29, 23, 17, 12, 8, 4, 2, 0, 0, 0, 2, 4, 8, 12, 17, 23, 29, 37, 44, 53, 62, 71, 80, 90];
const old = new Array(768);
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

function keep() {
  kept = korg.read.patternBytes(old, -1, 0x800 + part * 0x330 + 48);
  wrote = 0;
  note = 60;
  for (let s = 63; s >= 0; s -= 1) if (korg.seq.getOn(part, s) == 1 && korg.seq.getNote(part, s, 0) >= 0) note = korg.seq.getNote(part, s, 0);
}

// Mehr als ein paar Steps auf einmal erlaubt die Firmware einem Reiter nicht: "frame" schreibt sie in Stuecken, ein Dreh faengt von vorn an
function write() {
  if (kept == 0) return;
  job = 0;
  wrote = 1;
}

function some() {
  let n = korg.current.length * 16;
  let end = korg.parts[part].lastStep;
  for (let j = 0; j < 8 && job < n; j += 1) {
    // was der Part wegen LAST STEP nie spielt, zaehlt nicht mit
    let i = end == 0 ? job : job % 16 < end ? job / 16 * end + job % 16 : -1;
    let a = i < 0 ? 0 : at(i);
    if (a > 0) {
      korg.seq.setStep(part, job, note, a == 2 ? 127 : 90);
      korg.seq.setGate(part, job, 72);
    } else if (korg.seq.getOn(part, job) == 1) korg.seq.setStep(part, job, -1, 0);
    job += 1;
  }
  if (job >= n) job = -1;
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

function draw() {
  korg.display.clearRect(0, 0, 128, 10);
  korg.display.clearRect(58, 10, 70, 54);
  korg.display.text("EUCLID", 2, 1);
  korg.display.textNumber("PART ", part + 1, 84, 1);
  inv(0, 0, 128, 9);
  korg.display.textNumber("STEPS  ", steps, 64, 11);
  korg.display.textNumber("HITS   ", hits, 64, 20);
  korg.display.textNumber("ROTATE ", rot, 64, 29);
  korg.display.textNumber("ACCENT ", acc, 64, 38);
  korg.display.textNumber("NOTE   ", note, 64, 47);
  inv(61, 10 + row * 9, 66, 9);
  korg.display.text(wrote == 1 ? "TAP: UNDO" : "TAP: WRITE", 64, 57);
}

function show() {
  text = 1;
  circle = 1;
}

// Hoechstens eine Arbeit je Bild
korg.onEvent("frame", () => {
  if (job >= 0) some();
  else if (shown == 0) return;
  else if (text == 1) { text = 0; draw(); return; }
  else if (circle == 1) { circle = 0; ring(); return; }
  if (shown == 1 && text == 1 && job % 16 == 8) { text = 0; draw(); }
});

korg.onEvent("open", () => {
  shown = 1;
  for (let k = 10; k < 34; k += 1) if (k < 12 || k == 15 || k == 16 || k > 17) korg.passKeys(k, 1);   // SHIFT, PART, die Pad-Modi, Filtertasten und Takte bleiben bedienbar
  now = -1;
  korg.keyHold(korg.key.TAP, 1);
  if (korg.selectedPart < 16) part = korg.selectedPart;
  korg.display.clear();
  keep();
  show();
});

korg.onEvent("close", () => {
  shown = 0;
  korg.keyHold(korg.key.TAP, 0);
});

korg.onEvent("encoder", (index, delta) => {
  if (shown == 0 || index != 0) return;
  let d = delta > 0 ? 1 : -1;
  korg.file.frame(old, 105, 0);
  if (row == 0) { steps += d; if (steps < 2) steps = 2; if (steps > 32) steps = 32; }
  if (row == 1) hits += d;
  if (hits < 0) hits = 0;
  if (hits > steps) hits = steps;
  if (row == 2) rot = (rot + d + steps) % steps;
  if (rot >= steps) rot = 0;
  if (row == 3) acc += d;
  if (acc < 0) acc = 0;
  if (acc > hits) acc = hits;
  if (row == 4) { note += d; if (note < 0) note = 0; if (note > 127) note = 127; }
  write();
  show();
});

korg.onEvent("buttonPress", (key) => {
  if (shown == 0) return;
  korg.file.frame(old, 105, 0);
  if (key == korg.key.TAP) {
    if (wrote == 1) { job = -1; korg.seq.writeSteps(old, part, 0); wrote = 0; }
    else write();
  }
  if (key == korg.key.EDIT_RIGHT) row = (row + 1) % 5;
  if (key == korg.key.EDIT_LEFT) row = (row + 4) % 5;
  show();
});

// Der Schritt, der gerade spielt: bei einem Schlag blitzt die Mitte
korg.onEvent("step", (s) => {
  if (shown == 0) return;
  let end = korg.parts[part].lastStep;
  now = end == 0 ? s : s % 16 < end ? s / 16 * end + s % 16 : -1;
  circle = 1;
});
korg.onEvent("stop", () => { now = -1; circle = 1; });
korg.onEvent("partChange", (p) => { if (shown == 1 && p < 16) { job = -1; part = p; keep(); show(); } });
korg.onEvent("patternChange", () => { job = -1; if (shown == 1) { keep(); show(); } });
