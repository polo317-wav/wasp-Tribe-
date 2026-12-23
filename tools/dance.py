#!/usr/bin/env python3
"""Draws the dancing wasp (4 dancing, 2 waving, 52 x 64, 1 bit) and writes firmware/wespe-frames.json. Needs Pillow. Own drawing. White is a lit dot."""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[1]
W, H = 52, 64


def pose(lean, drop, left, right, step, wing):
    """lean: hips to the side, drop: knees bent, left/right: hand height -1 to 1, step: which foot is up, wing: spread"""
    im = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(im)
    hx, hy = 26 - lean, 14 + drop            # head
    tx, ty = 26, 29 + drop                   # thorax
    ax, ay = 26 + lean, 43 + drop            # abdomen
    for s in (-1, 1):                        # wings, behind everything
        tip = (tx + s * (19 + wing), ty - 7 - wing * 2)
        d.polygon([(tx + s * 4, ty - 4), (tip[0] - s * 7, tip[1] - 3), tip, (tip[0] - s * 3, tip[1] + 6), (tx + s * 5, ty + 1)], outline=255, fill=0)
        d.line([(tx + s * 5, ty - 2), (tip[0] - s * 3, tip[1] + 1)], fill=255)
    for s, up in ((-1, step < 0), (1, step > 0)):   # legs
        foot = (ax + s * 11, 62 - (7 if up else 0))
        d.line([(ax + s * 4, ay + 3), (ax + s * 11, ay + 7 - (3 if up else 0)), foot, (foot[0] + s * 3, foot[1])], fill=255, width=2)
    # abdomen: drop shape, stripes, sting
    d.polygon([(ax - 6, ay - 7), (ax + 6, ay - 7), (ax + 8, ay), (ax + 5, ay + 8), (ax, ay + 14), (ax - 5, ay + 8), (ax - 8, ay)], fill=255)
    for y, w in ((-4, 7), (1, 8), (6, 6)):
        d.rectangle([ax - w, ay + y, ax + w, ay + y + 1], fill=0)
    d.line([(ax, ay + 13), (ax, ay + 17)], fill=255)
    # thorax with a dark collar
    d.ellipse([tx - 7, ty - 6, tx + 7, ty + 6], fill=255)
    d.polygon([(tx - 3, ty - 4), (tx + 3, ty - 4), (tx, ty + 2)], fill=0)
    d.rectangle([tx - 4, ty + 7, tx + 4, ty + 7], fill=0)
    for s, a in ((-1, left), (1, right)):    # arms
        elbow = (tx + s * 13, ty + 3 - (4 if a > 0 else 0))
        hand = (tx + s * (17 if a > 0 else 14), ty + 3 - a * 14)
        d.line([(tx + s * 6, ty), elbow, hand], fill=0, width=4)
        d.line([(tx + s * 6, ty), elbow, hand], fill=255, width=2)
        d.rectangle([hand[0] - 1, hand[1] - 1, hand[0] + 1, hand[1] + 1], fill=255)
    # head: wide, slanted eyes, grin, antennae
    d.polygon([(hx - 9, hy - 5), (hx - 5, hy - 8), (hx + 5, hy - 8), (hx + 9, hy - 5), (hx + 10, hy), (hx + 5, hy + 7), (hx - 5, hy + 7), (hx - 10, hy)], fill=255, outline=0)
    for s in (-1, 1):
        d.polygon([(hx + s * 3, hy - 1), (hx + s * 8, hy - 5), (hx + s * 8, hy), (hx + s * 5, hy + 2)], fill=0)
        d.point((hx + s * 6, hy - 1), fill=255)
        d.line([(hx + s * 3, hy - 8), (hx + s * 6, hy - 12), (hx + s * 11, hy - 12 + (2 if s * lean > 0 else 0))], fill=255, width=1)
        d.rectangle([hx + s * 11 - 1, hy - 13 + (2 if s * lean > 0 else 0), hx + s * 11, hy - 12 + (2 if s * lean > 0 else 0)], fill=255)
    d.line([(hx - 3, hy + 3), (hx - 1, hy + 5), (hx + 1, hy + 5), (hx + 3, hy + 3)], fill=0)
    return im


DANCE = [(4, 0, 1, -.5, -1, 2), (0, 3, 1, 1, 0, 0), (-4, 0, -.5, 1, 1, 2), (0, 3, -.5, -.5, 0, 3)]
WAVE = [(0, 0, -.5, 1, 0, 1), (0, 0, -.5, .45, 0, 1)]     # goodbye, only the hand moves
frames = [pose(*p) for p in DANCE + WAVE]
rows = [[sum(1 << b for b in range(8) if f.getpixel((x, y * 8 + b))) for y in range(H // 8) for x in range(W)] for f in frames]
(ROOT / "firmware/wespe-frames.json").write_text(json.dumps({"width": W, "frames": rows}) + "\n")
if len(sys.argv) > 1:
    out = Image.new("L", (W * len(frames) + 10 * len(frames), H), 90)
    for i, f in enumerate(frames):
        out.paste(f, (i * (W + 10), 0))
    out.resize((out.width * 4, H * 4), Image.NEAREST).save(sys.argv[1])
