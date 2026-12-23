#!/usr/bin/env python3
"""The picture when the device switches off: our wasp waves and says goodbye, in BLECHTRIBE's power-off patch (tools/patch/power_off.py
there: same code, same second). Writes firmware/power-off.json: our picture, BLECHTRIBE's code and hashes, nothing of Korg's.
    .upstream/tools/emu/.venv/bin/python tools/goodbye.py HACKTRIBE.VSB"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / ".upstream/tools/patch"))
import power_off as up  # noqa: E402

art = json.loads((ROOT / "firmware/wespe-frames.json").read_text())
W, WAVES = art["width"], art["frames"][4:6]
TEXT, X, Y = ["Hauste rinn", "meen Akhi"], 59, 19


def picture(pose=None, text=None, text_y=0):
    grid = [[0] * 128 for _ in range(64)]
    for i, byte in enumerate(WAVES[1 if pose else 0]):
        for r in range(8):
            grid[i // W * 8 + r][i % W] = byte >> r & 1
    for x in range(56, 128):
        grid[14][x] = grid[42][x] = 1
    for y in range(14, 43):
        grid[y][56] = grid[y][127] = 1
    for x, y in ((55, 21), (54, 21), (53, 21), (55, 20), (55, 22), (54, 20), (54, 22)):
        grid[y][x] = 1
    font = up.read_font()
    for n, line in enumerate(TEXT):
        for i, ch in enumerate(line):
            for c, bits in enumerate(font[ch]):
                for r in range(7):
                    if bits >> r & 1:
                        grid[Y + n * 11 + r][X + i * 6 + c] = 1
    return grid


up.frame_pixels = picture
up.read_png = lambda path: str(path).endswith("2.png")       # the second pose, all the module wants to know
if __name__ == "__main__":
    patch = up.build_patch(Path(sys.argv[1]).read_bytes())
    patch["name"] = "Wespe beim Ausschalten"
    print(f"{len(up.wave_diff())} Bytes der zweiten Haltung, Code {len(patch['changes'][0]['bytes']) // 2} Bytes")
    (ROOT / "firmware/power-off.json").write_text(json.dumps(patch, indent=1) + "\n")
