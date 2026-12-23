/**
 * The Wasptribe filter pack: insert effects (IFX) made of the DSP unit I_filter (0x0a) that Korg's firmware
 * already has. The unit has five outputs: 0 LPF4 (24 dB/oct), 1 LPF3 (18 dB/oct), 2 LPF2 (12 dB/oct), 3 BPF, 4 HPF.
 * A second stage makes the slope steeper (another filter) or adds drive (I_acid_driver, 0x10).
 * IFX EDIT turns the cutoff. The part's own filter (OFF or one of 16 types) stays free, so both can run in series.
 *
 * Levels stay at or below those of the presets Korg ships for the same unit (drive output_level 11 at drive 122).
 */
export const OUT = { LPF4: 0, LPF3: 1, LPF2: 2, BPF: 3, HPF: 4 };
const filter = (stage, out, frequency, resonance) => ({
  stage, unit: 10, unitName: "I_filter", params: { dry_wet: 100, output_select: out, frequency, resonance },
});
const drive = (amount, level, stage = "ifx2") => ({
  stage, unit: 16, unitName: "I_acid_driver", params: { drive: amount, output_level: level },
});
const thru = { stage: "ifx2", unit: 0, unitName: "nofx_thru", params: {} };
const cut = (chain, low, high) => ({ source: 66, chain, param: 2, low, high });
const fx = (name, group, text, first, second, map) => ({ kind: "ifx", name, group, text, stages: [first, second], map });

export const FILTERS = [
  fx("W LPF12", "LPF", "12 dB/Okt, offen und weich (SEM-Richtung)", filter("ifx1", OUT.LPF2, 127, 30), thru, [cut(0, 2, 127)]),
  fx("W LPF12 RES", "LPF", "12 dB/Okt mit viel Resonanz", filter("ifx1", OUT.LPF2, 127, 96), thru, [cut(0, 2, 127)]),
  fx("W LPF18 TB", "LPF", "18 dB/Okt, Resonanz wie bei Acid-Linien", filter("ifx1", OUT.LPF3, 127, 100), thru, [cut(0, 2, 127)]),
  fx("W LPF24", "LPF", "24 dB/Okt, dunkel und satt (Ladder-Richtung)", filter("ifx1", OUT.LPF4, 127, 40), thru, [cut(0, 2, 127)]),
  fx("W LPF24 RES", "LPF", "24 dB/Okt mit viel Resonanz", filter("ifx1", OUT.LPF4, 127, 96), thru, [cut(0, 2, 127)]),
  fx("W LPF48", "LPF", "zweimal 24 dB/Okt, schneidet wie ein Messer", filter("ifx1", OUT.LPF4, 127, 30), filter("ifx2", OUT.LPF4, 127, 0), [cut(0, 2, 127), cut(1, 2, 127)]),
  fx("W HPF12", "HPF", "12 dB/Okt, sauber", filter("ifx1", OUT.HPF, 2, 10), thru, [cut(0, 2, 120)]),
  fx("W HPF12 RES", "HPF", "12 dB/Okt mit Resonanz für Risers", filter("ifx1", OUT.HPF, 2, 90), thru, [cut(0, 2, 120)]),
  fx("W HPF24", "HPF", "zweimal 12 dB/Okt, räumt den Bass ganz weg", filter("ifx1", OUT.HPF, 2, 30), filter("ifx2", OUT.HPF, 2, 0), [cut(0, 2, 120), cut(1, 2, 120)]),
  fx("W BPF", "BPF", "ein Band, breit", filter("ifx1", OUT.BPF, 64, 20), thru, [cut(0, 10, 120)]),
  fx("W BPF RES", "BPF", "ein Band, schmal und pfeifend", filter("ifx1", OUT.BPF, 64, 100), thru, [cut(0, 10, 120)]),
  fx("W BPF24", "BPF", "zwei Bandpässe hintereinander, steile Flanken", filter("ifx1", OUT.BPF, 64, 40), filter("ifx2", OUT.BPF, 64, 20), [cut(0, 10, 120), cut(1, 10, 120)]),
  fx("W BPF WIDE", "BPF", "HPF und LPF, das Fenster wandert", filter("ifx1", OUT.HPF, 30, 10), filter("ifx2", OUT.LPF4, 80, 10), [cut(0, 8, 96), cut(1, 52, 127)]),
  fx("W TB ACID", "ACID", "LPF18 mit Resonanz in den Acid Drive, für die 303", filter("ifx1", OUT.LPF3, 127, 100), drive(110, 11), [cut(0, 20, 127)]),
  fx("W WASP LPF", "ACID", "LPF12, dreckig übersteuert", filter("ifx1", OUT.LPF2, 127, 84), drive(122, 11), [cut(0, 2, 127)]),
  fx("W WASP HPF", "ACID", "HPF, dreckig übersteuert", filter("ifx1", OUT.HPF, 2, 84), drive(122, 11), [cut(0, 2, 120)]),
  fx("W WASP BPF", "ACID", "BPF, dreckig übersteuert", filter("ifx1", OUT.BPF, 64, 84), drive(122, 11), [cut(0, 10, 120)]),
  // Three styles. GABBER and FRENCH distort first and filter then, so the filter shapes the harmonics the drive makes; TRIBE filters first.
  // Gabber: the most drive there is and little resonance. A kick stays a wall, the filter takes the fizz or the bottom off.
  fx("W GABBER LPF", "STIL", "volle Zerre, dann 24 dB/Okt mit wenig Resonanz: dicke Kick, Höhen weg", drive(127, 9, "ifx1"), filter("ifx2", OUT.LPF4, 127, 24), [cut(1, 24, 127)]),
  fx("W GABBER HPF", "STIL", "volle Zerre, dann 12 dB/Okt: Kick dünn ziehen und wieder reinknallen", drive(127, 9, "ifx1"), filter("ifx2", OUT.HPF, 2, 30), [cut(1, 2, 96)]),
  fx("W GABBER BPF", "STIL", "volle Zerre durch ein mittiges Band: Hoover und Megafon", drive(127, 9, "ifx1"), filter("ifx2", OUT.BPF, 70, 44), [cut(1, 34, 104)]),
  // Tribe: a round 18 dB sweep with a lot of resonance, only warmed by the drive behind it, for rolling basses and long builds.
  fx("W TRIBE LPF", "STIL", "18 dB/Okt mit viel Resonanz, danach nur warm angezerrt: rollende Bässe", filter("ifx1", OUT.LPF3, 127, 90), drive(46, 11), [cut(0, 14, 120)]),
  fx("W TRIBE HPF", "STIL", "Hochpass mit singender Resonanz für lange Aufbauten", filter("ifx1", OUT.HPF, 2, 98), drive(46, 11), [cut(0, 2, 112)]),
  fx("W TRIBE BPF", "STIL", "schmales, pfeifendes Band für Percussion und Atmos", filter("ifx1", OUT.BPF, 64, 92), drive(46, 11), [cut(0, 18, 112)]),
  // French: a hard drive into a resonant filter that whistles on the harmonics, the range starts higher so that the fast kick keeps its punch.
  fx("W FRENCH LPF", "STIL", "harte Zerre, dann 18 dB/Okt mit schneidender Resonanz: Kick und Screech", drive(104, 9, "ifx1"), filter("ifx2", OUT.LPF3, 127, 84), [cut(1, 34, 127)]),
  fx("W FRENCH HPF", "STIL", "harte Zerre, dann Hochpass mit Resonanz: trockene, schnelle Offbeats", drive(104, 9, "ifx1"), filter("ifx2", OUT.HPF, 2, 78), [cut(1, 10, 108)]),
  fx("W FRENCH BPF", "STIL", "harte Zerre durch ein spitzes Band: schreiende Leads", drive(104, 9, "ifx1"), filter("ifx2", OUT.BPF, 76, 82), [cut(1, 44, 116)]),
];

/** The pack as a patch for the upstream patcher (format gelumpe-fx-append), appended behind the effects already there. */
export function filterPatch(units) {
  const used = { ifx_device: {}, mfx_device: {} };
  for (const f of FILTERS) for (const s of f.stages) {
    const id = `0x${s.unit.toString(16).padStart(2, "0")}`;
    used.ifx_device[id] = units.ifx_device[id];
  }
  return {
    format: "gelumpe-fx-append", version: 1, id: "wasp-filters", name: "Wasptribe Filterpaket",
    builds: ["hacktribe", "stock"], ram: [],
    presets: FILTERS.map(({ kind, name, stages, map }) => ({ kind, name, stages, map, creator: "Wasptribe" })),
    units: used,
  };
}
