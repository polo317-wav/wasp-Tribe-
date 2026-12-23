/** The guided tour: one list for the page (site/page.js) and for docs/tutorial.md. `when` gets the state now and at the start of the step. */
export const TUTORIAL = [
  { title: "Einschalten", here: "Wähle die ZIP oder die SYSTEM.VSB. Beim ersten Mal legt der Emulator einen Beat an.", aim: "#lcd,#need", when: s => s.ready, device: "Den Ein-Knopf hinten halten, bis der Wespenkopf kommt." },
  { title: "Starten", here: "Drück PLAY. Der Beat läuft.", aim: "#play", when: s => s.playing, device: "PLAY startet, STOP hält an. SHIFT + PLAY springt an den Anfang." },
  { title: "Einen Part anspielen", here: "Drück TRIGGER und tippe auf Pad 1. Das ist die Kick, das Pad leuchtet blau.", aim: "#m-trigger", when: s => s.trigger && s.part === 0, device: "Taste TRIGGER, dann ein Pad. Jedes der 16 Pads ist ein Part mit eigenem Klang." },
  { title: "Schritte setzen", here: "Drück SEQUENCER und tippe ein Pad an. Rot heißt: hier spielt der Part.", aim: "#m-steps", when: (s, a) => s.seq && s.steps !== a.steps, device: "Taste SEQUENCER, dann die Pads. Die Tasten 1 bis 4 wechseln den Takt." },
  { title: "Zur Acid-Stimme", here: "Drück wieder TRIGGER und wähle Pad 9.", aim: "#pad8", when: s => s.part === 8, device: "Ein Pad im Modus TRIGGER wählt den Part gleich mit." },
  { title: "Filter wechseln", here: "Drück LPF, HPF oder BPF. Jeder weitere Druck nimmt den nächsten Filter.", aim: "#filterkeys", when: (s, a) => s.filter !== a.filter, device: "Die Tasten LPF, HPF und BPF tun genau dasselbe: electribe, MS20, MG, P5, OB, Acid." },
  { title: "Cutoff drehen", here: "Zieh CUTOFF nach oben und unten.", aim: "#kn-cutoff", when: (s, a) => Math.abs(s.cutoff - a.cutoff) > 8, device: "Encoder CUTOFF, daneben RESONANCE und EG INT." },
  { title: "WASP 303", here: "Drück WASP 303 öffnen. Geh mit EDIT zu NEW LINE und dreh am Hauptrad: Jede Raste würfelt eine Linie.", aim: "#own", when: (s, a) => s.steps !== a.steps, device: "MENU, mit EDIT bis WASP, MENU, mit EDIT bis WASP 303, MENU. TAP zeigt die Steps, die Pads setzen Slide und Accent." },
  { title: "Effekt mit dem Finger", here: "Halt den Finger auf das Touchpad und zieh ihn herum.", aim: "#touch", when: (s, a) => s.touching && s.x !== a.x, device: "Taste MASTER FX, dann das Touchpad. MFX HOLD hält den Effekt." },
  { title: "Eigene Samples", here: "Pack im Sample-Packer deine Samples in eine e2sSample.all. Mit In den Emulator liegen sie gleich auf der Karte.", aim: "#packer", device: "Datei nach KORG/wasptribe/Sample/ auf die Karte legen, Electribe neu einschalten. Samples ab Platz 501 findest du am Rad SAMPLE/OSC." },
];
