#!/usr/bin/env python3
"""Assembles firmware/osc_blau.s into firmware/osc-blau.json, the addition for the blue Electribe 2 with Hacktribe.
    python3 tools/osc_blau.py"""
import hashlib
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".upstream/tools/patch"))
import arm  # noqa: E402

CODE_AT, LAST = 0xC014F000, 273         # free (FF) in Hacktribe's 2.02; the last slot of its table, counted from 0
# what the dial shows, counted from 0: the 34 in front; X with 0 and +12; VPM with 1, its sine up to 4
KEEP = [*range(34), 47, 57, 74, 84, 101, 111, 128, 138, 143, 176, 209, 242, 243, 244, 245]
sha = lambda b: hashlib.sha256(b).hexdigest()
at = lambda addr: addr - 0xC0000000 + 0x100
bits = [sum(1 << i for i in range(32) if 32 * w + i <= LAST and 32 * w + i not in KEEP) for w in range(LAST // 32 + 1)]
built = arm.assemble((ROOT / "firmware/osc_blau.s").read_text().replace("@CODE_AT@", hex(CODE_AT)).replace("@BITS@", "\n".join(f"    .word {b:#x}" for b in bits)))
(start, code), = built.sections
code = bytes(code)
assert start == CODE_AT and len(code) < 0xC00
HOOKS = [(0xC0040D64, 0xE3540F69, "ob_sel", "the OSC dial: a hidden oscillator is passed over like one behind the table"),
         (0xC0040E18, 0xE3500000, "ob_cat", "SHIFT and the OSC dial, forwards: a hidden one is no first of its group"), (0xC0040EBC, 0xE3500000, "ob_cat", "the same backwards")]
patch = {"format": "gelumpe-patch", "version": 1, "id": "wasp-osc-blau", "name": "Kurze Oszillator-Liste fuer die blaue Electribe 2", "builds": ["hacktribe"],
         "changes": [{"file": at(CODE_AT), "bytes": code.hex(), "expect": sha(b"\xff" * len(code)), "note": "the code and one bit for each oscillator"}]
         + [{"file": at(a), "bytes": struct.pack("<I", 0xEB000000 | ((built.symbols[to] - a - 8 >> 2) & 0xFFFFFF)).hex(), "expect": sha(struct.pack("<I", old)), "note": why} for a, old, to, why in HOOKS],
         "startPhase": [], "ram": []}
(ROOT / "firmware/osc-blau.json").write_text(json.dumps(patch, indent=1) + "\n")
print(f"{len(code)} Byte ab {CODE_AT:#x}, {len(KEEP)} am Regler, {LAST + 1 - len(KEEP)} ausgeblendet")
