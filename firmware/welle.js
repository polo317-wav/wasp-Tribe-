// Wellenform. Seite 1: das Sample des gewaehlten Parts. Seite 2: der ganze Track, links oben, rechts unten.
// Leise Samples werden auf volle Hoehe gezogen. EDIT blaettert, ein Pad waehlt den Part, EXIT schliesst.
korg.app("WELLENFORM", "TOOLS");

const buf = new Array(132);
let shown = 0;
let page = 0;
let part = 0;
let slot = -1;
let real = 0;
let col = 0;
let edge = 0;
let peak = 0;
let high = 1;
let seed = 1;

function tri(p) {
  p = p & 255;
  return p < 128 ? p - 64 : 191 - p;
}

// Schwingung eines Oszillators, nur als Skizze: Form 0 Saw, 1 Puls, 2 Dreieck, 3 Sinus, 4 Rauschen
function form() {
  if (slot >= 12 && slot < 18 || slot == 29) return 4;
  if (slot < 12) return slot % 4;
  if (slot < 26) return (slot - 18) % 4;
  if (slot < 30) return slot == 28 ? 1 : 2;
  if (slot < 34) return slot - 30;
  if (slot < 142) return (slot - 34) / 27;
  return (slot - 142) / 33;
}

function sketch(x) {
  let f = form();
  let p = x * 6 & 255;
  if (f == 0) return p / 2 - 64;
  if (f == 1) return p < 128 ? 60 : -60;
  if (f == 2) return tri(p);
  if (f == 3) { let t = tri(p); let a = t < 0 ? -t : t; return t * (128 - a) / 64; }
  seed = (seed * 1103 + 12345) & 0xFFFFFF;
  return (seed >> 8) % 120 - 60;
}

function head() {
  korg.display.clear();
  if (page == 0) {
    korg.display.textNumber("PART ", part + 1, 2, 1);
    korg.display.textNumber(slot >= 274 || real == 1 ? "SMP " : "OSC ", slot + 1, 54, 1);
    if (real == 0 && slot >= 274) korg.display.text("LEER", 52, 32);
  } else {
    korg.display.text("GANZER TRACK", 2, 1);
  }
  korg.display.text(page == 0 ? "1/2" : "2/2", 108, 1);
  korg.file.frame(buf, 103, 128 * 8192 + 9 * 2097152);
}

function load() {
  part = korg.selectedPart;
  if (part > 15) part = 0;
  slot = korg.parts[part].sample;
  real = korg.file.frame(buf, 100, part);
  if (real != 1) real = 0;
  high = 1;
  for (let i = 0; i < 128 && real == 1; i += 1) if (buf[i] > high) high = buf[i];
  col = 0;
  head();
}

function wave() {
  if (part != korg.selectedPart && korg.selectedPart < 16 || slot != korg.parts[part].sample) load();
  if (real == 0 && slot >= 274) return;
  for (let i = 0; i < 24 && col < 128; i += 1) {
    if (real == 1) {
      let h = buf[col] * 25 / high;
      korg.display.rect(col, 36 - h, 1, h * 2 + 1);
    } else {
      let y = 36 - sketch(col) * 24 / 64;
      let a = col == 0 ? y : edge;
      if (a > y) korg.display.rect(col, y, 1, a - y + 1);
      else korg.display.rect(col, a, 1, y - a + 1);
      edge = y;
    }
    col += 1;
  }
}

function track() {
  let v = korg.file.frame(buf, 101, 0);
  let l = (v >> 8 & 127) * 24 / 127;
  let r = (v & 127) * 24 / 127;
  if (peak == 1) { korg.display.rect(col, 62, 1, 2); peak = 0; }
  korg.display.rect(col, 35 - l, 1, l + 1);
  korg.display.rect(col, 36, 1, r + 1);
  col = (col + 1) % 128;
  korg.display.clearRect(col, 10, 4, 54);
}

korg.onEvent("open", () => { shown = 1; page = 0; load(); });
korg.onEvent("close", () => { shown = 0; });
korg.onEvent("frame", () => {
  if (shown == 0) return;
  if (page == 0) wave();
  else track();
});
korg.onEvent("beat", () => { peak = 1; });
korg.onEvent("buttonPress", (key) => {
  if (shown == 0) return;
  if (key != korg.key.EDIT_RIGHT && key != korg.key.EDIT_LEFT) return;
  page = 1 - page;
  col = 0;
  if (page == 0) load();
  else head();
});
