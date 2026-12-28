/**
 * The Baukasten of the page: builds Wasptribe out of Korg's file in the browser, and makes e2sFx.all, the file with effects and modulation
 * types for the card. Patcher, formats, rules and the catalog are BLECHTRIBE's (AGPL-3.0), bundled by tools/build-emulator.mjs into bau.js.
 */
import { applyPatches } from "@up/src/patch.mjs";
import { convertStock, samplerHead, korgBlueForSampler, withLoadingAnim, HACKTRIBE_SHA256 } from "@up/src/patcher.mjs";
import { buildOf, hardwareOf } from "@up/src/firmware.mjs";
import { isZip, unzipEntry } from "@up/src/zip.mjs";
import { collectionEntry, buildCollection, parseCollection, firmwarePresets, COLLECTION_FILE } from "@up/src/fx-collection.mjs";
import { readFx } from "@up/src/fx-v2.mjs";
import { parseUnits, setUnits } from "@up/src/units.mjs";
import { FxRecord } from "@up/src/record.mjs";
import { lint } from "@up/src/rules.mjs";
import { FX_CATALOG, MOD_CATALOG } from "@up/data/fx/catalog.mjs";
import { UNITS, paramLabel, GROUPS } from "@up/data/fx/labels.mjs";
import RANGES from "@up/data/map/fx-ranges.mjs";
import FX_MAP from "@up/data/map/fx.mjs";
import UNITS_JSON from "@up/data/units.json";
import { useTexts } from "@up/src/text.mjs";
import { MODULATIONS } from "../firmware/modulationen.mjs";
import { card } from "./karte.mjs";

// the rules speak in keys; the page needs few of them
const TEXTS = { "lint.output": "Achtung, laut: Der Ausgangspegel ist hoch. Erst leise probieren.", "lint.feedbackRunsAway": "Die Rückkopplung ist hoch, die Wiederholungen schaukeln sich auf." };
useTexts(key => TEXTS[key] ?? (key.startsWith("lint.") ? "Diese Kombination stürzt am Gerät ab, bleibt stumm oder ist kaputt." : key), () => "de-DE");

const $ = id => document.getElementById(id), units = setUnits(parseUnits(UNITS_JSON));
const el = (tag, set = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(set)) k.startsWith("aria-") || k === "for" ? e.setAttribute(k, v) : e[k] = v; e.append(...kids); return e; };
const save = (name, bytes) => { const a = el("a", { href: URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); };
const hex = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), copy = o => JSON.parse(JSON.stringify(o));

/* ---------- the firmware out of Korg's file */
export async function buildFirmware(file, { patches, hacktribe, blue = false, say = () => {} }) {
  let b = file; if (isZip(b)) { const e = await unzipEntry(b); if (!e) throw new Error("In der ZIP ist keine SYSTEM.VSB."); b = e.bytes; }
  if (b.length !== 0x200100) throw new Error("Das ist keine SYSTEM.VSB der Electribe 2.");
  if (await hex(samplerHead(b)) === HACKTRIBE_SHA256) b = samplerHead(b);              // Hacktribe as made for the blue one
  else if (hardwareOf(b) !== "red") {
    if (!blue) throw new Error("Das ist die Datei der Groovebox, du hast Sampler gewählt. Stell oben die richtige Electribe ein.");
    const back = await korgBlueForSampler(b); if (!back.ok) throw new Error("Das ist eine Datei der Groovebox, aber nicht Korgs Original 2.02. Nimm Korgs Datei für den Sampler.");
    return { back: back.bytes };                                                            // no base for Hacktribe, but the way back
  }
  if (buildOf(b) === "stock") {
    say("Mache aus Korgs Datei erst Hacktribe ...");
    const made = await convertStock(b, await hacktribe()); if (!made.ok) throw new Error("Nimm Korgs Original in Version 2.02. Mit dieser Datei geht es nicht."); b = made.bytes;
  } else if (await hex(b) !== HACKTRIBE_SHA256) throw new Error("Diese Datei ist schon umgebaut. Nimm Korgs originale SYSTEM.VSB 2.02 oder das unveränderte Hacktribe.");
  say("Baue Wasptribe ein ...");
  const set = await patches(); if (blue && !set.blue) throw new Error("Für die Groovebox gibt es diese Version nicht.");
  const res = await applyPatches(b, blue ? [...set.patches, set.bluePatch] : set.patches); if (!res.ok) throw new Error(res.reasons.join(" "));
  const done = await withLoadingAnim(res, Uint8Array.from(atob(set.anim), c => c.charCodeAt(0)));
  if (await hex(done.bytes) !== (blue ? set.blue : set.sha256)) throw new Error("Das Ergebnis ist nicht die geprüfte Datei. Lade die Seite neu und versuch es noch einmal.");
  return { bytes: done.bytes, version: set.version, blue };
}
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} lässt sich nicht laden (${r.status})`); return r; };

/* ---------- effects and modulation types */
const KINDS = { ifx: { title: "Insert", dial: "IFX TYPE", max: 100 }, mfx: { title: "Master", dial: "MFX TYPE", max: 100 }, mod: { title: "Modulation", dial: "MOD TYPE", max: 72 } };
const TARGET = { 0: "aus", 1: "Pitch", 2: "OSC EDIT", 3: "Filter", 8: "Lautstärke", 9: "Panorama", 10: "IFX EDIT" }, SOURCE = { 0: "Hüllkurve", 1: "LFO", 2: "aus" }, CURVE = ["Sägezahn fallend", "Rechteck", "Dreieck", "Sample & Hold", "Zufall", "Rechteck, nur nach oben", "Sinus"];
const SOURCES = FX_MAP.meta.sources;
export const TEMPLATES = [...FX_CATALOG, ...MOD_CATALOG, ...MODULATIONS];
const stagesOf = kind => (kind === "mfx" ? ["mfx"] : ["ifx1", "ifx2"]), group = kind => (kind === "mfx" ? "mfx" : "ifx");
const paramsOf = (kind, unit) => units[group(kind)].get(unit)?.params ?? [];
const rangeOf = (unit, i) => { const [lo, hi] = RANGES.units[`0x${unit.toString(16).padStart(2, "0")}`]?.[i] ?? [0, 127]; return { lo, span: hi - lo }; };
const defaults = (kind, unit) => Object.fromEntries((UNITS_JSON[`${group(kind)}_device`][`0x${unit.toString(16).padStart(2, "0")}`]?.params ?? []).map(p => [p.name, parseInt(p.default)]));
/** The file for the card, or a text saying what is wrong. */
export function makeCollection(vsb, places) {
  const entries = [];
  for (const { slot, preset } of places) { const made = collectionEntry(preset, vsb, slot - 1, units); if (!made.ok) throw new Error(`${preset.name}: ${made.reason}`); entries.push(made.entry); }
  return buildCollection({ build: buildOf(vsb), entries });
}

export function start({ hacktribeUrl, stable, release }) {
  let vsb = null, own = [], kind = "ifx", slot = 1, work = null, places = [], built = null, back = null, setCache, sd = null;
  try { places = JSON.parse(localStorage.getItem("wasptribe.bau") ?? "[]").filter(p => KINDS[p.kind] && p.preset?.name); } catch { places = []; }
  const keep = () => { try { localStorage.setItem("wasptribe.bau", JSON.stringify(places)); } catch { /* it stays until the page closes */ } };
  const say = t => { $("bmsg").textContent = t; }, sayFx = t => { $("fxmsg").textContent = t; };
  /* the version that ran on a device comes first; one that is newer is for testers */
  const which = $("bver"); $("bpick").hidden = stable === release;
  which.append(el("option", { value: "stable.json", textContent: `${stable} (stabil)` }), ...(stable === release ? [] : [el("option", { value: "bau.json", textContent: `${release} (Test)` })]));
  const isBlue = () => $("bhw").value === "blue", fresh = () => { built = null; $("bsave").disabled = $("bemu").disabled = true; say(""); };
  which.onchange = () => { setCache = null; fresh(); };
  $("bhw").onchange = () => { fresh(); $("bblue").hidden = !isBlue(); $("bsave").hidden = isBlue(); $("bback").hidden = !isBlue(); sd.draw(); };
  const patches = async () => (setCache ??= await (await get(which.value)).json());
  const hacktribe = async () => new Uint8Array(await (await get(hacktribeUrl)).arrayBuffer());

  $("bfile").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return; $("bsave").disabled = $("bemu").disabled = true;
    try {
      const made = await buildFirmware(new Uint8Array(await f.arrayBuffer()), { patches, hacktribe, blue: isBlue(), say });
      if (made.back) { back = made.back; $("bback").disabled = false; if (built) $("bemu").disabled = false; sd.draw(); say(built ? "Das ist Korgs Original der Groovebox. Daraus entsteht dein Rückweg, er kommt mit auf die Karte." : "Das ist Korgs Original der Groovebox. Daraus entsteht dein Rückweg, er kommt mit auf die Karte. Für Wasptribe wähl jetzt noch Korgs Datei für den Sampler."); return; }
      built = made; if (built.blue) { say(`Wasptribe ${built.version} für die Groovebox ist fertig und gleicht der Datei, die im Emulator geprüft wurde. Auf einer echten Groovebox lief sie noch nie. Weiter bei „Alles auf die SD-Karte“: Dort sagst du, was jetzt auf dem Gerät läuft.${back ? "" : ` ${"Wähl vorher auch Korgs Datei der Groovebox, dann hast du den Rückweg."}`}`); $("bemu").disabled = false; await use(built.bytes); sd.draw(); return; }
      say(`Wasptribe ${built.version} ist fertig. Die Prüfsumme ist dieselbe wie bei der Datei, die im Emulator geprüft wurde. Sie ist noch eine Alpha: Lies erst „Aufs Gerät“, bevor du sie aufspielst.`); $("bsave").disabled = $("bemu").disabled = false; await use(built.bytes); sd.draw(); }
    catch (x) { say(x instanceof TypeError ? "Das hat nicht geklappt. Bist du online?" : x.message); }
  };
  $("bsave").onclick = () => save("SYSTEM.VSB", built.bytes);
  $("bback").onclick = () => save("SYSTEM.VSB", back);
  $("bemu").onclick = async () => { await window.wasp.start(new File([built.bytes], "SYSTEM.VSB")); $("emulator").scrollIntoView(); };

  async function use(bytes) {
    const got = firmwarePresets(bytes, units); if (!got.ok) return false; vsb = bytes;
    own = got.pieces.map(p => ({ slot: p.slot, preset: readFx(p.text, units).preset })).filter(p => p.preset && p.slot <= KINDS[p.preset.kind].max);
    $("fxneed").hidden = true; $("fxedit").hidden = false; pick(slot); return true;
  }
  const at = (k, s) => places.find(p => p.kind === k && p.slot === s)?.preset ?? own.find(p => p.preset.kind === k && p.slot === s)?.preset;
  const changed = (k, s) => places.some(p => p.kind === k && p.slot === s);
  function pick(s) { slot = s; work = copy(at(kind, slot) ?? TEMPLATES.find(t => t.kind === kind)); draw(); }

  const option = (v, t, on) => el("option", { value: v, textContent: t, selected: on });
  const slider = (label, value, lo, span, set) => { const out = el("output", { textContent: value + lo }), i = el("input", { type: "range", min: 0, max: span, value, "aria-label": label }); i.oninput = () => { set(+i.value); out.textContent = +i.value + lo; check(); }; return el("label", { className: "fxp" }, el("span", {}, label, out), i); };
  const choice = (label, value, list, set, again = false) => { const s = el("select", { "aria-label": label }); for (const [v, t] of list) s.append(option(v, t, String(v) === String(value))); if (!list.some(([v]) => String(v) === String(value))) s.append(option(value, `Nummer ${value}`, true)); s.onchange = () => { set(Number.isNaN(+s.value) ? s.value : +s.value); again ? draw() : check(); }; return el("label", { className: "fxp" }, el("span", {}, label), s); };
  function draw() {
    for (const k of Object.keys(KINDS)) $(`tab-${k}`).setAttribute("aria-pressed", String(k === kind));
    const list = $("fxslot"); list.textContent = ""; for (let i = 1; i <= KINDS[kind].max; i++) { const p = at(kind, i); list.append(option(i, `${i} ${p ? p.name.trim() : "frei"}${changed(kind, i) ? " (geändert)" : ""}`, i === slot)); }
    const from = $("fxfrom"); from.textContent = ""; from.append(option("", "Vorlage wählen ...", true));
    for (const [name, test] of [["Wasptribe", t => t.creator === "Wasptribe"], ["Kuhler Buhler", t => t.creator !== "Wasptribe"]]) { const g = el("optgroup", { label: name }); TEMPLATES.forEach((t, i) => { if (t.kind === kind && test(t)) g.append(option(`t${i}`, t.name)); }); from.append(g); }
    const g = el("optgroup", { label: "Aus deiner Firmware" }); own.forEach((p, i) => { if (p.preset.kind === kind) g.append(option(`o${i}`, `${p.slot} ${p.preset.name}`)); }); from.append(g);
    const name = $("fxname"); name.maxLength = kind === "mod" ? 16 : 15; name.value = work.name.trim(); $("fxtext").textContent = work.description ?? "";
    const f = $("fxform"); f.textContent = "";
    if (kind === "mod") {
      f.append(el("div", { className: "fxs" }, slider("Vorgabe für MOD DEPTH", work.depth, 0, 127, v => { work.depth = v; }), slider("Vorgabe für MOD SPEED", work.speed, 0, 127, v => { work.speed = v; }), choice("Welle des LFO", work.curve, CURVE.map((t, i) => [i, t]), v => { work.curve = v; })));
      const off = work.slots.findIndex((s, i) => i && s.source > 1 && !s.target);
      work.slots.forEach((s, i) => (i && s.source > 1 && !s.target) || f.append(el("fieldset", {}, el("legend", { textContent: `Verbindung ${i + 1}` }), el("div", { className: "fxs" }, choice("Quelle", s.source, Object.entries(SOURCE), v => { s.source = v; }), choice("Ziel", s.target, Object.entries(TARGET), v => { s.target = v; if (v && s.source > 1) { s.source = 0; s.follow = 1; draw(); } }), slider("Stärke", s.hi + 63, -63, 126, v => { s.hi = v - 63; if (s.lo * s.hi < 0) s.lo = 0; }), choice("Stärke am Regler", s.follow ? 1 : 0, [[1, "folgt MOD DEPTH"], [0, "fest"]], v => { s.follow = v; })))));
      if (off > 0) f.append(el("button", { className: "btn", textContent: "Verbindung dazu", onclick: () => { Object.assign(work.slots[off], { source: 1, target: 3, lo: 0, hi: 30, follow: 1 }); draw(); } }));
    } else {
      stagesOf(kind).forEach((stage, i) => {
        const s = work.stages[i], pickUnit = el("select", { "aria-label": `Baustein ${i + 1}` });
        for (const g of [...GROUPS]) { const o = el("optgroup", { label: g }); for (const [id, [t, where]] of Object.entries(UNITS[group(kind)])) if (where === g) o.append(option(id, t, +id === s.unit)); if (o.children.length) pickUnit.append(o); }
        pickUnit.prepend(option(0, "leer", s.unit === 0)); if (s.unit && !UNITS[group(kind)][s.unit]) pickUnit.append(option(s.unit, s.unitName ?? `Baustein ${s.unit}`, true));
        pickUnit.onchange = () => { s.unit = +pickUnit.value; s.unitName = units[group(kind)].get(s.unit)?.unit ?? null; s.params = defaults(kind, s.unit); const c = kind === "mfx" ? 2 : i; work.map = work.map.filter(m => m.chain !== c); draw(); };
        const grid = el("div", { className: "fxs" }); paramsOf(kind, s.unit).forEach((p, n) => { const r = rangeOf(s.unit, n); if (r.span > 0) grid.append(slider(paramLabel(p.name), clamp(s.params[p.name] ?? 0, 0, r.span), r.lo, r.span, v => { s.params[p.name] = v; })); });
        f.append(el("fieldset", {}, el("legend", { textContent: kind === "mfx" ? "Baustein" : `Baustein ${i + 1}` }), el("label", { className: "fxp" }, pickUnit), grid));
      });
      const goals = stagesOf(kind).flatMap((_, i) => { const c = kind === "mfx" ? 2 : i; return paramsOf(kind, work.stages[i].unit).map((p, n) => [`${c}:${n}`, `${kind === "mfx" ? "" : `${i + 1}: `}${paramLabel(p.name)}`]); });
      const box = el("fieldset", {}, el("legend", { textContent: kind === "mfx" ? "Was das Touchpad bewegt" : "Was IFX EDIT bewegt" }));
      work.map.forEach((m, i) => { const unit = work.stages[kind === "mfx" ? 0 : m.chain]?.unit, r = m.chain < 3 && unit !== undefined ? rangeOf(unit, m.param) : { lo: 0, span: 127 };
        box.append(el("div", { className: "fxs row4" }, choice("Regler", m.source, SOURCES.filter(s => s[group(kind)]).map(s => [s.raw, s.who[group(kind)]]), v => { m.source = v; }), choice("Ziel", `${m.chain}:${m.param}`, m.chain === 7 || m.chain === 10 ? [...goals, [`${m.chain}:${m.param}`, m.chain === 7 ? "Pegel vor dem Effekt" : "Pegel nach dem Effekt"]] : goals, v => { [m.chain, m.param] = String(v).split(":").map(Number); m.low = 0; m.high = Math.min(127, rangeOf(work.stages[kind === "mfx" ? 0 : m.chain].unit, m.param).span); }, true),
          slider("von", clamp(m.low, 0, r.span || 127), r.lo, r.span || 127, v => { m.low = v; }), slider("bis", clamp(m.high, 0, r.span || 127), r.lo, r.span || 127, v => { m.high = v; }), el("button", { className: "btn", textContent: "Weg", onclick: () => { work.map.splice(i, 1); draw(); } }))); });
      if (work.map.length < 10 && goals.length) box.append(el("button", { className: "btn", textContent: "Regler zuweisen", onclick: () => { const [c, n] = goals[0][0].split(":").map(Number); work.map.push({ source: 66, chain: c, param: n, low: 0, high: Math.min(127, rangeOf(work.stages[kind === "mfx" ? 0 : c].unit, n).span) }); draw(); } }));
      f.append(box);
    }
    const mine = $("fxlist"); mine.textContent = ""; places.sort((a, b) => a.kind.localeCompare(b.kind) || a.slot - b.slot);
    for (const p of places) mine.append(el("li", {}, el("button", { className: "btn", textContent: `${KINDS[p.kind].title} ${p.slot}: ${p.preset.name}`, onclick: () => { kind = p.kind; pick(p.slot); $("fxedit").scrollIntoView({ block: "start" }); } }), el("button", { className: "btn", textContent: "Weg", "aria-label": `${p.preset.name} weg`, onclick: () => { places = places.filter(q => q !== p); keep(); pick(slot); } })));
    $("fxnone").hidden = places.length > 0; for (const id of ["fxsave", "fxemu", "fxclear"]) $(id).disabled = !places.length; sd?.draw();
    $("fxback").disabled = !changed(kind, slot); check();
  }
  /** What the rules say about the piece on the table; true when it may go on the card. */
  function check() {
    const said = $("fxwarn"); said.textContent = ""; work.name = $("fxname").value; if (!vsb) return false;
    if (!/^[\x20-\x7e]+$/.test(work.name.trim())) { said.textContent = "Der Name braucht mindestens ein Zeichen, ohne Umlaute."; return false; }
    const made = collectionEntry(work, vsb, slot - 1, units); if (!made.ok) { said.textContent = made.reason; return false; }
    const notes = kind === "mod" ? [] : lint(new FxRecord(made.entry.data, kind), { units }).map(f => TEXTS[f.text.key]).filter(Boolean);
    said.textContent = [...new Set(notes)].join(" "); return true;
  }
  for (const k of Object.keys(KINDS)) $(`tab-${k}`).onclick = () => { kind = k; pick(1); };
  $("fxslot").onchange = e => pick(+e.target.value); $("fxname").oninput = check;
  $("fxfrom").onchange = e => { const v = e.target.value; if (!v) return; const p = v[0] === "t" ? TEMPLATES[+v.slice(1)] : own[+v.slice(1)].preset; if (p.at && !changed(kind, slot)) slot = p.at; const { at: _, hacktribe: __, ...rest } = copy(p); work = rest; draw(); };
  $("fxput").onclick = () => { if (!check()) { sayFx("Das geht so nicht, der Grund steht darüber."); return; } work.name = work.name.trim(); places = places.filter(p => !(p.kind === kind && p.slot === slot)); places.push({ kind, slot, preset: copy(work) }); keep(); sayFx(`${work.name} liegt auf Platz ${slot}, am Gerät am Rad ${KINDS[kind].dial}.`); draw(); };
  $("fxback").onclick = () => { places = places.filter(p => !(p.kind === kind && p.slot === slot)); keep(); pick(slot); };
  $("fxclear").onclick = () => { places = []; keep(); pick(slot); sayFx("Liste ist leer."); };
  const made = () => { try { return makeCollection(vsb, places); } catch (e) { sayFx(e.message); return null; } };
  $("fxsave").onclick = () => { const b = made(); if (b) { save(COLLECTION_FILE, b); sayFx("Gespeichert. Leg e2sFx.all auf der Karte nach KORG/wasptribe/Presets/ und schalte die Electribe neu ein."); } };
  $("fxemu").onclick = async () => { const b = made(); if (b) { await window.wasp.effects(b); sayFx("Liegt auf der Karte des Emulators. Dreh dort an IFX TYPE, MFX TYPE oder MOD TYPE bis zu deinem Platz."); } };
  $("fxload").onchange = async e => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return; const r = parseCollection(new Uint8Array(await f.arrayBuffer())); if (!r.ok) { sayFx(r.reason); return; }
    const got = r.entries.map(x => ({ kind: x.kind, slot: x.index + 1, ...readFx(x.text, units) })).filter(x => x.ok).map(({ kind, slot, preset }) => ({ kind, slot, preset })); places = [...places.filter(p => !got.some(g => g.kind === p.kind && g.slot === p.slot)), ...got]; keep(); pick(slot); sayFx(`${got.length} Einträge geladen.`);
  };
  $("fxuse").onclick = async () => { const b = await window.wasp.firmware(); if (!b || !(await use(b))) sayFx("Im Emulator liegt noch keine Firmware."); };
  window.wasp.firmware().then(b => b && use(b)); window.addEventListener("wasp-firmware", async () => { const b = await window.wasp.firmware(); if (b) use(b); });
  sd = card({ $, el, blue: isBlue, back: () => isBlue() ? back : null, built: () => built, effects: () => { try { return vsb && places.length ? makeCollection(vsb, places) : null; } catch { return null; } } });
  window.bau = { card: sd, get places() { return places; }, get work() { return work; } };
}
