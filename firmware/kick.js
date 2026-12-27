// WASP KICK: ein Part wird zur Kick. PUNCH und TIME sind sein MOD DEPTH und MOD SPEED, denn solange die Kick an ist, traegt er die Modulation 8,
// deren Datensatz hier gebaut wird: eine schnelle Huellkurve auf Pitch und Pegel, daneben MOD 2 mit eigenem Tempo. TAP: MOD 2 und IFX 2, der zweite
// Insert-Effekt (nach dem Einschalten immer aus). Das Hauptrad waehlt die Kachel, nach MENU ihren Wert, EDIT < und > blaettern. Der Maschinenteil: firmware/wasp_kick.s.
korg.app("WASP KICK", "TOOLS");

const TYPE = 7;
const title = [87, 65, 83, 80, 32, 75, 73, 67, 75];
// TRIBE, GABBER, FRENCH, HARDTEK: Startwerte, nicht am Geraet gehoert. Pitch der Huellkurve, noch einmal darauf, dann PUNCH, TIME, TAIL, DRIVE
const peak = [50, 63, 63, 56];
const more = [0, 40, 0, 0];
const deep = [84, 112, 96, 100];
const fast = [62, 46, 74, 54];
const tail = [58, 70, 78, 50];
const hard = [3, 10, 6, 5];
const goal = [0, 1, 2, 3, 8, 9, 10];
const wave = [0, 6, 2, 0, 1, 3];
const beat = [3, 5, 8, 11, 13, 15, 16];
const rec = new Array(88);
let on = 0;
let kick = 0;
let part = 0;
let type = 0;
let dest = 0;
let shape = 0;
let rate = 3;
let swing = 5;
let kind = 0;
let amount = 5;
let tint = 64;
let loud = 7;
let shown = 0;
let page = 0;
let cell = 0;
let val = 0;
let paint = 0;
let live = 0;
let mod = 0;
let load = 0;
let busy = 0;
let ready = 0;
let kept = 0;
let wasType = 0;
let wasDepth = 0;
let wasSpeed = 0;
let tap = 0;
let turned = 0;
let spot = -1;
let hush = 0;
let punched = 0;
let timed = 0;
let home = 0;
let wait = 0;
// Stand vor der letzten Aenderung, fuer Zurueck
const old = new Array(20);

function put(place, v) {
  return korg.file.frame(rec, 107, place + v * 256);
}

function slot(k, source, target, lo, hi, follow) {
  let at = 40 + k * 8;
  rec[at] = source;
  rec[at + 1] = target;
  rec[at + 3] = lo;
  rec[at + 4] = hi;
  rec[at + 5] = follow;
}

// Der Datensatz der Modulation, wie die Firmware ihn liest. Gleiche Enden heissen: fest, das Rad MOD SPEED oder MOD DEPTH aendert es nicht.
function record() {
  for (let i = 0; i < 88; i += 1) rec[i] = i < 9 ? title[i] : 0;
  rec[22] = 100;
  rec[23] = 60;
  rec[24] = wave[shape];
  rec[25] = 1;
  rec[26] = 1;
  rec[28] = beat[rate];
  rec[29] = beat[rate];
  rec[36] = 4;
  rec[37] = 64;
  slot(0, 0, 1, 0, peak[type], 1);
  slot(1, 0, 8, 0, 16, 1);
  slot(2, 0, 1, 0, more[type], 1);
  let s = dest == 0 ? 0 : swing * 6;
  slot(3, shape == 0 ? 0 : 1, goal[dest], s, s, 0);
  slot(4, 2, 0, 0, 0, 0);
  slot(5, 2, 0, 0, 0, 0);
}

// Die Staerken rechnet die Firmware erst neu, wenn sich MOD DEPTH bewegt, die Zeiten bei MOD SPEED
function nudge() {
  let d = korg.parts[kick].modDepth;
  korg.parts[kick].modDepth = d > 0 ? d - 1 : 1;
  korg.parts[kick].modDepth = d;
  d = korg.parts[kick].modSpeed;
  korg.parts[kick].modSpeed = d > 0 ? d - 1 : 1;
  korg.parts[kick].modSpeed = d;
}

// Die alten Werte liegen auch im Maschinenteil (K_PRE): der gibt sie zurueck, wenn die Seite ausgeschaltet wird oder abbricht
function pre() {
  put(18, kept ? wasType + 1 : 0);
  put(19, wasDepth);
  put(20, wasSpeed);
}

function off() {
  on = 0;
  put(0, 0);
  if (korg.parts[kick].modType == TYPE) {
    korg.parts[kick].modType = kept ? wasType : 0;
    korg.parts[kick].modDepth = kept ? wasDepth : 0;
    if (kept) korg.parts[kick].modSpeed = wasSpeed;
  }
  korg.file.frame(rec, 109, 0);
  kept = 0;
  pre();
  mod = 0;
  load = 0;
  if (kind > 0) put(255, kick);
}

function punch(depth, speed) {
  korg.parts[part].modDepth = depth;
  korg.parts[part].modSpeed = speed;
}

// Einen Part der 303 nimmt sie nicht: beide stellen Tonhoehe und Effekt
function begin() {
  if (on == 1 && kick == part && korg.parts[part].modType == TYPE) return 1;
  if (put(254, 0) == part + 1) { busy = 1; return 0; }
  if (on == 1) off();
  kick = part;
  wasType = korg.parts[part].modType;
  wasDepth = korg.parts[part].modDepth;
  wasSpeed = korg.parts[part].modSpeed;
  kept = 1;
  pre();
  record();
  korg.file.frame(rec, 108, 0);
  on = 1;
  put(1, kick);
  put(0, 1);
  if (wasType != TYPE) { korg.parts[part].modType = TYPE; punch(deep[type], fast[type]); }
  nudge();
  live = 1;
  if (kind > 0) load = 6;
  return 1;
}

function mine() {
  return on == 1 && kick == part && live == 1;
}

// Der Part der laufenden 303: hier geht nichts, und die Seite sagt es
function taken() {
  return put(254, 0) == part + 1;
}

function unit(k) {
  return k == 0 ? 0 : k == 1 ? 16 : k == 2 ? 5 : k == 3 ? 6 : 10;
}

// Dieselbe Sperrliste wie bei der 303 (w3_fits)
function fits(k) {
  return korg.file.frame(rec, 105, part + 1 + unit(k) * 16);
}

function among(a, b) {
  return kind >= a && kind <= b;
}

// 1 DRIVE, 2 LOUD, 3 EQ, 4 bis 6 LPF, HPF, BPF: dieselben Werte wie auf der FX-Seite der 303
function effect() {
  for (let i = 3; i < 18; i += 1) put(i, 255);
  put(2, unit(kind));
  if (kind == 1) { put(3, 27 + amount * 10); put(4, (41 - amount * 3) * (3 + loud) / 10); }
  if (kind == 2) { put(5, 48 - amount); put(9, amount * 127 / 10); put(10, 50 + amount + loud * 2); }
  if (kind == 3) { put(3, 57 + loud * 7); put(8, 36 + amount); put(11, 26 + tint / 6); }
  if (among(4, 6)) { put(3, 100); put(4, kind == 4 ? 2 : 9 - kind); put(5, tint); put(6, amount * 10); }
  put(255, kick);
}

function inv(x, y, w, h) {
  korg.file.frame(rec, 103, x + y * 128 + w * 8192 + h * 2097152);
}

function round(i, v, most) {
  let x = i % 4 * 32 + 1;
  let y = i / 4 * 27 + 21;
  korg.file.frame(rec, 104, x + y * 128 + (v < 0 ? -v : v) * 127 / most * 8192);
  korg.display.number(v, x + (v > 99 ? 13 : 14), y + 4);
}

function head() {
  korg.display.clear();
  korg.display.text("WASP KICK", 2, 1);
  korg.display.text(taken() ? "303" : mine() ? "ON" : "OFF", 62, 1);
  korg.display.textNumber("PART ", part + 1, 84, 1);
  inv(0, 0, 128, 9);
  for (let i = 1; i < 4; i += 1) korg.display.rect(i * 32, 10, 1, 54);
  korg.display.rect(0, 36, 128, 1);
}

function fxName(x) {
  if (taken()) korg.display.text("303", x + 2, 51);
  else if (fits(kind) == 0) korg.display.text("---", x + 2, 51);
  else korg.display.text(kind == 0 ? "OFF" : kind == 1 ? "DRIVE" : kind == 2 ? "LOUD" : kind == 3 ? "EQ" : kind == 4 ? "LPF" : kind == 5 ? "HPF" : "BPF", x, 51);
}

function drawSound() {
  korg.display.text("KICK", 2, 11);
  korg.display.text(busy == 1 ? "303" : mine() ? "ON" : "OFF", 3, 24);
  korg.display.text("PART", 35, 11);
  korg.display.number(part + 1, 35, 24);
  korg.display.text("TYPE", 66, 11);
  korg.display.text(type == 0 ? "TRIBE" : type == 1 ? "GABBR" : type == 2 ? "FRNCH" : "HTEK", 66, 24);
  korg.display.text("PUNCH", 98, 11);
  if (mine()) round(3, korg.parts[part].modDepth, 127);
  else korg.display.text("---", 99, 24);
  korg.display.text("TIME", 2, 38);
  if (mine()) round(4, korg.parts[part].modSpeed, 127);
  else korg.display.text("---", 3, 51);
  korg.display.text("TAIL", 35, 38);
  round(5, korg.parts[part].decay, 127);
  korg.display.text("DRIVE", 66, 38);
  if (fits(1)) round(6, kind == 1 ? amount : 0, 10);
  else korg.display.text("---", 67, 51);
  korg.display.text("IFX 2", 98, 38);
  fxName(98);
  if (mine()) inv(0, 21, 18, 13);
}

function drawMore() {
  korg.display.text("MOD 2", 1, 11);
  korg.display.text(dest == 0 ? "OFF" : dest == 1 ? "PITCH" : dest == 2 ? "OSC" : dest == 3 ? "FILT" : dest == 4 ? "LEVEL" : dest == 5 ? "PAN" : "IFX", 1, 24);
  korg.display.text("SHAPE", 34, 11);
  korg.display.text(shape == 0 ? "EG" : shape == 1 ? "SINE" : shape == 2 ? "TRI" : shape == 3 ? "SAW" : shape == 4 ? "SQR" : "S+H", 35, 24);
  korg.display.text("RATE", 66, 11);
  if (shape == 0) korg.display.text("TIME", 66, 24);
  else korg.display.textNumber("1/", 1 << rate, 66, 24);
  korg.display.text("AMT", 99, 11);
  round(3, swing, 10);
  korg.display.text("IFX 2", 1, 38);
  fxName(1);
  korg.display.text(kind == 3 ? "BASS" : among(4, 6) ? "RESO" : "AMT", 35, 38);
  round(5, amount, 10);
  korg.display.text(kind == 3 ? "HIGH" : among(4, 6) ? "FREQ" : "TONE", 66, 38);
  if (kind < 3) korg.display.text("---", 67, 51);
  else round(6, tint, 127);
  korg.display.text("VOL", 99, 38);
  if (among(4, 6)) korg.display.text("---", 99, 51);
  else round(7, loud, 10);
}

function draw() {
  head();
  if (page == 0) drawSound();
  else drawMore();
  inv(cell % 4 * 32 + (cell % 4 > 0 ? 1 : 0), 10 + cell / 4 * 27, cell % 4 > 0 ? 31 : 32, val ? 26 : 9);
}

// TAP kurz: naechste Seite. TAP halten: Hilfe, und das Rad nimmt dabei die letzte Aenderung zurueck
function assist() {
  korg.display.clear();
  korg.display.text("HILFE", 2, 1);
  inv(0, 0, 128, 9);
  korg.display.text(page == 0 ? "TYPE GIBT STARTWERTE" : "MOD 2 UND IFX 2", 3, 12);
  korg.display.text("RAD: AUSWAHL", 3, 22);
  korg.display.text("MENU, RAD: WERT", 3, 32);
  korg.display.text("EDIT < >: SEITE", 3, 42);
  korg.display.text("TAP+RAD: ZURUECK", 3, 51);
}
function show() {
  paint = 1;
}

// Ein anderes Pattern, dessen Part die Modulation nicht traegt, hat keine Kick: dann geht auch ihr Effekt raus und kommt mit ihr zurueck.
// Laeuft als Timer: "frame" kommt nur, solange die Seite offen ist.
function watch() {
  if (ready == 0 || on == 0) return;
  if (put(253, 0) == 0) { again(); return; }
  // die 303 nimmt sich den Part erst, wenn sie dort bleibt: ihr Rad PART laeuft auch nur vorbei
  wait = put(254, 0) == kick + 1 ? wait + 1 : 0;
  if (wait > 6) { off(); show(); return; }
  if (shown == 0 && load > 0) { load = 0; effect(); return; }
  if (korg.parts[kick].modType == TYPE) { punched = korg.parts[kick].modDepth; timed = korg.parts[kick].modSpeed; home = korg.read.pattern(); }
  let now = korg.parts[kick].modType == TYPE ? 1 : 0;
  if (now == live) return;
  live = now;
  if (kind > 0) put(255, kick);
  show();
}

function send() {
  record();
  korg.file.frame(rec, 108, 0);
  if (live == 1) nudge();
}

// Drei Sekunden nach dem Einschalten: bis dahin hat die Karte ihre eigenen Modulationen geladen
function boot() {
  ready = 1;
  if (on == 0) return;
  put(1, kick);
  put(0, 1);
  live = korg.parts[kick].modType == TYPE ? 1 : 0;
  send();
}

// Die Seite war aus (TAP + STOP oder ein Abbruch), ihr Part hat wieder seinen eigenen Klang. Im selben Pattern kommt die Kick, wie sie war
function again() {
  if (live == 1 && home == korg.read.pattern() && korg.parts[kick].modType != TYPE) {
    let p = part;
    let depth = punched;
    let speed = timed;
    on = 0;
    part = kick;
    if (begin() == 1) punch(depth, speed);
    part = p;
  } else boot();
  if (kind > 0) load = 6;
  show();
}

// Hoechstens eine Arbeit je Bild
korg.onEvent("frame", () => {
  if (mod > 0) { mod -= 1; if (mod == 0 && on == 1) { send(); return; } }
  if (load > 0) { load -= 1; if (load == 0) { effect(); return; } }
  if (tap > 0 && tap < 14) { tap += 1; if (tap == 14) { assist(); return; } }
  if (hush > 0) { hush -= 1; korg.file.frame(rec, 105, 0); }
  if (shown == 0 || paint == 0 || tap == 14) return;
  paint = 0;
  draw();
});

function to(v, d, least, most) {
  v += d;
  return v < least ? least : v > most ? most : v;
}

function wantFx() {
  if (kind > 0 && begin() == 1 && korg.parts[part].ifxOn == 0) korg.parts[part].ifxOn = 1;
  load = 6;
}

function preset() {
  if (begin() == 0) return;
  punch(deep[type], fast[type]);
  korg.parts[part].decay = tail[type];
  if (fits(1)) { kind = 1; amount = hard[type]; wantFx(); }
  mod = 2;
}

function turnKind(d) {
  let k = kind + d;
  while (k > 0 && k < 7 && fits(k) == 0) k += d;
  if (k < 0 || k > 6) return;
  kind = k;
  wantFx();
}

function turnSound(d, far) {
  if (cell == 0) { if (d > 0) begin(); else if (on == 1 && kick == part) off(); }
  if (cell == 1) part = (part + d + 16) % 16;
  if (cell == 2 && !taken()) { type = (type + d + 4) % 4; preset(); }
  if (cell == 3 && begin() == 1) korg.parts[part].modDepth = to(korg.parts[part].modDepth, far, 0, 127);
  if (cell == 4 && begin() == 1) korg.parts[part].modSpeed = to(korg.parts[part].modSpeed, far, 0, 127);
  if (cell == 5) korg.parts[part].decay = to(korg.parts[part].decay, far, 0, 127);
  if (cell == 6 && fits(1) && !taken()) {
    if (kind != 1) { if (d < 0) return; amount = 0; }
    amount = to(amount, d, 0, 10);
    kind = amount > 0 ? 1 : 0;
    wantFx();
  }
  if (cell == 7 && !taken()) turnKind(d);
}

function turnMore(d) {
  if (taken()) return;
  if (cell < 4) {
    if (cell == 0) dest = to(dest, d, 0, 6);
    if (cell == 1) shape = to(shape, d, 0, 5);
    if (cell == 2) rate = to(rate, d, 0, 6);
    if (cell == 3) swing = to(swing, d, -10, 10);
    if (dest > 0) begin();
    mod = 3;
    return;
  }
  if (cell == 4) { turnKind(d); return; }
  if (cell == 5) amount = to(amount, d, 0, 10);
  if (cell == 6) tint = to(tint, d * 4, 0, 127);
  if (cell == 7) loud = to(loud, d, 0, 10);
  wantFx();
}

// Ein neuer Griff an ein Feld merkt sich vorher alles
function remember(place) {
  if (place == spot && korg.millis() - turned < 2000) { turned = korg.millis(); return; }
  spot = place;
  turned = korg.millis();
  old[0] = mine() ? 1 : 0;
  old[1] = part;
  old[2] = type;
  old[3] = dest;
  old[4] = shape;
  old[5] = rate;
  old[6] = swing;
  old[7] = kind;
  old[8] = amount;
  old[9] = tint;
  old[10] = loud;
  old[11] = korg.parts[part].modDepth;
  old[12] = korg.parts[part].modSpeed;
  old[13] = korg.parts[part].decay;
  old[14] = korg.parts[part].ifxOn;
  old[15] = on == 1 && live == 1 && kick != part ? kick : -1;
  if (old[15] >= 0) { old[16] = korg.parts[kick].modDepth; old[17] = korg.parts[kick].modSpeed; }
}

function restore() {
  if (spot < 0) return;
  spot = -1;
  part = old[1];
  if (old[0] == 0 && mine()) off();
  type = old[2];
  dest = old[3];
  shape = old[4];
  rate = old[5];
  swing = old[6];
  kind = old[7];
  amount = old[8];
  tint = old[9];
  loud = old[10];
  if (old[0] == 1 && begin() == 1) punch(old[11], old[12]);
  if (old[15] >= 0) { part = old[15]; if (begin() == 1) punch(old[16], old[17]); part = old[1]; }   // sie war auf einem anderen Part
  korg.parts[part].decay = old[13];
  if (korg.parts[part].ifxOn != old[14]) korg.parts[part].ifxOn = old[14];
  if (mine()) mod = 2;
  load = 6;
  hush = 5;
}

korg.onEvent("ready", () => {
  korg.display.popups(0);
  on = korg.store.get(0, 0);
  kick = korg.store.get(1, 0);
  type = korg.store.get(2, 0);
  dest = korg.store.get(3, 0);
  shape = korg.store.get(4, 0);
  rate = korg.store.get(5, 3);
  swing = korg.store.get(6, 5);
  korg.after(3000, boot);
  korg.every(250, watch);
});

korg.onEvent("open", () => {
  shown = 1;
  for (let k = 10; k < 34; k += 1) if (k < 12 || k == 15 || k == 16 || k > 17) korg.passKeys(k, 1);   // SHIFT, PART, die Pad-Modi, Filtertasten und Takte bleiben bedienbar
  page = 0;
  cell = 0;
  val = 0;
  busy = 0;
  tap = 0;
  spot = -1;
  korg.keyHold(korg.key.TAP, 1);
  part = on == 1 ? kick : korg.selectedPart < 16 ? korg.selectedPart : 0;
  if (ready == 1 && on == 1 && put(253, 0) == 0) again();   // nach einem Abbruch der Seite
  show();
});

korg.onEvent("close", () => {
  shown = 0;
  if (mod > 0 && on == 1) send();
  if (load > 0) effect();
  mod = 0;
  load = 0;
  korg.keyHold(korg.key.TAP, 0);
  korg.store.set(0, on);
  korg.store.set(1, kick);
  korg.store.set(2, type);
  korg.store.set(3, dest);
  korg.store.set(4, shape);
  korg.store.set(5, rate);
  korg.store.set(6, swing);
  korg.store.save();
});

korg.onEvent("encoder", (index, delta) => {
  if (shown == 0 || index != 0 || ready == 0) return;
  korg.file.frame(rec, 105, 0);
  busy = 0;
  let d = delta > 0 ? 1 : -1;
  if (tap > 0) { tap = 15; restore(); show(); return; }
  if (val == 0) { cell = (cell + d + 8) % 8; show(); return; }
  remember(page * 8 + cell);
  if (page == 0) turnSound(d, delta);
  else turnMore(d);
  show();
});

function flip() {
  page = 1 - page;
  cell = 0;
  val = 0;
}

korg.onEvent("buttonPress", (key) => {
  if (shown == 0) return;
  korg.file.frame(rec, 105, 0);
  busy = 0;
  if (key == korg.key.TAP) { tap = 1; return; }
  if (key == korg.key.EDIT_RIGHT || key == korg.key.EDIT_LEFT) flip();
  if (key == korg.key.MENU) val = 1 - val;
  show();
});

korg.onEvent("buttonRelease", (key) => {
  if (key != korg.key.TAP || tap == 0) return;
  if (tap < 14) flip();
  tap = 0;
  show();
});

korg.onEvent("knob", (index, value) => { if (shown == 1) show(); });
korg.onEvent("patternChange", () => { kept = 0; pre(); spot = -1; if (shown == 1) show(); });
