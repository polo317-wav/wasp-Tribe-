// SPDX-License-Identifier: GPL-2.0-only
/** A freshly formatted FAT32 card with some files on it, kept as the sectors that are not zero. The layout is that of BLECHTRIBE's fat32.py. */
const SECTOR = 512, START = 8192, EOC = 0x0fffffff;
/** The sector of `bytes` at `o`: a view, not a copy (a write puts a new one in its place); only the last one is filled up. */
const cut = (bytes, o) => { const s = bytes.subarray(o, o + SECTOR); if (s.length === SECTOR) return s; const full = new Uint8Array(SECTOR); full.set(s); return full; };
export class Card {
  constructor(sectors = 131072 * 2) { this.sectors = sectors; this.map = new Map(); this.changed = 0; }
  read(lba) { return this.map.get(lba); }
  write(lba, bytes) { this.map.set(lba, bytes); this.changed++; }
  /** files: [["KORG/wasptribe/Sample/e2sSample.all", Uint8Array], ...] */
  static with(files) {
    const c = new Card(), part = c.sectors - START; let spc = 1, fat, clusters;
    while (spc < 64 && part / (spc * 2) >= 70000) spc *= 2;
    for (fat = Math.floor((Math.floor(part / spc) * 4 + 511) / 512) + 1; ;) { clusters = Math.floor((part - 32 - 2 * fat) / spc); const need = Math.ceil((clusters + 2) * 4 / 512); if (need <= fat) break; fat = need; }
    const at = n => { let s = c.map.get(n); if (!s) c.map.set(n, s = new Uint8Array(SECTOR)); return new DataView(s.buffer); };
    const text = (v, o, t) => [...t].forEach((x, i) => v.setUint8(o + i, x.charCodeAt(0)));
    let v = at(0); v.setUint8(450, 0x0c); v.setUint8(451, 255); v.setUint8(452, 255); v.setUint8(453, 255); v.setUint32(454, START, true); v.setUint32(458, part, true); v.setUint16(510, 0xaa55, true);
    const table = new Uint32Array(clusters + 2), size = spc * SECTOR; table[0] = 0x0ffffff8; table[1] = EOC; let next = 2;
    /** Puts bytes into a chain of clusters of its own and returns the first one. */
    const put = (bytes, reserve = 0) => {
      const n = Math.max(1, Math.ceil(bytes.length / size)) + reserve, first = next; next += n;
      for (let i = 0; i < n; i++) table[first + i] = i === n - 1 ? EOC : first + i + 1;
      const lba = START + 32 + 2 * fat + (first - 2) * spc;
      for (let o = 0, k = 0; o < bytes.length; o += SECTOR, k++) c.map.set(lba + k, cut(bytes, o));
      return first;
    };
    const root = { dirs: new Map(), files: [] };
    for (const [path, bytes] of files) { const names = path.split("/"), file = names.pop(); let d = root; for (const n of names) { if (!d.dirs.has(n)) d.dirs.set(n, { dirs: new Map(), files: [] }); d = d.dirs.get(n); } d.files.push([file, bytes]); }
    /** The entries of a folder: long names in front of made-up short ones. */
    const entries = (list, dots) => {
      const out = [], used = new Set();
      const short = (name11, attr, cluster, length) => { const e = new DataView(new ArrayBuffer(32)); text(e, 0, name11); e.setUint8(11, attr); e.setUint16(16, 0x5d97, true); e.setUint16(18, 0x5d97, true); e.setUint16(24, 0x5d97, true); e.setUint16(20, cluster >>> 16, true); e.setUint16(26, cluster & 0xffff, true); e.setUint32(28, length, true); out.push(new Uint8Array(e.buffer)); };
      if (dots) { short(".          ", 16, dots[0], 0); short("..         ", 16, dots[1], 0); }
      for (const [name, attr, cluster, length] of list) {
        const dot = name.lastIndexOf("."), base = (dot > 0 ? name.slice(0, dot) : name).toUpperCase().replace(/[^A-Z0-9_-]/g, ""), ext = (dot > 0 ? name.slice(dot + 1) : "").toUpperCase().slice(0, 3).padEnd(3);
        let s; if (/^[A-Z0-9_-]{1,8}(\.[A-Z0-9]{1,3})?$/.test(name)) s = base.padEnd(8) + ext; else for (let i = 1; used.has(s = (base.slice(0, 7 - String(i).length) + "~" + i).padEnd(8) + ext); i++);
        used.add(s); let sum = 0; for (const x of s) sum = ((sum >> 1 | sum << 7) + x.charCodeAt(0)) & 255;
        const parts = Math.ceil(name.length / 13), slots = [1, 3, 5, 7, 9, 14, 16, 18, 20, 22, 24, 28, 30];
        for (let i = parts; i > 0; i--) { const e = new DataView(new ArrayBuffer(32)); e.setUint8(0, i | (i === parts ? 64 : 0)); e.setUint8(11, 15); e.setUint8(13, sum); slots.forEach((o, k) => { const p = (i - 1) * 13 + k; e.setUint16(o, p < name.length ? name.charCodeAt(p) : p === name.length ? 0 : 0xffff, true); }); out.push(new Uint8Array(e.buffer)); }
        short(s, attr, cluster, length);
      }
      const b = new Uint8Array(out.length * 32); out.forEach((e, i) => b.set(e, i * 32)); return b;
    };
    const fill = (cluster, bytes) => { const lba = START + 32 + 2 * fat + (cluster - 2) * spc; for (let o = 0, k = 0; o < bytes.length; o += SECTOR, k++) c.map.set(lba + k, cut(bytes, o)); };
    const count = d => 2 + [...d.dirs.keys(), ...d.files.map(f => f[0])].reduce((n, x) => n + 1 + Math.ceil(x.length / 13), 0);
    const folder = (d, parent) => {
      const own = put(new Uint8Array(0), Math.ceil(count(d) * 32 / size)), list = [];
      for (const [n, k] of d.dirs) list.push([n, 16, folder(k, d === root ? 0 : own), 0]);
      for (const [n, bytes] of d.files) list.push([n, 32, bytes.length ? put(bytes) : 0, bytes.length]);
      fill(own, entries(list, d === root ? null : [own, parent])); return own;
    };
    folder(root, 0);
    for (const o of [0, 6]) {
      v = at(START + o); [0xeb, 0x58, 0x90].forEach((b, i) => v.setUint8(i, b)); text(v, 3, "MSDOS5.0"); v.setUint16(11, SECTOR, true); v.setUint8(13, spc); v.setUint16(14, 32, true); v.setUint8(16, 2); v.setUint8(21, 0xf8);
      v.setUint16(24, 63, true); v.setUint16(26, 255, true); v.setUint32(28, START, true); v.setUint32(32, part, true); v.setUint32(36, fat, true); v.setUint32(44, 2, true); v.setUint16(48, 1, true); v.setUint16(50, 6, true); v.setUint8(64, 0x80); v.setUint8(66, 0x29); v.setUint32(67, 0x57415350, true); text(v, 71, "WASPTRIBE  FAT32   "); v.setUint16(510, 0xaa55, true);
      v = at(START + o + 1); text(v, 0, "RRaA"); text(v, 484, "rrAa"); v.setUint32(488, clusters + 2 - next, true); v.setUint32(492, next, true); v.setUint16(510, 0xaa55, true);
    }
    for (let i = 0; i < next; i++) for (const k of [0, 1]) at(START + 32 + k * fat + (i >> 7)).setUint32((i & 127) * 4, table[i], true);
    return c;
  }
}
