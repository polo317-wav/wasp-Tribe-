/** The first pattern of the emulator. The worker sets it up in the running firmware by its own keys and dials. */
const every = (list, note = 60, vel = 96, gate = 48) => list.flatMap(i => [0, 16, 32, 48].map(b => [b + i, note, vel, gate]));
const LINE = [[36, 1, 0], [36, 0, 0], [48, 0, 1], [36, 0, 0], [39, 1, 0], [36, 0, 1], [34, 0, 0], [36, 0, 0], [36, 1, 0], [46, 0, 1], [48, 0, 0], [36, 0, 0], [43, 1, 1], [36, 0, 0], [39, 0, 1], [41, 0, 0]];
export const DEMO = {
  name: "Wespennest", last: 8,
  parts: [
    { part: 0, osc: 501, steps: every([0, 4, 8, 12]) }, { part: 2, osc: 506, steps: every([4, 12]) }, { part: 4, osc: 507, knobs: [[0, 130]], steps: every([0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15]) },
    { part: 5, osc: 508, knobs: [[0, 160]], steps: every([2, 6, 10, 14]) }, { part: 7, osc: 510, knobs: [[0, 170]], steps: every([3, 11, 14]) },
    // the acid voice: SAW, Acid LPF, resonance, envelope; velocity 127 is an accent, gate 255 slides into the next step
    { part: 8, osc: 1, press: [[26, 1, 0x20], [12, 6, 0x12]], knobs: [[3, 205], [4, 190], [8, 90], [0, 210]], cutoff: 42, steps: [0, 16, 32, 48].flatMap(b => LINE.map(([n, a, t], i) => [b + i, n + 12, a ? 127 : 84, t ? 255 : 60])) },
  ],
};
