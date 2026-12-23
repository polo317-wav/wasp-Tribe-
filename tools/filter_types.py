#!/usr/bin/env python3
"""Assembles firmware/filter_types.s into firmware/filter-types.json, a patch for Hacktribe's and Korg's 2.02 (the places are the same).
    python3 tools/filter_types.py"""
import hashlib
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".upstream/tools/patch"))
import arm  # noqa: E402

CODE_AT = 0xC01A4400
# style, key: cutoff from and to, resonance from and to (0 to 127; the resonance stays below the firmware's own top)
VOICES = {
    "GABBER": [(24, 128, 0, 60), (0, 96, 0, 64), (34, 104, 24, 76)],
    "TRIBE": [(8, 120, 56, 122), (0, 112, 60, 122), (18, 112, 60, 122)],
    "FRENCH": [(34, 128, 72, 124), (10, 108, 68, 122), (44, 116, 76, 124)],
}
KEYS = ["LPF", "HPF", "BPF"]
ORDER = [(style, k) for k in range(3) for style in VOICES]
sha = lambda b: hashlib.sha256(b).hexdigest()
at = lambda addr: addr - 0xC0000000 + 0x100
branch = lambda a, to: struct.pack("<I", 0xEA000000 | ((to - a - 8 >> 2) & 0xFFFFFF))

source = (ROOT / "firmware/filter_types.s").read_text()
voices = "\n".join("    .byte {}, {}, {}, {}".format(a, b - a, c, d - c) for a, b, c, d in (VOICES[s][k] for s, k in ORDER))
names = "\n".join('    .ascii "{}"\n    .byte {}'.format(n, ", ".join(["0"] * (12 - len(n)))) for n in (f"{s} {KEYS[k]}" for s, k in ORDER))
built = arm.assemble(source.replace("@CODE_AT@", hex(CODE_AT)).replace("@VOICES@", voices).replace("@NAMES@", names))
(start, code), = built.sections
code = bytes(code)
assert start == CODE_AT and len(code) < 0x400
HOOKS = [  # address, the word there, what comes instead, why it may run while the device starts
    (0xC0097744, 0xE3500010, branch(0xC0097744, built.symbols["type_kind"]), "the kind of a filter type, looked up in the longer table"),
    (0xC0097AA8, 0xE3500010, branch(0xC0097AA8, built.symbols["type_cost"]), "the cost of a voice by its filter type, from the same table"),
    (0xC0094A6C, 0xE92D41F0, branch(0xC0094A6C, built.symbols["voice"]), "a filter's coefficients: for types 17 to 25 the range of cutoff and resonance is set first"),
    (0xC00784D8, 0xE3520010, branch(0xC00784D8, built.symbols["type_name"]), "the name of a filter type for the display"),
    (0xC0047D4C, 0xE3510011, struct.pack("<I", 0xE3510019), "the part edit lets types up to 25 through"),
    (0xC0047D50, 0xA3A01011, struct.pack("<I", 0xA3A01019), "and clamps to 25"),
    (0xC00495B8, 0xE3520010, struct.pack("<I", 0xE3520019), "the part setter takes types up to 25, not 16"),
]
patch = {
    "format": "gelumpe-patch", "version": 1, "id": "wasp-filter-types", "name": "GABBER, TRIBE und FRENCH als Filtertypen 17 bis 25", "builds": ["hacktribe", "stock"],
    "changes": [{"file": at(CODE_AT), "bytes": code.hex(), "expect": sha(b"\xff" * len(code)), "note": "the code, the table of kinds, the voices and the names"}]
    + [{"file": at(a), "bytes": new.hex(), "expect": sha(struct.pack("<I", old)), "note": why} for a, old, new, why in HOOKS],
    "startPhase": [{"file": at(CODE_AT), "length": len(code), "why": "runs when the first pattern's 16 parts get their filters, after the rescue paths; reads its own tables only"}]
    + [{"file": at(a), "length": 4, "why": why} for a, _, _, why in HOOKS],
    "ram": [],
}
(ROOT / "firmware/filter-types.json").write_text(json.dumps(patch, indent=1) + "\n")
print(f"{len(code)} Byte ab {CODE_AT:#x}", {k: hex(v) for k, v in built.symbols.items() if v >= CODE_AT})
