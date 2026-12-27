/** WASP 303 and the wasp, compiled and run in the upstream browser model of the plugin runtime (no firmware needed). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { upstream } from "../tools/lib.mjs";
import { apps } from "../tools/patches.mjs";

const { compile } = await import(upstream("src/script/compiler.mjs"));
const { SimDevice } = await import(upstream("src/script/sim.mjs"));
const KEY = { TAP: 3, LEFT: 8, MENU: 9, RIGHT: 12, WRITE: 14 };

const menu = d => { d.post("buttonPress", KEY.MENU); d.post("buttonRelease", KEY.MENU); };
/** n fields on, from a page whose field is not taken; then the field is */
const field = (d, n) => { for (let i = 0; i < Math.abs(n); i++) d.post("encoder", 0, Math.sign(n)); menu(d); };
const tap = d => { d.post("buttonPress", KEY.TAP); d.post("buttonRelease", KEY.TAP); };

function open(which) {
  const [name, source] = apps()[which];
  const built = compile(source, { name });
  assert.equal(built.ok, true, JSON.stringify(built.errors));
  const device = new SimDevice();
  assert.equal(device.load(built.blob).ok, true);
  assert.deepEqual(device.run(5), []);
  assert.equal(device.openApp(device.apps[0].id), true);
  assert.deepEqual(device.run(5), []);
  return device;
}

test("both draw, and fit the place in the image", () => {
  for (const which of [0, 1, 2, 3, 4]) assert.ok(open(which).shown.some(Boolean));
  const sizes = apps().map(([name, source]) => compile(source, { name }).blob.length), info = sizes.pop(), kick = sizes.pop(), wasp = sizes.shift();
  const euclid = sizes.pop();
  assert.ok(sizes[0] <= 16384, String(sizes[0]));
  assert.ok(wasp <= 0x1000, String(wasp));   // and the dancing wasp too (BLECHY_BLOCK)
  assert.ok(info + euclid <= 0x8000, String(info + euclid));   // PAGES_AREA
  assert.ok(kick <= 0x2F00, String(kick));   // WASP KICK has a place of its own (MORE_START)
});

test("the wasp waves, dances and closes without a fault", () => {
  const d = open(0);
  d.post("play");
  for (let s = 0; s < 32; s++) { d.post("step", s); assert.deepEqual(d.run(2), []); }
  d.post("stop");
  d.closeApp();
  assert.deepEqual(d.run(5), []);
});

test("every row, the step page, EXIT and a running sequencer raise no fault", () => {
  const d = open(1);
  for (let row = 0; row < 6; row++) {
    menu(d);
    for (const delta of [1, -1, 1]) { d.post("encoder", 0, delta); assert.deepEqual(d.run(3), []); }
    menu(d); d.post("encoder", 0, 1);
    assert.deepEqual(d.run(2), []);
  }
  tap(d);
  for (let i = 0; i < 3; i++) {
    for (let pad = 0; pad < 16; pad++) { d.post("pad", pad, 1, 100); assert.deepEqual(d.run(2), []); d.post("pad", pad, 0, 0); }
    menu(d); d.post("encoder", 0, 1);
    tap(d);
  }
  d.closeApp();
  d.post("knob", 9, 200);
  for (let s = 0; s < 32; s++) { d.post("step", s % 16); assert.deepEqual(d.run(3), []); }
  d.post("buttonPress", KEY.WRITE);
  d.post("partChange", 4);
  d.post("patternChange", 3);
  d.post("stop");
  assert.deepEqual(d.run(5), []);
});

test("EUCLID: every row at both ends, TAP, a part change and a running sequencer raise no fault", () => {
  const d = open(2);
  for (let page = 0; page < 2; page++) {
    for (let row = 0; row < 6; row++) {
      menu(d);
      for (const delta of [-1, 1]) for (let i = 0; i < 40; i++) { d.post("encoder", 0, delta); assert.deepEqual(d.run(2), []); }
      menu(d); d.post("encoder", 0, 1);
    }
    tap(d);
  }
  tap(d); tap(d);
  for (let s = 0; s < 64; s++) { d.post("step", s); assert.deepEqual(d.run(2), []); }
  d.post("partChange", 4); d.post("patternChange", 3); d.post("stop");
  assert.deepEqual(d.run(5), []);
  d.closeApp();
  assert.deepEqual(d.run(5), []);
});

test("EUCLID: a line is written whole and still shown after a look at another part", () => {
  const picture = d => [...d.shown].join("");
  for (const wait of [1, 2, 3, 40]) {
    const d = open(2), api = d.runtime.scripts[0].api, set = api["korg.seq.setStep"], wrote = {};
    api["korg.seq.setStep"] = (part, step, note, velocity) => { if (note >= 0) (wrote[part] ??= {})[step] = note; return set(part, step, note, velocity); };
    tap(d); d.run(3);
    menu(d); d.post("encoder", 0, 1); d.run(3); menu(d); field(d, 2); d.run(3);
    d.post("encoder", 0, 1); d.run(wait);
    const before = picture(d);
    d.post("partChange", 4); d.run(20); d.post("partChange", 0); d.run(20);
    assert.ok(Object.keys(wrote[0]).length >= 12, `${wait}: ${Object.keys(wrote[0]).length}`);
    assert.equal(wrote[4], undefined);
    if (wait == 40) assert.equal(picture(d).slice(0, 58 * 1), before.slice(0, 58 * 1));
    d.closeApp(); d.run(2); d.openApp(d.apps[0].id); assert.deepEqual(d.run(20), []);
  }
});

test("WASP KICK: both pages at both ends, another part, a pattern without the kick, off and a reopened page raise no fault", () => {
  const d = open(3);
  menu(d); d.post("encoder", 0, 1); menu(d);
  assert.deepEqual(d.run(90), []);                       // it waits for the card first
  const calls = d.wasp = [];
  for (let page = 0; page < 2; page++) {
    for (let cell = 0; cell < 8; cell++) {
      menu(d);
      for (const delta of [1, -1, 12, -12]) for (let i = 0; i < 12; i++) { d.post("encoder", 0, delta); assert.deepEqual(d.run(2), []); }
      d.post("encoder", 0, 1);
      assert.deepEqual(d.run(10), []);
      menu(d); d.post("encoder", 0, 1);
      assert.deepEqual(d.run(2), []);
    }
    tap(d);
  }
  for (const key of [KEY.RIGHT, KEY.LEFT, KEY.LEFT, KEY.TAP, KEY.TAP]) { d.post("buttonPress", key); d.post("buttonRelease", key); assert.deepEqual(d.run(2), []); }
  d.post("play");
  for (let s = 0; s < 32; s++) { d.post("step", s % 16); d.post("knob", 5, s * 8); assert.deepEqual(d.run(3), []); }
  d.post("patternChange", 3); d.post("partChange", 4); d.post("stop");
  assert.deepEqual(d.run(20), []);
  d.post("encoder", 0, -1);
  assert.deepEqual(d.run(20), []);
  assert.ok(calls.some(c => c[0] === 108) && calls.some(c => c[0] === 109) && calls.some(c => c[0] === 107 && (c[1] & 255) === 255));
  d.closeApp();
  assert.deepEqual(d.run(20), []);
  assert.equal(d.openApp(d.apps[0].id), true);
  assert.deepEqual(d.run(20), []);
});

/** The page closed, a kick kept on the card: what goes to the machine part. */
function kept(values) {
  const [name, source] = apps()[3];
  const device = new SimDevice({ storage: { load: n => n === name ? { mask: 0x7F, values: Int32Array.from({ length: 16 }, (_, i) => values[i] ?? 0) } : null, save() {} } });
  device.wasp = [];
  assert.equal(device.load(compile(source, { name }).blob).ok, true);
  return device;
}

test("WASP KICK: after power-on it comes back by itself, three seconds later and with its page closed; off it sends nothing", () => {
  const d = kept([1, 4, 1, 3, 1, 3, 5]);
  assert.deepEqual(d.run(70), []);
  assert.equal(d.wasp.length, 0, "the card still loads");
  assert.deepEqual(d.run(20), []);
  assert.deepEqual(d.wasp.filter(c => c[0] === 107 && (c[1] & 255) < 2).map(c => c[1]), [1 + 4 * 256, 0 + 1 * 256]);
  const record = d.wasp.find(c => c[0] === 108)[2];
  const name = String.fromCharCode(...record.slice(0, 9)), slot = k => [0, 1, 3, 4, 5].map(i => record[40 + 8 * k + i]);
  assert.equal(name, "WASP KICK");
  assert.deepEqual([record[24], record[26], record[28], record[29], record[36], record[37]], [6, 1, 11, 11, 4, 64]);   // sine, by the beat at 1/8, the envelope's times
  assert.deepEqual([slot(0), slot(1), slot(2), slot(3)], [[0, 1, 0, 63, 1], [0, 8, 0, 16, 1], [0, 1, 0, 40, 1], [1, 3, 30, 30, 0]]);   // GABBER, MOD 2 on the filter
  const none = kept([0]);
  assert.deepEqual(none.run(120), []);
  assert.equal(none.wasp.length, 0);
});

test("WASP INFO: every page, the switches, the log and the hour's test raise no fault; STOP ends the test", () => {
  const d = open(4), calls = d.wasp = [];
  for (let page = 0; page < 5; page++) {
    for (let row = 0; row < 4; row++) {
      menu(d);
      for (const delta of [-1, 1]) if (page !== 3) { d.post("encoder", 0, delta); assert.deepEqual(d.run(3), []); }
      menu(d); if (page === 1) d.post("encoder", 0, 1); assert.deepEqual(d.run(2), []);
    }
    tap(d); assert.deepEqual(d.run(2), []);
  }
  assert.ok([1, 2, 3].every(p => calls.some(c => c[0] === 101 && c[1] === p * 16) && calls.some(c => c[0] === 101 && c[1] === 1 + p * 16)), "each page off and on");
  for (let i = 0; i < 3; i++) { tap(d); }
  d.post("encoder", 0, 1);
  assert.deepEqual(d.run(400), []);
  assert.ok(calls.some(c => c[0] === 101 && (c[1] & 15) === 3) && calls.some(c => c[0] === 101 && (c[1] & 15) === 5), "it opens pages and turns there");
  d.post("buttonPress", 1);
  assert.deepEqual(d.run(80), []);
  calls.length = 0;
  assert.deepEqual(d.run(80), []);
  assert.ok(!calls.some(c => c[0] === 101 && (c[1] & 15) === 5), "stopped");
  // TAP held and STOP, with the page closed: all three off, again: on
  d.closeApp(); d.run(3); calls.length = 0;
  d.post("buttonPress", KEY.TAP); d.post("buttonPress", 1); d.run(3); d.post("buttonRelease", KEY.TAP); d.run(2);
  assert.deepEqual(calls.filter(c => c[0] === 101).map(c => c[1]), [16, 32, 48]);
  d.post("buttonPress", KEY.TAP); d.post("buttonPress", 1); assert.deepEqual(d.run(3), []);
  assert.deepEqual(calls.filter(c => c[0] === 101).map(c => c[1]).slice(3), [17, 33, 49]);
});

test("TAP held: the help, and the main dial then takes the last change back", () => {
  const picture = d => [...d.shown].join("");
  for (const [which, cells] of [[1, [2, 3, 5, 7]], [2, [1, 2, 3, 4]], [3, [2, 3, 5, 6]]]) for (const cell of cells) {
    const d = open(which);
    d.run(90);                                              // WASP KICK waits for the card
    if (which !== 2) { menu(d); d.post("encoder", 0, 1); d.run(20); menu(d); }
    field(d, which === 2 ? cell - 1 : cell);
    d.run(60);
    const before = picture(d);
    for (let i = 0; i < 3; i++) { d.post("encoder", 0, 1); assert.deepEqual(d.run(2), []); }
    assert.deepEqual(d.run(30), []);
    assert.notEqual(picture(d), before, `${which} ${cell}: the dial changes something`);
    d.post("buttonPress", KEY.TAP);
    assert.deepEqual(d.run(20), []);
    const help = picture(d);
    assert.notEqual(help, before);
    d.post("encoder", 0, -1);
    assert.deepEqual(d.run(30), []);
    d.post("buttonRelease", KEY.TAP);
    assert.deepEqual(d.run(30), []);
    assert.equal(picture(d), before, `${which} ${cell}: back`);
  }
});

test("WASP INFO: a fast turn does not empty the log, a second one later does", () => {
  const [name, source] = apps()[4];
  const d = new SimDevice({ storage: { load: n => n === name ? { mask: 0x1F, values: Int32Array.from({ length: 16 }, (_, i) => [0, 1 + 7 * 8 + 9 * 256, 3 + 8][i] ?? 0) } : null, save() {} } });
  assert.equal(d.load(compile(source, { name }).blob).ok, true);
  assert.deepEqual(d.run(5), []);
  assert.equal(d.openApp(d.apps[0].id), true);
  tap(d); d.run(2); tap(d); d.run(3);
  const log = () => Array.from(d.runtime.scripts[0].store.values).slice(1, 3), full = log();
  assert.ok(full.every(Boolean));
  for (let i = 0; i < 6; i++) { d.post("encoder", 0, -1); d.run(1); }
  assert.deepEqual(log(), full);
  d.run(25); d.post("encoder", 0, -1); d.run(3);
  assert.deepEqual(log(), [0, 0]);
});

test("another pattern: back writes nothing of the last one into it", () => {
  for (const which of [1, 2, 3]) {
    const d = open(which);
    d.run(90);
    field(d, which === 1 ? 5 : 0);
    d.post("encoder", 0, 1); d.run(20);
    d.post("patternChange", 3); d.run(30);
    const hw = d.hardware ?? d.runtime.hardware, before = Array.from(hw.patternBlock(-1));
    d.post("buttonPress", KEY.TAP); d.run(3); d.post("encoder", 0, 1); d.run(2); d.post("buttonRelease", KEY.TAP);
    assert.deepEqual(d.run(30), []);
    assert.deepEqual(Array.from(hw.patternBlock(-1)), before, `page ${which}`);
  }
});

test("the dial alone changes nothing on a page: it chooses, MENU takes the field, EDIT < and > turn the page", () => {
  for (const [which, pages] of [[1, 5], [2, 2], [3, 2], [4, 5]]) {
    const d = open(which);
    d.run(90);
    const hw = d.hardware ?? d.runtime.hardware, all = () => Array.from(hw.patternBlock(-1)), shown = () => [...d.shown].join("") + JSON.stringify([...new Set(d.wasp.filter(c => c[0] === 103 || c[0] === 104).map(c => c[1]))]), first = [...d.shown].join(""), had = all();   // 103 and 104 draw on the display, which the model only writes down
    for (let i = 0; i < 9; i++) { if (which !== 4) d.post("encoder", 0, i < 8 ? 1 : -1); assert.deepEqual(d.run(4), []); }
    assert.deepEqual(all(), had, `page ${which}`);
    if (which === 1) { d.post("encoder", 0, 1); d.run(6); assert.equal([...d.shown].join(""), first, "eight on is where it began"); }
    const seen = new Set();
    for (let i = 0; i < pages; i++) { d.wasp = []; d.post("buttonPress", KEY.RIGHT); d.run(6); seen.add(shown()); }
    assert.equal(seen.size, pages, `page ${which}`);
    const last = shown();
    d.wasp = []; d.post("buttonPress", KEY.LEFT); d.run(6); assert.notEqual(shown(), last); d.wasp = []; d.post("buttonPress", KEY.RIGHT); d.run(6); assert.equal(shown(), last);
    if (which === 4) continue;
    d.wasp = []; menu(d); d.run(6); assert.notEqual(shown(), last, "a field that is taken looks different");
    d.post("encoder", 0, 1); assert.deepEqual(d.run(40), []);
    if (which === 2) assert.notDeepEqual(all(), had);
  }
});
