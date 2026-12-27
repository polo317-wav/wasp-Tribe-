// WASP INFO: was auf den anderen Seiten passiert. EDIT < und > oder TAP blaettern: TIME (hoechste Rechenzeit, ausgelassene Bilder, Abbrueche), PAGES (Seiten
// abschalten), LOG (die letzten Abbrueche, bleibt auf der Karte), TEST (eine Stunde Dauertest), INFO. TAP halten und STOP schaltet ueberall
// alle drei Seiten aus und wieder ein. Der Maschinenteil: firmware/wasp_guard.s, 100 fragt, 101 tut.
korg.app("WASP INFO", "TOOLS");

const box = [0];
// die letzten vier Abbrueche: Seite, Fehler * 8, Zeile * 256
const log = new Array(4);
let shown = 0;
let page = 0;
let row = 0;
let val = 0;
let paint = 0;
let off = 0;
let tap = 0;
let runs = 0;
let since = 0;
let mins = 0;
let next = 0;
let which = 0;
let seed = 1;
let seen = 0;
let home = 0;
let sure = 0;
let ending = 0;

function ask(p, what) {
  return korg.file.frame(box, 100, p * 16 + what);
}

function act(what, v) {
  korg.file.frame(box, 101, what + v * 16);
}

function rnd(n) {
  seed = (seed * 1103 + 12345) & 0xFFFFFF;
  return (seed >> 8) % n;
}

function inv(x, y, w, h) {
  korg.file.frame(box, 103, x + y * 128 + w * 8192 + h * 2097152);
}

function name(p, y) {
  korg.display.text(p == 1 ? "303" : p == 2 ? "EUCLID" : p == 3 ? "KICK" : p == 4 ? "INFO" : "WASP", 3, y);
}

function why(e, x, y) {
  if (e == 7) korg.display.text("TIME", x, y);
  else if (e == 1) korg.display.text("FUEL", x, y);
  else korg.display.textNumber("ERR ", e, x, y);
}

function drawTime() {
  korg.display.text("MS", 54, 11);
  korg.display.text("SKIP", 74, 11);
  korg.display.text("STOP", 102, 11);
  for (let p = 1; p < 5; p += 1) {
    let y = 11 + p * 9;
    let t = ask(p, 0);
    name(p, y);
    korg.display.number(t / 10, t > 99 ? 42 : 48, y);
    korg.display.textNumber(".", t % 10, 54, y);
    korg.display.number(ask(p, 1), 74, y);
    korg.display.number(ask(p, 2), 102, y);
  }
  korg.display.text("RAD: NEU MESSEN", 3, 56);
}

function drawPages() {
  for (let p = 1; p < 4; p += 1) {
    name(p, 3 + p * 9);
    korg.display.text(off >> p & 1 ? "OFF" : "ON", 100, 3 + p * 9);
  }
  korg.display.text("ALLE", 3, 39);
  korg.display.text(off == 14 ? "OFF" : "ON", 100, 39);
  korg.display.text(val ? "RAD: AN, AUS" : "MENU, DANN RAD", 3, 47);
  korg.display.text("UEBERALL: TAP + STOP", 3, 56);
  inv(0, 11 + row * 9, val ? 128 : 60, 9);
}

function drawLog() {
  if (log[0] == 0) { korg.display.text("NOCH KEIN ABBRUCH", 3, 12); return; }
  for (let i = 0; i < 4; i += 1) {
    if (log[i] == 0) return;
    name(log[i] & 7, 12 + i * 10);
    why(log[i] >> 3 & 31, 46, 12 + i * 10);
    korg.display.textNumber("Z ", log[i] >> 8, 84, 12 + i * 10);
  }
  korg.display.text(sure > 0 ? "NOCH MAL: LEEREN" : "RAD LINKS: LEEREN", 3, 55);
}

function drawTest() {
  korg.display.text(runs ? "LAEUFT" : "DAUERTEST, 1 STUNDE", 3, 12);
  korg.display.textNumber("MINUTEN ", mins, 3, 22);
  korg.display.text(runs ? "STOP BEENDET IHN" : "ERST WRITE DRUECKEN", 3, 36);
  if (runs == 0) korg.display.text("UND LEISE DREHEN", 3, 45);
  if (runs == 0) korg.display.text("RAD RECHTS: START", 3, 55);
}

function drawInfo() {
  korg.display.text("WASP @@VERSION", 3, 12);
  korg.display.text("TEST, NICHT LIVE", 3, 21);
  korg.display.text("AUS HACKTRIBE UND", 3, 31);
  korg.display.text("BLECHTRIBE, AGPL-3.0", 3, 40);
  korg.display.text("RAD RECHTS: PATTERNS", 3, 48);
  korg.display.text("AUF KARTE SICHERN", 3, 56);
}

function draw() {
  korg.display.clear();
  korg.display.text(page == 0 ? "TIME" : page == 1 ? "PAGES" : page == 2 ? "LOG" : page == 3 ? "TEST" : "INFO", 2, 1);
  korg.display.text("/5", 113, 1);
  korg.display.number(page + 1, 107, 1);
  inv(0, 0, 128, 9);
  if (page == 0) drawTime();
  if (page == 1) drawPages();
  if (page == 2) drawLog();
  if (page == 3) drawTest();
  if (page == 4) drawInfo();
}

function keep() {
  korg.store.set(0, off);
  for (let i = 0; i < 4; i += 1) korg.store.set(i + 1, log[i]);
  korg.store.save();
}

function set(mask) {
  off = mask;
  for (let p = 1; p < 4; p += 1) act(off >> p & 1 ? 0 : 1, p);
}

// Einmal in der Sekunde: ein neuer Abbruch kommt oben ins Protokoll und auf die Karte
function watch() {
  let n = 0;
  for (let p = 1; p < 5; p += 1) n += ask(p, 2);
  if (n > seen) {
    let p = ask(0, 7);
    for (let i = 3; i > 0; i -= 1) log[i] = log[i - 1];
    log[0] = p + ask(p, 3) * 8 + ask(p, 5) * 256;
    keep();
  }
  seen = n;
  if (shown == 1 && page != 1) paint = 1;
}

function finish() {
  runs = 0;
  tap = 0;
  act(4, 0);
  ending = 1;
  // erst wenn alles steht, kommt das gespeicherte Pattern zurueck: ein Patternwechsel mitten im STOP liess die Noten weiterlaufen
  korg.after(300, halt);
}

function halt() {
  if (korg.transport != 0) korg.stop();
  korg.after(700, leave);
}

function leave() {
  korg.pattern(home > 0 ? home - 1 : 1);
  korg.after(1500, back);
}

// Zur Seite EXPORT ALL PATTERN der Firmware: Bildschirm 14 ist DATA UTILITY, die zweite Funktion. ENTER drueckt der Spieler selbst
function save1() {
  korg.pressKey(korg.key.MENU);
}

function save2() {
  act(9, 0);                                             // die Firmware merkt sich die letzte Funktion dieser Liste
  korg.pressKey(korg.key.EDIT_RIGHT);
}

function back() {
  ending = 0;
  korg.pattern(home);
}

// Der Dauertest: oeffnet reihum die Seiten und dreht, drueckt und blaettert dort
function robot() {
  if (runs == 0) return;
  mins = (korg.millis() - since) / 60000;
  if (mins > 59) { finish(); return; }
  next += 1;
  if (next % 60 == 1) {
    act(4, 0);
    which = which % 3 + 1;
    if ((off >> which & 1) == 0) act(3, which);
    return;
  }
  let k = rnd(10);
  if (k < 6) act(5, rnd(2));
  else if (k < 8) act(6, 9);
  else if (k < 9) act(6, 12);
  else { act(6, 3); act(7, 3); }
  if (next % 150 == 0) korg.pattern((korg.read.pattern() + 1) % 250);
}

korg.onEvent("ready", () => {
  off = korg.store.get(0, 0) & 14;
  for (let i = 0; i < 4; i += 1) log[i] = korg.store.get(i + 1, 0);
  if (off > 0) set(off);
  korg.every(1000, watch);
  korg.every(120, robot);
});

korg.onEvent("open", () => {
  shown = 1;
  page = 0;
  sure = 0;
  val = 0;
  row = 0;
  korg.keyHold(korg.key.TAP, 1);
  paint = 1;
});

korg.onEvent("close", () => {
  shown = 0;
  korg.keyHold(korg.key.TAP, 0);
});

korg.onEvent("frame", () => {
  if (shown == 0 || paint == 0) return;
  paint = 0;
  draw();
});

korg.onEvent("encoder", (index, delta) => {
  if (shown == 0 || index != 0 || runs == 1) return;      // waehrend des Tests kommt das Rad von ihm
  if (page == 0) act(2, 0);
  if (page == 1 && val == 0) row = (row + (delta > 0 ? 1 : 3)) % 4;
  else if (page == 1) {
    let bits = row == 3 ? 14 : 2 << row;
    set(delta > 0 ? off & ~bits : off | bits);
    keep();
  }
  if (page == 2 && delta < 0 && log[0] != 0) {
    let t = korg.millis();
    if (sure == 0) sure = t;
    else if (t - sure > 600) { sure = 0; for (let i = 0; i < 4; i += 1) log[i] = 0; keep(); }
  } else sure = 0;
  if (page == 4 && delta > 0) {
    act(4, 0);
    act(8, 14);
    korg.after(500, save1);
    korg.after(1000, save2);
    return;
  }
  if (page == 3 && delta > 0 && runs == 0 && ending == 0) {
    runs = 1;
    mins = 0;
    next = 0;
    home = korg.read.pattern();
    since = korg.millis();
    seed = since & 0xFFFFFF;
    act(2, 0);
    if (korg.transport == 0 || korg.transport == 2) korg.play();   // PLAY waere im laufenden Pattern Pause
  }
  paint = 1;
});

function flip(n) {
  page = (page + n) % 5;
  sure = 0;
  val = 0;
}

korg.onEvent("buttonPress", (key) => {
  if (key == korg.key.TAP) tap = 1;
  if (key == korg.key.STOP) {
    if (runs == 1) { finish(); paint = 1; return; }
    if (tap == 1) { set(off == 14 ? 0 : 14); keep(); paint = 1; tap = 2; return; }
  }
  if (shown == 0 || runs == 1) return;
  if (key == korg.key.EDIT_RIGHT) flip(1);
  if (key == korg.key.EDIT_LEFT) flip(4);
  if (key == korg.key.MENU && page == 1) val = 1 - val;
  paint = 1;
});

korg.onEvent("buttonRelease", (key) => {
  if (key != korg.key.TAP) return;
  if (shown == 1 && tap == 1 && runs == 0) { flip(1); paint = 1; }
  tap = 0;
});
