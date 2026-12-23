#!/usr/bin/env python3
"""Draws the page MENU opens: nine folders, three in a row, an icon over each name. Writes firmware/wasp_menu_bits.s, 1024 bytes as the display
takes them (eight rows of 128 columns, bit 0 on top). `python3 tools/folders.py [picture.png]`"""
import json, re, subprocess, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
FONT = json.loads(subprocess.run(["node", "-e", f"import('{ROOT}/.upstream/data/script/font.mjs').then(m=>console.log(JSON.stringify(m.FONT.map(g=>[...g]))))"], capture_output=True, text=True, check=True).stdout)
FOLDERS = [
    ("PATTERN", ["###.###.###.###", "###.###.###.###", "...............", "###.....###....", "###.....###....", "...............", "###.###.....###", "###.###.....###"]),
    ("PART", ["#######.#######", "#.....#.#.....#", "#.....#.#.....#", "#######.#######", "...............", "#######.#######", "#######.#.....#", "#######.#######"]),
    ("STEP", ["............##.", "............##.", "........##..##.", "........##..##.", "....##..##..##.", "....##..##..##.", "##..##..##..##.", "##..##..##..##."]),
    ("UTIL", ["#########......", "#.......#......", "#...#########..", "#...#.......#..", "#...#.......#..", "#####.......#..", "....#.......#..", "....#########.."]),
    ("SAMPLE", [".......#.......", "...#...#...#...", ".#.#...#.#.#...", ".#.#.#.#.#.#.#.", ".#.#.#.#.#.#.#.", ".#.#...#.#.#...", "...#...#...#...", ".......#......."]),
    ("GLOBAL", ["..#......#.....", "..#......#...#.", ".###.....#...#.", "..#......#...#.", "..#.....###..#.", "..#......#..###", "..#......#...#.", "..#......#...#."]),
    ("DATA", ["############...", "#..#####...##..", "#..#####....#..", "#...........#..", "#.#########.#..", "#.#.......#.#..", "#.#.......#.#..", "#############.."]),
    ("EVENT", ["...#####.......", "..#######......", ".#########.....", ".#########.....", ".#########.....", ".#########.....", "..#######......", "...#####......."]),
    ("WASP", ["##.........##..", ".##.......##...", "..#########....", ".###.###.###...", ".##...#...##...", "..#########....", "...#.#.#.#.....", "....#####......"]),
]
dots = [[0] * 128 for _ in range(64)]
for n, (name, icon) in enumerate(FOLDERS):
    x0, y0 = 1 + n % 3 * 42, n // 3 * 21 + 1
    for y, row in enumerate(icon):
        for x, c in enumerate(row):
            if c == "#": dots[y0 + 2 + y][x0 + 13 + x] = 1
    w = len(name) * 6 - 1
    for i, ch in enumerate(name):
        for cx, col in enumerate(FONT[ord(ch) - 32]):
            for r in range(7):
                if col >> r & 1: dots[y0 + 12 + r][x0 + (41 - w) // 2 + i * 6 + cx] = 1
data = bytes(sum(dots[p * 8 + b][x] << b for b in range(8)) for p in range(8) for x in range(128))
words = [int.from_bytes(data[i:i + 4], "little") for i in range(0, 1024, 4)]
(ROOT / "firmware/wasp_menu_bits.s").write_text("; made by tools/folders.py\nfolder_bits:\n" + "\n".join("    .word " + ", ".join(f"0x{w:08X}" for w in words[i:i + 8]) for i in range(0, 256, 8)) + "\n")
if len(sys.argv) > 1:
    from PIL import Image
    im = Image.new("RGB", (128, 64)); im.putdata([(255, 212, 0) if dots[y][x] != (43 <= x < 84 and 1 <= y < 21) else (26, 21, 3) for y in range(64) for x in range(128)]); im.resize((768, 384), 0).save(sys.argv[1])
