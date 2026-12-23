/**
 * e2sSample.all, the sample file of the sampler: 4096 byte header with 1020 offsets, then one RIFF/WAVE with a "korg"
 * chunk per sample. The record layout is the one BLECHTRIBE measured (src/sample-file.mjs there, AGPL-3.0).
 *
 * Own samples lie on 501 to 999 as with Hacktribe; its oscillators take the places in front.
 */
export const allowed = slot => slot >= 501 && slot <= 999;
/** The first allowed slot from `from` that is not in `taken`, or null. */
export function nextSlot(taken, from = 501) {
  for (let s = Math.max(from, 501); s <= 999; s++) if (!taken.has(s)) return s;
  return null;
}
/**
 * The import number of a slot: counted from 0, plus 50. The firmware stores the audio under the number its own table has
 * for the slot, then copies the record over the table (0xC004EDF0): with another number the slot plays some other sample.
 */
export const importNumber = slot => slot - 1 + 50;
const HEADER = 4096, ESLI = 1172;
export const MEMORY = 25 * 1024 * 1024;

const ascii = (b, at, text) => { for (let i = 0; i < text.length; i++) b[at + i] = text.charCodeAt(i); };
export const cleanName = t => String(t).replace(/[^\x20-\x7e]/g, "").trim().slice(0, 15) || "Sample";

/** Reads a PCM WAV (8, 16, 24, 32 bit, float 32), returns { rate, channels: [Float32Array, ...] }. */
export function readWav(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = at => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  if (bytes.length < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") throw new Error("Keine WAV-Datei");
  let fmt = null, data = null;
  for (let at = 12; at + 8 <= bytes.length;) {
    const size = v.getUint32(at + 4, true), id = tag(at);
    if (id === "fmt ") fmt = at + 8;
    if (id === "data" && !data) data = { at: at + 8, size: Math.min(size, bytes.length - at - 8) };
    at += 8 + size + (size & 1);
  }
  if (fmt === null || !data) throw new Error("WAV ohne fmt oder data");
  let kind = v.getUint16(fmt, true);
  const count = v.getUint16(fmt + 2, true), rate = v.getUint32(fmt + 4, true), bits = v.getUint16(fmt + 14, true);
  if (kind === 0xfffe) kind = v.getUint16(fmt + 24, true);
  const read = kind === 3 && bits === 32 ? at => v.getFloat32(at, true)
    : kind !== 1 ? null
    : bits === 16 ? at => v.getInt16(at, true) / 32768
    : bits === 24 ? at => ((v.getUint8(at) | v.getUint8(at + 1) << 8 | v.getInt8(at + 2) << 16)) / 8388608
    : bits === 32 ? at => v.getInt32(at, true) / 2147483648
    : bits === 8 ? at => (v.getUint8(at) - 128) / 128 : null;
  if (!read || count < 1) throw new Error("Dieses WAV-Format geht nicht (PCM oder Float)");
  const width = bits / 8 * count, frames = Math.floor(data.size / width);
  if (!frames) throw new Error("WAV ohne Ton");
  const channels = Array.from({ length: Math.min(count, 2) }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) channels.forEach((c, k) => { c[i] = read(data.at + i * width + k * bits / 8); });
  return { rate, channels };
}

function entry(slot, name, rate, channels) {
  const frames = channels[0].length, n = channels.length, pcm = frames * n * 2, body = 4 + 24 + 8 + pcm + 8 + 8 + ESLI;
  const out = new Uint8Array(8 + body), v = new DataView(out.buffer);
  ascii(out, 0, "RIFF"); v.setUint32(4, body, true); ascii(out, 8, "WAVEfmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, n, true); v.setUint32(24, rate, true); v.setUint32(28, rate * n * 2, true);
  v.setUint16(32, n * 2, true); v.setUint16(34, 16, true); ascii(out, 36, "data"); v.setUint32(40, pcm, true);
  for (let i = 0; i < frames; i++) for (let k = 0; k < n; k++) {
    v.setInt16(44 + (i * n + k) * 2, Math.round(Math.max(-1, Math.min(1, channels[k][i])) * 32767), true);
  }
  let at = 44 + pcm;
  ascii(out, at, "korg"); v.setUint32(at + 4, 8 + ESLI, true); ascii(out, at + 8, "esli"); v.setUint32(at + 12, ESLI, true);
  at += 16;
  const zero = slot - 1, bytes16 = frames * 2;
  v.setUint16(at, zero, true); ascii(out, at + 2, name); v.setUint16(at + 18, 2, true); v.setUint16(at + 20, importNumber(slot), true);
  out[at + 25] = 0x7f; out[at + 27] = 1; v.setUint16(at + 34, 0x42e6, true); v.setUint16(at + 36, 0xffff, true);
  v.setUint32(at + 44, bytes16 - 2, true); v.setUint32(at + 48, bytes16 - 2, true); out[at + 52] = 1; v.setUint32(at + 60, bytes16, true);
  out[at + 64] = 1; if (n === 2) out[at + 65] = 1; out[at + 67] = 1; v.setUint16(at + 68, 0x04b0, true); v.setUint32(at + 72, rate, true);
  v.setUint16(at + 78, zero, true);
  return out;
}

/** Every sample of an e2sSample.all: { slot, name, rate, count, frames, raw }; raw is the whole entry with loops and slices. */
export function readSampleFile(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), text = (at, n) => { let s = ""; for (let i = 0; i < n && bytes[at + i]; i++) s += String.fromCharCode(bytes[at + i]); return s; };
  if (bytes.length < HEADER || text(0, 14) !== "e2s sample all") throw new Error("Das ist keine e2sSample.all");
  const list = [], bad = [];
  for (let i = 0; i < 1020; i++) {
    const at = v.getUint32(16 + 4 * i, true);
    if (!at) continue;
    const length = at + 12 <= bytes.length && text(at, 4) === "RIFF" ? v.getUint32(at + 4, true) + 8 : 0;
    if (!length || at + length > bytes.length) { bad.push(i + 1); continue; }
    const raw = bytes.slice(at, at + length), where = record(raw);
    if (!where) { bad.push(i + 1); continue; }
    const r = new DataView(raw.buffer), frames = Math.floor(where.size / (r.getUint16(where.fmt + 2, true) * r.getUint16(where.fmt + 14, true) / 8));
    list.push({ slot: i + 1, name: text(at + where.esli + 2, 16) || "Sample", rate: r.getUint32(where.fmt + 4, true), count: r.getUint16(where.fmt + 2, true), frames, raw });
  }
  return { list, bad };
}
/** Where fmt, the audio and the esli record of one entry lie. */
function record(raw) {
  const v = new DataView(raw.buffer, raw.byteOffset, raw.byteLength), out = {};
  for (let at = 12; at + 8 <= raw.length;) {
    const id = String.fromCharCode(...raw.subarray(at, at + 4)), size = v.getUint32(at + 4, true);
    if (id === "fmt ") out.fmt = at + 8;
    if (id === "data") out.size = Math.min(size, raw.length - at - 8);
    if (id === "korg" && size >= 8 + ESLI && String.fromCharCode(...raw.subarray(at + 8, at + 12)) === "esli") out.esli = at + 16;
    at += 8 + size + (size & 1);
  }
  return out.fmt && out.size && out.esli ? out : null;
}
/** An entry as it was, on another slot or with another name. */
function moved(raw, slot, name) {
  const out = raw.slice(), at = record(out).esli, v = new DataView(out.buffer);
  v.setUint16(at, slot - 1, true); v.setUint16(at + 78, slot - 1, true); v.setUint16(at + 20, importNumber(slot), true);
  out.fill(0, at + 2, at + 18); ascii(out, at + 2, name);
  return out;
}
/** Bytes of audio a sample takes in the sampler's memory (it keeps 16 bit). */
export const audioBytes = s => (s.raw ? s.frames * s.count : s.channels[0].length * s.channels.length) * 2;

/** Builds the file from [{ slot, name, rate, channels } or { slot, name, raw, ... }]; slots are the numbers on the display. */
export function buildSampleFile(samples) {
  const seen = new Set();
  let audio = 0;
  const parts = [...samples].sort((a, b) => a.slot - b.slot).map(s => {
    if (!allowed(s.slot)) throw new Error(`Platz ${s.slot} liegt nicht zwischen 501 und 999`);
    if (seen.has(s.slot)) throw new Error(`Platz ${s.slot} ist doppelt belegt`);
    seen.add(s.slot);
    audio += audioBytes(s);
    return [s.slot, s.raw ? moved(s.raw, s.slot, cleanName(s.name)) : entry(s.slot, cleanName(s.name), Math.round(s.rate), s.channels)];
  });
  if (audio > MEMORY) throw new Error("Mehr als 25 MB Ton, das passt nicht in den Speicher der Electribe");
  const out = new Uint8Array(HEADER + parts.reduce((n, p) => n + p[1].length, 0));
  const v = new DataView(out.buffer);
  ascii(out, 0, "e2s sample all\x1a");
  let at = HEADER;
  for (const [slot, bytes] of parts) { v.setUint32(16 + 4 * (slot - 1), at, true); out.set(bytes, at); at += bytes.length; }
  return out;
}
