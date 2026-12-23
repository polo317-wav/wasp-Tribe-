// WASP 303: der eigene Reiter im Menue. MODE ON macht aus OSC EDIT des 303-Parts Glide
// und spielt Slides und Accents. EDIT waehlt die Zeile, das Hauptrad aendert sie.
// TAP: Steps, die Pads setzen Slide oder Accent. EXIT schliesst.
korg.app("WASP 303", "TOOLS");

const OSC_EDIT = 9;
const names = [0, 0, 0, 12, 3, 7, 10, 1, 12, 5];
let on = 0;
let part = 0;
let accent = 2;
let wave = 0;
let shown = 0;
let row = 0;
let steps = 0;
let kind = 0;
let bar = 0;
let held = 0;
let seed = 1;
// Was der Part ohne 303 hat, und was wir zuletzt geschrieben haben
let taken = 0;
let glide = 0;
let eg = 0;
let decay = 0;
let level = 0;
let wGlide = 0;
let wEg = 0;
let wDecay = 0;
let wLevel = 0;
let rest = 0;

function rnd(n) {
  seed = (seed * 1103 + 12345) & 0xFFFFFF;
  return (seed >> 8) % n;
}

// Eigene Werte merken; dreht jemand am Regler oder kommt ein anderes Pattern, zaehlt der neue Wert
function take() {
  let g = korg.parts[part].glide;
  let e = korg.parts[part].egInt;
  let d = korg.parts[part].decay;
  let l = korg.parts[part].level;
  // zwei Werte auf einmal anders: ein neues Pattern, dann gilt alles, was darin steht
  if ((g != wGlide) + (e != wEg) + (d != wDecay) + (l != wLevel) > 1) taken = 0;
  if (taken == 0 || g != wGlide) glide = g;
  if (taken == 0 || e != wEg) eg = e;
  if (taken == 0 || d != wDecay) decay = d;
  if (taken == 0 || l != wLevel) level = l;
  wGlide = g; wEg = e; wDecay = d; wLevel = l;
  taken = 1;
}

function put(g, e, d, l) {
  if (e > 63) e = 63;
  if (d < 0) d = 0;
  if (l > 127) l = 127;
  if (g != wGlide) { korg.parts[part].glide = g; wGlide = g; }
  if (e != wEg) { korg.parts[part].egInt = e; wEg = e; }
  if (d != wDecay) { korg.parts[part].decay = d; wDecay = d; }
  if (l != wLevel) { korg.parts[part].level = l; wLevel = l; }
}

function give() {
  if (taken == 1) { take(); put(glide, eg, decay, level); }
  taken = 0;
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
  let last = korg.parts[part].lastStep;
  s += 1;
  if (last > 0 && s % 16 >= last) s = s - s % 16 + 16;
  return s >= korg.current.length * 16 ? 0 : s;
}

// Kurz vor dem naechsten Step: Glide nur hinter einem Slide, Accent = mehr EG INT, kuerzer, lauter
function next() {
  if (on == 0 || korg.transport == 0 || korg.transport == 2) return;
  if (rest > 0) { rest -= 1; return; }
  let now = korg.read.step(part);
  let s = after(now);
  if (korg.seq.getOn(part, s) == 0) return;
  take();
  let a = hot(s) ? accent : 0;
  put(slid(now) ? glide : 0, eg + a * 9, decay - a * 6, level + a * 9);
}

// OSC EDIT gehoert nur dann uns, wenn 303 an ist und der 303-Part gewaehlt ist
function hold() {
  let want = on == 1 && korg.selectedPart == part ? 1 : 0;
  if (want != held) { held = want; korg.knobHold(OSC_EDIT, held); }
}

function setGlide(v) {
  if (v < 0) v = 0;
  if (v > 127) v = 127;
  if (taken == 1) take();
  glide = v;
  if (shown == 0) korg.display.popups(1);
  korg.parts[part].glide = v;
  if (shown == 0) korg.display.popups(0);
  wGlide = v;
}

function glideNow() {
  return taken == 1 ? glide : korg.parts[part].glide;
}

function sound() {
  give();
  korg.parts[part].sample = wave - 1;
  korg.parts[part].oscEdit = 0;
  korg.parts[part].voiceAssign = 0;
  korg.parts[part].filterType = 6;
  korg.parts[part].cutoff = 38;
  korg.parts[part].resonance = 98;
  korg.parts[part].egInt = 34;
  korg.parts[part].attack = 0;
  korg.parts[part].decay = 44;
  korg.parts[part].level = 100;
  if (glideNow() == 0) setGlide(46);
}

function line() {
  let n = korg.current.length * 16;
  korg.seq.clearPart(part);
  for (let s = 0; s < n; s += 1) {
    if (s % 16 == 0 || rnd(100) < 72) {
      korg.seq.setStep(part, s, 36 + korg.current.key + names[rnd(10)], rnd(100) < 30 ? 127 : 84);
      korg.seq.setGate(part, s, rnd(100) < 24 ? 127 : 72);
    }
  }
}

function draw() {
  korg.display.clear();
  korg.display.text("WASP 303", 0, 0);
  korg.display.textNumber("PART ", part + 1, 84, 0);
  if (steps == 1) {
    korg.display.text(kind == 0 ? "PADS: SLIDE" : "PADS: ACCENT", 0, 11);
    korg.display.textNumber("BAR ", bar + 1, 90, 11);
    korg.display.text("S", 0, 35);
    korg.display.text("A", 0, 47);
    for (let i = 0; i < 16; i += 1) {
      let s = bar * 16 + i;
      let x = 9 + i * 7 + i / 4 * 2;
      if (korg.seq.getOn(part, s) == 1) korg.display.rect(x, 23, 5, 8);
      else korg.display.rect(x, 30, 5, 1);
      if (slid(s)) korg.display.rect(x, 36, 7, 4);
      if (hot(s)) korg.display.rect(x, 47, 5, 7);
    }
    korg.display.text("TAP: BACK", 0, 57);
    return;
  }
  korg.display.text(">", 0, 11 + row * 9);
  korg.display.text(on == 1 ? "303 MODE   ON" : "303 MODE   OFF", 8, 11);
  korg.display.textNumber("PART       ", part + 1, 8, 20);
  korg.display.textNumber("GLIDE      ", glideNow(), 8, 29);
  korg.display.textNumber("ACCENT     ", accent, 8, 38);
  korg.display.text(wave == 0 ? "SOUND      -" : wave == 1 ? "SOUND      SAW" : "SOUND      PULSE", 8, 47);
  korg.display.text("NEW LINE   TURN", 8, 56);
}

function lights() {
  for (let i = 0; i < 16; i += 1) {
    let s = bar * 16 + i;
    let lit = kind == 0 ? slid(s) : hot(s);
    korg.led(korg.led.PAD_1_RED + i * 2, steps == 1 && lit ? 255 : 0);
    korg.led(korg.led.PAD_1_BLUE + i * 2, steps == 1 && lit == 0 && korg.seq.getOn(part, s) == 1 ? 255 : 0);
  }
}

function page(to) {
  steps = to;
  korg.padHold(steps);
  korg.ledHold(steps);
  draw();
  if (steps == 1) lights();
}

function keep() {
  korg.store.set(0, on);
  korg.store.set(1, part);
  korg.store.set(2, accent);
  korg.store.save();
}

korg.onEvent("ready", () => {
  korg.display.popups(0);
  on = korg.store.get(0, 0);
  part = korg.store.get(1, 0);
  accent = korg.store.get(2, 2);
  hold();
});

korg.onEvent("open", () => {
  shown = 1;
  steps = 0;
  row = 0;
  bar = 0;
  seed = korg.millis() & 0xFFFFFF;
  if (on == 0 && korg.selectedPart < 16) part = korg.selectedPart;
  wave = 0;
  draw();
});

korg.onEvent("close", () => {
  shown = 0;
  if (steps == 1) korg.ledHold(0);
  steps = 0;
  keep();
});

korg.onEvent("encoder", (index, delta) => {
  if (shown == 0 || index != 0) return;
  let d = delta > 0 ? 1 : -1;
  if (steps == 1) { kind = 1 - kind; draw(); lights(); return; }
  if (row == 0) {
    on = d > 0 ? 1 : 0;
    if (on == 0) give();
  }
  if (row == 1) { give(); part = (part + d + 16) % 16; wave = 0; }
  if (row == 2) setGlide(glideNow() + delta);
  if (row == 3) { accent += d; if (accent < 0) accent = 0; if (accent > 4) accent = 4; }
  if (row == 4) { wave += d; if (wave < 1) wave = 1; if (wave > 2) wave = 2; sound(); }
  if (row == 5) line();
  hold();
  draw();
});

korg.onEvent("buttonPress", (key) => {
  if (key == korg.key.WRITE) { give(); rest = 16; }
  if (shown == 0) return;
  let d = 0;
  if (key == korg.key.EDIT_RIGHT) d = 1;
  if (key == korg.key.EDIT_LEFT) d = -1;
  if (key == korg.key.TAP) page(1 - steps);
  if (d == 0) return;
  if (steps == 1) bar = (bar + d + korg.current.length) % korg.current.length;
  else row = (row + d + 6) % 6;
  draw();
  if (steps == 1) lights();
});

korg.onEvent("pad", (index, down, velocity) => {
  if (steps == 0 || down == 0) return;
  let s = bar * 16 + index;
  if (korg.seq.getOn(part, s) == 0) return;
  if (kind == 0) {
    korg.seq.setGate(part, s, slid(s) ? 72 : 127);
    let n = after(s);
    renew(n, korg.seq.getVelocity(part, n));
    if (glideNow() == 0) setGlide(46);
  } else {
    renew(s, hot(s) ? 90 : 127);
  }
  draw();
  lights();
});

korg.onEvent("knob", (index, value) => {
  if (held == 1 && index == OSC_EDIT) setGlide(value / 2);
});

korg.onEvent("step", () => { if (on == 1) korg.after(20, next); });
korg.onEvent("partChange", () => { hold(); });
korg.onEvent("stop", () => { give(); });
korg.onEvent("patternChange", () => { hold(); });
