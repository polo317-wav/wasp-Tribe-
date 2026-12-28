/** The step that fills the SD card, on a made-up card in memory, and the ZIP it makes for the others. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { placeOf, plan, toCard, zip } from "../site/karte.mjs";

const bytes = t => new TextEncoder().encode(t);
function dir(name, tree = {}) {
  const kids = new Map(Object.entries(tree).map(([n, v]) => [n, v instanceof Uint8Array ? file(n, v) : dir(n, v)]));
  return { kind: "directory", name, kids, async *entries() { yield* [...kids]; }, async getDirectoryHandle(n) { if (!kids.has(n)) kids.set(n, dir(n)); return kids.get(n); }, async getFileHandle(n) { if (!kids.has(n)) kids.set(n, file(n, new Uint8Array())); return kids.get(n); } };
}
function file(name, data) { const f = { kind: "file", name, data, async getFile() { return new Blob([f.data]); }, async createWritable() { let next; return { async write(d) { next = d.arrayBuffer ? new Uint8Array(await d.arrayBuffer()) : d; }, async close() { f.data = next; } }; } }; return f; }
const read = (root, path) => { let h = root; for (const n of path.split("/")) h = h?.kids.get(n); return h?.data && new TextDecoder().decode(h.data); };
const old = () => dir("KARTE", { KORG: { hacktribe: { System: { "SYSTEM.VSB": bytes("alt") }, Sample: { "e2sSample.all": bytes("samples") }, "electribe_sampler_allpattern.e2sallpat": bytes("eins"), "zwei.e2sallpat": bytes("zwei"), ".DS_Store": bytes("x") } } });

test("each file finds its folder, others are refused", () => {
  assert.equal(placeOf("E2SSAMPLE.ALL"), "Sample/e2sSample.all"); assert.equal(placeOf("live.e2sallpat"), "live.e2sallpat"); assert.equal(placeOf("x.blech"), "Plugin/x.blech"); assert.equal(placeOf("bild.jpg"), null);
});
test("a card with Hacktribe: the folder is made, samples and all patterns come along, the old folder stays", async () => {
  const c = old(), r = await toCard(c, { firmware: bytes("neu"), files: new Map(), now: "hacktribe", ask: () => assert.fail("asked") });
  assert.deepEqual([r.copied, r.saved], [3, true]); const h = "KORG/wasptribe/";
  assert.equal(read(c, `${h}Sample/e2sSample.all`), "samples"); assert.equal(read(c, `${h}zwei.e2sallpat`), "zwei"); assert.equal(read(c, `${h}System/SYSTEM.VSB`), "neu"); assert.equal(read(c, `${h}.DS_Store`), undefined);
  assert.equal(read(c, "KORG/hacktribe/System/SYSTEM.VSB"), "neu"); assert.equal(read(c, "KORG/hacktribe/System/SYSTEM_vorher.VSB"), "alt"); assert.equal(read(c, "KORG/hacktribe/Sample/e2sSample.all"), "samples");
  const again = await toCard(c, { firmware: bytes("neu"), files: new Map(), now: "hacktribe", ask: () => assert.fail("asked") }); assert.deepEqual([again.copied, again.kept, again.saved], [0, 3, false]);
});
test("a file of the person's own wins, and replaces one on the card only after a yes", async () => {
  const c = old(), mine = new Map([["Sample/e2sSample.all", bytes("meine")]]);
  await toCard(c, { firmware: null, files: mine, now: "hacktribe", ask: () => assert.fail("asked") }); assert.equal(read(c, "KORG/wasptribe/Sample/e2sSample.all"), "meine");
  const other = new Map([["Sample/e2sSample.all", bytes("andere")]]); let asked;
  assert.equal(await toCard(c, { firmware: null, files: other, now: "wasptribe", ask: n => { asked = n; return false; } }), null); assert.deepEqual(asked, ["e2sSample.all"]); assert.equal(read(c, "KORG/wasptribe/Sample/e2sSample.all"), "meine");
  await toCard(c, { firmware: null, files: other, now: "wasptribe", ask: () => true }); assert.equal(read(c, "KORG/wasptribe/Sample/e2sSample.all"), "andere");
});
test("the folder KORG itself may be picked", async () => { const c = old(); await toCard(c.kids.get("KORG"), { firmware: bytes("neu"), files: new Map(), now: "hacktribe", ask: () => true }); assert.equal(read(c, "KORG/wasptribe/System/SYSTEM.VSB"), "neu"); assert.equal(c.kids.get("KORG").kids.has("KORG"), false); });
test("the ZIP unpacks with its folders", async () => {
  const at = mkdtempSync(join(tmpdir(), "karte-")), z = join(at, "a.zip"); writeFileSync(z, Buffer.from(await zip([["KORG/wasptribe/Gif/", new Uint8Array()], ["KORG/wasptribe/System/SYSTEM.VSB", bytes("neu")]]).arrayBuffer()));
  const out = execFileSync("python3", ["-I", "-c", "import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); print(z.testzip(), [(i.filename,i.is_dir()) for i in z.infolist()], z.read('KORG/wasptribe/System/SYSTEM.VSB'))", z]).toString().trim(); rmSync(at, { recursive: true });
  assert.equal(out, "None [('KORG/wasptribe/Gif/', True), ('KORG/wasptribe/System/SYSTEM.VSB', False)] b'neu'");
});

test("the blue one: the file is marked for the firmware that runs, our own folder takes the Sampler's mark, nothing of Korg's blue folder is copied", async () => {
  const fw = new Uint8Array(0x40).fill(7), back = bytes("korg blau"); fw[0x12] = 0x53; fw[0x2e] = 0x24; const mark = d => [d[0x12], d[0x2e]];
  for (const [now, folder, want] of [["electribe", "electribe", [0, 0x23]], ["blechtribe-synth", "blechtribe", [0, 0x23]], ["hacktribe", "hacktribe", [0x53, 0x24]], ["blechtribe", "blechtribe", [0x53, 0x24]], ["wasptribe", "wasptribe", [0x53, 0x24]]]) {
    const out = new Map(plan({ firmware: fw, files: new Map(), now, blue: true, back }));
    assert.deepEqual(mark(out.get(`${folder}/System/SYSTEM.VSB`)), want, now); assert.deepEqual(mark(out.get("wasptribe/System/SYSTEM.VSB")), [0x53, 0x24]); assert.equal(out.get("wasptribe/Rueckweg/SYSTEM.VSB"), back);
    const c = dir("KARTE", { KORG: { [folder]: { "x.e2allpat": bytes("blau") } } }); await toCard(c, { firmware: fw, files: new Map(), now, blue: true, back, ask: () => assert.fail("asked") });
    const sys = p => c.kids.get("KORG").kids.get(p).kids.get("System").kids.get("SYSTEM.VSB").data; assert.deepEqual(mark(sys(folder)), want, now); assert.deepEqual(mark(sys("wasptribe")), [0x53, 0x24]); assert.equal(read(c, "KORG/wasptribe/Rueckweg/SYSTEM.VSB"), "korg blau");
    if (want[0] === 0) assert.equal(read(c, "KORG/wasptribe/x.e2allpat"), undefined);
  }
  assert.deepEqual(mark(fw), [0x53, 0x24]);
});
