// WASP 303 macht den gewaehlten Part zur 303: SAW oder SQUARE, Acid LPF, Glide.
// TAP: neue Acid-Linie. PAD 1: SAW/SQUARE. PAD 2: Accent. PAD 3: Slide.
// EXIT schliesst das Bild, Accent und Slide laufen weiter.
korg.app("WASP 303", "TOOLS");

let target = -1;
let wave = 0;
let accent = 2;
let slide = 2;
let seed = 1;
let running = 0;
let shown = 0;
const EG = 34;
const DECAY = 44;
const LEVEL = 100;
const RESO = 98;
const GLIDE = 46;
// Tonvorrat: Grundton zuerst, dann Moll mit kleiner Sekunde
const notes = [0, 0, 0, 12, 3, 7, 10, 1, 12, 5];

function rnd(n) {
  seed = (seed * 1103 + 12345) & 0xFFFFFF;
  return (seed >> 8) % n;
}

function sound() {
  korg.parts[target].sample = wave;
  korg.parts[target].oscEdit = 0;
  korg.parts[target].voiceAssign = 0;
  korg.parts[target].filterType = 6;
  korg.parts[target].cutoff = 38;
  korg.parts[target].resonance = RESO;
  korg.parts[target].egInt = EG;
  korg.parts[target].attack = 0;
  korg.parts[target].decay = DECAY;
  korg.parts[target].level = LEVEL;
  korg.parts[target].glide = 0;
}

function line() {
  let steps = korg.current.length * 16;
  let key = korg.current.key;
  korg.seq.clearPart(target);
  for (let s = 0; s < steps; s += 1) {
    if (s % 16 == 0 || rnd(100) < 72) {
      let note = 36 + key + notes[rnd(10)];
      korg.seq.setStep(target, s, note, rnd(100) < 30 ? 127 : 84);
      korg.seq.setGate(target, s, rnd(100) < 24 ? 127 : 52);
    }
  }
}

function plain() {
  korg.parts[target].egInt = EG;
  korg.parts[target].decay = DECAY;
  korg.parts[target].level = LEVEL;
  korg.parts[target].glide = 0;
}

function draw() {
  korg.display.clear();
  korg.display.text("WASP 303", 4, 2);
  korg.display.textNumber("Part ", target + 1, 78, 2);
  korg.display.text(wave == 0 ? "1 SAW" : "1 SQUARE", 4, 18);
  korg.display.textNumber("2 Accent ", accent, 4, 28);
  korg.display.textNumber("3 Slide ", slide, 4, 38);
  korg.display.text("TAP neue Linie", 4, 54);
}

korg.onEvent("open", () => {
  let part = korg.selectedPart;
  if (part > 15) part = 0;
  target = part;
  seed = korg.millis() & 0xFFFFFF;
  running = 1;
  shown = 1;
  sound();
  draw();
});

// Accent und Slide sollen keine Wertefenster oeffnen
korg.onEvent("ready", () => { korg.display.popups(0); });

korg.onEvent("buttonPress", (key) => {
  if (shown == 0) return;
  if (key == korg.key.TAP) line();
});

korg.onEvent("pad", (index, down, velocity) => {
  if (shown == 0 || down == 0) return;
  if (index == 0) { wave = 1 - wave; korg.parts[target].sample = wave; }
  if (index == 1) accent = (accent + 1) % 4;
  if (index == 2) slide = (slide + 1) % 4;
  draw();
});

// Accent: mehr EG INT, kuerzeres DECAY, lauter. Slide: Glide auf dem Schritt nach einem TIE.
korg.onEvent("step", () => {
  if (running == 0) return;
  let s = korg.read.step(target);
  if (korg.seq.getOn(target, s) == 0) return;
  let last = korg.current.length * 16;
  let before = (s + last - 1) % last;
  let hot = korg.seq.getVelocity(target, s) > 96 ? accent : 0;
  korg.parts[target].egInt = EG + hot * 9;
  korg.parts[target].decay = DECAY - hot * 6;
  korg.parts[target].level = LEVEL + hot * 9;
  let tied = korg.seq.getOn(target, before) == 1 && korg.seq.getGate(target, before) > 96;
  korg.parts[target].glide = tied ? slide * 23 : 0;
});

korg.onEvent("stop", () => { if (running == 1) plain(); });
korg.onEvent("patternChange", () => { running = 0; });
// EXIT schliesst nur das Bild, Accent und Slide laufen weiter. Ein anderes Pattern beendet sie.
korg.onEvent("close", () => { shown = 0; });
