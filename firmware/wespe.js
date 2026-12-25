// Die tanzende Wespe, letzte Seite im Menuering. Gruessen tut sie nur beim Ausschalten (tools/goodbye.py).
korg.app("Wespe", "GAMES");
// Sie tanzt im Tempo: ein Bild je Sechzehntel, vier Bilder je Schlag. Ohne PLAY zaehlt die Uhr mit dem Tempo des Patterns.
// @@FRAMES@@
let shown = 0;
let playing = 0;
let beat = 0;
let last = -1;

function draw(f) {
  if (f == last) return;
  last = f;
  korg.display.clear();
  if (f == 0) korg.display.bitmap(w0, 0, 0, W);
  if (f == 1) korg.display.bitmap(w1, 0, 0, W);
  if (f == 2) korg.display.bitmap(w2, 0, 0, W);
  if (f == 3) korg.display.bitmap(w3, 0, 0, W);
  // Sprechblase
  korg.display.rect(56, 3, 72, 57);
  korg.display.clearRect(57, 4, 70, 55);
  korg.display.rect(53, 20, 3, 1);
  korg.display.rect(54, 19, 2, 3);
  korg.display.text("Altaa, dit", 60, 7);
  korg.display.text("schiebt ja", 60, 17);
  korg.display.text("richtsch", 60, 27);
  korg.display.text("meen", 60, 37);
  korg.display.text("Freund!!!!", 60, 47);
}

korg.onEvent("open", () => {
  shown = 1;
  for (let k = 10; k < 34; k += 1) if (k < 12 || k == 15 || k == 16 || k > 17) korg.passKeys(k, 1);   // SHIFT, PART, die Pad-Modi, Filtertasten und Takte bleiben bedienbar
  last = -1;
  playing = korg.transport == 1 || korg.transport == 4 ? 1 : 0;
});
korg.onEvent("close", () => { shown = 0; });
korg.onEvent("frame", () => { if (shown == 1) draw(playing == 1 ? beat % 4 : korg.millis() % 600000 * korg.tempo / 150000 % 4); });
korg.onEvent("step", (s) => { beat = s; });
korg.onEvent("play", () => { playing = 1; });
korg.onEvent("stop", () => { playing = 0; });
