/**
 * Modulation types of our own for the Baukasten, as .e2fx v2 values. A slot takes its source (0 envelope, 1 LFO) to a target (1 pitch, 2 OSC,
 * 3 filter, 8 level, 9 pan, 10 insert effect). `at` is the place they suit: how fast MOD. SPEED runs belongs to the place, not to the type.
 */
const none = { source: 2, target: 0, lo: 0, hi: 0, follow: 0 };
const mod = (name, at, description, depth, speed, curve, ...slots) => ({ kind: "mod", name, at, description, creator: "Wasptribe", depth, speed, curve,
  slots: Array.from({ length: 5 }, (_, i) => (slots[i] ? { source: slots[i][0], target: slots[i][1], lo: 0, hi: slots[i][2], follow: 1 } : { ...none })) });
export const MODULATIONS = [
  mod("W ACID PLUCK", 1, "Hüllkurve auf den Filter, dazu ein Hauch OSC EDIT: kurzer, bissiger Acid-Ton.", 100, 30, 2, [0, 3, 60], [0, 2, 14]),
  mod("W GABBER DROP", 2, "Pitch fällt schnell von ganz oben, Filter und Pegel schieben mit: harter Kick-Anschlag.", 110, 22, 2, [0, 1, 62], [0, 3, 36], [0, 8, 20]),
  mod("W FRENCH SCREAM", 7, "Hüllkurve im Takt auf Filter und OSC EDIT, dazu schnelles Vibrato: schreiende Leads.", 96, 26, 6, [0, 3, 48], [0, 2, 30], [1, 1, 8]),
  mod("W TRIBE ROLL", 43, "Fallender Sägezahn im Takt auf Filter und Pegel: rollende Bässe.", 90, 64, 0, [1, 3, 46], [1, 8, 24]),
  mod("W PUMP", 46, "Sägezahn im Takt, der den Pegel drückt und den Filter mitnimmt: klingt nach Sidechain.", 100, 64, 0, [1, 8, -48], [1, 3, -18]),
  mod("W PAN TANZ", 35, "Sinus im Takt auf Panorama, ganz leicht auf den Filter: Hats und Percussion wandern.", 90, 60, 6, [1, 9, 54], [1, 3, 10]),
  mod("W IFX WOBBLE", 36, "Sinus im Takt auf IFX EDIT: bewegt den Cutoff der W-Filter von selbst.", 100, 60, 6, [1, 10, 60]),
  mod("W HOOVER", 26, "Pitch zieht von unten hoch, dazu Vibrato: Rave-Hoover.", 80, 74, 6, [0, 1, -30], [1, 1, 12], [0, 3, 24]),
];
