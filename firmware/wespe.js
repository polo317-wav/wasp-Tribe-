// Die tanzende Wespe, letzte Seite im Menuering. Sie winkt und gruesst; laeuft das Pattern, tanzt sie auf den Steps.
korg.app("Wespe", "GAMES");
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
  if (f == 4) korg.display.bitmap(w4, 0, 0, W);
  if (f == 5) korg.display.bitmap(w5, 0, 0, W);
  // Sprechblase
  let y = playing == 1 ? 3 : 8;
  let h = playing == 1 ? 57 : 27;
  korg.display.rect(56, y, 72, h);
  korg.display.clearRect(57, y + 1, 70, h - 2);
  korg.display.rect(53, 20, 3, 1);
  korg.display.rect(54, 19, 2, 3);
  if (playing == 1) {
    korg.display.text("Altaa, dit", 60, 7);
    korg.display.text("schiebt ja", 60, 17);
    korg.display.text("richtsch", 60, 27);
    korg.display.text("meen", 60, 37);
    korg.display.text("Freund!!!!", 60, 47);
  } else {
    korg.display.text("Hauste rinn", 60, 12);
    korg.display.text("meen Akhi", 60, 23);
  }
}

korg.onEvent("open", () => {
  shown = 1;
  last = -1;
  playing = korg.transport == 1 || korg.transport == 4 ? 1 : 0;
});
korg.onEvent("close", () => { shown = 0; });
korg.onEvent("frame", () => {
  if (shown == 0) return;
  if (playing == 1) draw(beat % 2 == 1 ? 3 + beat / 2 % 2 * 2 : 2 + beat / 2 % 2 * 2);
  else draw(korg.millis() / 300 % 2);
});
korg.onEvent("step", (s) => { beat = s / 2; });
korg.onEvent("play", () => { playing = 1; last = -1; });
korg.onEvent("stop", () => { playing = 0; last = -1; });
