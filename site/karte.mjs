/**
 * The Baukasten's last step: everything into the folder KORG/wasptribe, straight onto the SD card where the browser can (Chrome and Edge on a
 * computer, after the person has picked the card), or as a ZIP with the folders for all others. What the firmware in use has in its own
 * folder (samples, pattern backups, plugins, settings) is copied over, and nothing that is there already is replaced without asking.
 */
export const HOME = "wasptribe", NOW = { "electribe sampler": "Korgs Original", hacktribe: "Hacktribe", blechtribe: "BLECHTRIBE", wasptribe: "Wasptribe" };
/** For the blue Electribe 2: what runs on it now, the folder it looks into and the mark it takes. Korg's blue firmware only takes a file marked blue, Sampler code only one marked Sampler; a wrong one is refused before anything is written. */
export const NOW_BLUE = { "electribe": ["Korgs Original", "electribe", true], "blechtribe-synth": ["BLECHTRIBE (Klang 1 ist SubBeef)", "blechtribe", true], "hacktribe": ["Hacktribe", "hacktribe", false], "blechtribe": ["BLECHTRIBE (Klang 1 ist SAW)", "blechtribe", false], "wasptribe": ["Wasptribe", "wasptribe", false] };
const marked = (b, blue) => { if (!blue) return b; const out = Uint8Array.from(b); out[0x12] = 0x00; out[0x2e] = 0x23; return out; };
const FOLDERS = ["Sample", "Plugin", "Presets", "Gif", "System"], FIRMWARE = "SYSTEM.VSB", BEFORE = "SYSTEM_vorher.VSB";

/** Where a file belongs in KORG/wasptribe, null when the Electribe has no use for it. */
export function placeOf(name) {
  if (/^e2sSample\.all$/i.test(name)) return "Sample/e2sSample.all";
  if (/^e2sPlugin\.all$/i.test(name)) return "Plugin/e2sPlugin.all";
  if (/^e2sFx\.all$/i.test(name)) return "Presets/e2sFx.all";
  if (/^e2sCustom\.all$/i.test(name)) return "e2sCustom.all";
  if (/\.blech$/i.test(name)) return `Plugin/${name}`;
  if (/\.wav$/i.test(name)) return `Sample/${name}`;
  if (/\.(e2sallpat|e2spat)$/i.test(name)) return name;
  return null;
}
/** The files of the card: [path below KORG, content]. The new firmware goes where the one in use looks for it, and into our own folder. */
export function plan({ firmware, files, now, blue = false, back = null }) {
  const [, folder, mark] = blue ? NOW_BLUE[now] : [, now, false];
  const out = [...files].map(([to, data]) => [`${HOME}/${to}`, data]);
  if (firmware) for (const dir of new Set([folder, HOME])) out.push([`${dir}/System/${FIRMWARE}`, dir === folder ? marked(firmware, mark) : firmware]);
  if (back) out.push([`${HOME}/Rueckweg/${FIRMWARE}`, back]);
  return out;
}

let table;
function crc(b) { table ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; }); let c = -1; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; }
/** A ZIP without compression: [path, bytes], a path ending in / is an empty folder. */
export function zip(entries, date = new Date()) {
  const parts = [], list = []; let at = 0; const day = (date.getFullYear() - 1980) << 9 | (date.getMonth() + 1) << 5 | date.getDate(), time = date.getHours() << 11 | date.getMinutes() << 5 | date.getSeconds() >> 1;
  const head = (sign, central, name, data, sum) => { const h = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0; h.setUint32(0, sign, true); if (central) h.setUint16(4, 20, true); h.setUint16(4 + o, 20, true); h.setUint16(6 + o, 0x800, true); h.setUint16(10 + o, time, true); h.setUint16(12 + o, day, true); h.setUint32(14 + o, sum, true); h.setUint32(18 + o, data.length, true); h.setUint32(22 + o, data.length, true); h.setUint16(26 + o, name.length, true); return h; };
  for (const [path, data] of entries) {
    const name = new TextEncoder().encode(path), sum = crc(data), c = head(0x02014b50, true, name, data, sum); c.setUint32(38, path.endsWith("/") ? 0x10 : 0, true); c.setUint32(42, at, true);
    parts.push(head(0x04034b50, false, name, data, sum), name, data); list.push(c, name); at += 30 + name.length + data.length;
  }
  const size = list.reduce((n, p) => n + (p.byteLength ?? p.length), 0), end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...list, end], { type: "application/zip" });
}

const find = async (dir, name) => { for await (const [n, h] of dir.entries()) if (n.toLowerCase() === name.toLowerCase()) return h; return null; };       // the card does not tell capitals apart
const folder = async (dir, name) => { const h = await find(dir, name); if (h?.kind === "file") throw new Error(`${name} ist auf der Karte eine Datei, kein Ordner.`); return h ?? dir.getDirectoryHandle(name, { create: true }); };
async function put(dir, name, data) {
  const h = await find(dir, name) ?? await dir.getFileHandle(name, { create: true }), w = await h.createWritable(); await w.write(data); await w.close();
  const size = data.size ?? data.length; if ((await h.getFile()).size !== size) throw new Error(`${name} kam nicht ganz auf der Karte an. Ist sie voll?`);
}
const equal = async (file, data) => { const n = data.size ?? data.length; if (file.size !== n) return false; const a = new Uint8Array(await file.arrayBuffer()), b = data.arrayBuffer ? new Uint8Array(await data.arrayBuffer()) : data; for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };

/** Writes onto the card. `root` is the card or its folder KORG; ask(names) says whether these files may be replaced. Returns what was done. */
export async function toCard(root, { firmware, files, now, ask, blue = false, back = null, say = () => {} }) {
  // what the blue one's own firmware keeps in its folder is of another kind: nothing of it is copied
  const [, at0, mark] = blue ? NOW_BLUE[now] : [, now, false]; if (back) files = new Map([...files, [`Rueckweg/${FIRMWARE}`, back]]);
  const korg = /^KORG$/i.test(root.name) ? root : await folder(root, "KORG"), old = at0 === HOME || mark ? null : await find(korg, at0);
  const home = await folder(korg, HOME), done = { copied: 0, kept: 0, written: 0, replaced: 0, saved: false }; for (const f of FOLDERS) await folder(home, f);
  // the person's own files first: they win over what lies in the old folder
  const want = plan({ firmware: null, files, now: HOME }).map(([p, d]) => [p.split("/").slice(1), d]), differ = [];
  const at = async (path, make) => { let d = home; for (const n of path.slice(0, -1)) { d = make ? await folder(d, n) : await find(d, n); if (!d) return null; } return d; };
  for (const [path, data] of want) { const h = await at(path).then(d => d && find(d, path.at(-1))); if (h && !(await equal(await h.getFile(), data))) differ.push(path.at(-1)); }
  if (differ.length && !(await ask(differ))) return null;
  for (const [path, data] of want) { say(path.at(-1)); await put(await at(path, true), path.at(-1), data); done.written++; }
  done.replaced = differ.length;
  const over = async (from, to, top) => { for await (const [name, h] of from.entries()) {
    if (name.startsWith(".") || (top && /^(System|System Volume Information)$/i.test(name))) continue;
    if (h.kind === "directory") { await over(h, await folder(to, name), false); continue; }
    if (await find(to, name)) { done.kept++; continue; }
    say(name); await put(to, name, await h.getFile()); done.copied++;
  } };
  if (old?.kind === "directory") await over(old, home, true);
  if (firmware) for (const dir of new Set([HOME, at0])) {
    const mine = dir === at0 ? marked(firmware, mark) : firmware;
    const sys = await folder(await folder(korg, dir), "System"), h = await find(sys, FIRMWARE); say(FIRMWARE);
    if (h) { const f = await h.getFile(); if (await equal(f, mine)) continue; if (!(await find(sys, BEFORE))) { await put(sys, BEFORE, f); done.saved = true; } }
    await put(sys, FIRMWARE, mine);
  }
  return done;
}

/** The step on the page. `built()` gives the firmware made above, `effects()` the e2sFx.all made above, null when there is none. */
export function card({ $, el, built, effects, blue = () => false, back = () => null }) {
  const files = new Map(), say = t => { $("cmsg").textContent = t; }, direct = typeof window.showDirectoryPicker === "function";
  let shown = null; const choose = () => { if (shown === blue()) return; shown = blue(); $("cnow").textContent = ""; for (const [k, t] of Object.entries(shown ? NOW_BLUE : NOW)) $("cnow").append(el("option", { value: k, textContent: shown ? t[0] : t })); $("cnow").value = shown ? "electribe" : "hacktribe"; };
  const alone = n => blue() && n === "electribe" ? " Im Ordner KORG/electribe/System darf keine BOOT.VSB, USER.VSB oder PCM.VSB liegen." : "";
  $("cwrite").hidden = $("chow").hidden = !direct; $("cwhy").hidden = direct;
  const all = () => { const m = new Map(files), fx = effects(); if (fx && !m.has("Presets/e2sFx.all")) m.set("Presets/e2sFx.all", fx); return m; };
  const mb = d => { const n = d.size ?? d.length; return n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} kB`; };
  function draw() {
    choose(); const ul = $("clist"), fw = built(); ul.textContent = ""; const row = (name, data, off) => ul.append(el("li", {}, el("span", { textContent: `${name}, ${mb(data)}` }), ...(off ? [el("button", { className: "btn", textContent: "Weg", "aria-label": `${name} weg`, onclick: off })] : [])));
    if (fw) row(FIRMWARE, fw.bytes); if (back()) row(`Rueckweg/${FIRMWARE}`, back()); for (const [to, data] of all()) row(to, data, files.has(to) ? () => { files.delete(to); draw(); } : null);
    $("cnone").hidden = ul.children.length > 0; $("czip").disabled = !ul.children.length;
  }
  function add(name, data) { const to = placeOf(name); if (!to) return false; files.set(to, data); draw(); return true; }
  $("cfiles").onchange = e => { const bad = [...e.target.files].filter(f => !add(f.name, f)).map(f => f.name); e.target.value = ""; say(bad.length ? `Damit kann die Electribe nichts anfangen: ${bad.join(", ")}` : ""); };
  const busy = on => { for (const id of ["cwrite", "czip"]) $(id).disabled = on; if (!on) draw(); };
  $("cwrite").onclick = async () => {
    let root; try { root = await window.showDirectoryPicker({ id: "karte", mode: "readwrite" }); } catch (e) { if (e.name !== "AbortError") say("Der Browser lässt diesen Ordner nicht zu. Wähl auf der Karte den Ordner KORG."); return; }
    busy(true);
    try {
      const now = $("cnow").value, r = await toCard(root, { firmware: built()?.bytes ?? null, files: all(), now, blue: blue(), back: back(), say: n => say(`Schreibe ${n} ... Karte nicht rausziehen.`), ask: names => window.confirm(`Auf der Karte liegt schon etwas anderes. Ersetzen? ${names.join(", ")}`) });
      if (!r) say("Nichts geschrieben."); else say(`Fertig. ${r.copied} Dateien aus dem Ordner von ${blue() ? NOW_BLUE[now][0] : NOW[now]} übernommen, ${r.written} neu dazugelegt, ${r.kept} waren schon da.${r.saved ? ` Die alte Firmware liegt daneben als ${BEFORE}.` : ""} Karte jetzt sicher auswerfen.${alone(now)}`);
    } catch (e) { say(e.name === "NotAllowedError" ? "Der Browser darf nicht auf die Karte schreiben. Erlaub es und versuch es noch einmal." : e.name === "QuotaExceededError" ? "Die Karte ist voll." : `Das hat nicht geklappt: ${e.message}`); }
    busy(false);
  };
  $("czip").onclick = async () => {
    busy(true); say("Packe die ZIP ...");
    try {
      const out = plan({ firmware: built()?.bytes ?? null, files: all(), now: $("cnow").value, blue: blue(), back: back() }), have = new Set(out.map(([p]) => p.split("/").slice(0, 2).join("/")));
      const list = FOLDERS.filter(f => !have.has(`${HOME}/${f}`)).map(f => [`KORG/${HOME}/${f}/`, new Uint8Array()]); for (const [p, d] of out) list.push([`KORG/${p}`, d.arrayBuffer ? new Uint8Array(await d.arrayBuffer()) : d]);
      const a = el("a", { href: URL.createObjectURL(zip(list)), download: "Wasptribe-SD-Karte.zip" }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000);
      say("Entpack die ZIP und kopier den Ordner KORG auf die Karte. Vorhandene Ordner zusammenführen, nicht ersetzen." + alone($("cnow").value));
    } catch (e) { say(`Das hat nicht geklappt: ${e.message}`); }
    busy(false);
  };
  const packed = () => { if (window.waspPacked) add("e2sSample.all", window.waspPacked); if (window.waspPatterns) add(...window.waspPatterns); }; window.addEventListener("wasp-packed", packed); draw(); packed(); return { add, draw };
}
