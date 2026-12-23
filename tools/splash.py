#!/usr/bin/env python3
"""Draws the Wasptribe start image, a wasp's head from the front (128 x 64, 1 bit), and writes firmware/splash.json and
docs/splash.png. Needs Pillow. Own drawing, nothing from Korg, Hacktribe or BLECHTRIBE. White is a lit dot."""
import json
from pathlib import Path
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[1]
out = Image.new("L", (128, 64), 0)
d = ImageDraw.Draw(out)
# only the left half (x 0 to 63) is drawn, the right half is its mirror image
P = lambda pts, on: d.polygon(pts, fill=255 if on else 0)
L = lambda pts, on, w=1: d.line(pts, fill=255 if on else 0, width=w)

L([(57, 17), (50, 8), (47, 6)], 1, 3)                        # antenna: shaft, elbow, segments
for x, y in [(43, 4), (38, 3), (33, 3), (28, 5), (24, 8), (21, 12)]:
    d.rectangle([x - 2, y - 1, x + 1, y + 2], fill=255)
P([(63, 13), (52, 13), (42, 15), (35, 20), (33, 26), (36, 34), (42, 41), (49, 46), (54, 49), (63, 50)], 1)  # head
P([(46, 17), (39, 20), (36, 25), (38, 32), (43, 38), (48, 42), (51, 40), (52, 35), (56, 30), (55, 26), (51, 22)], 0)  # eye, slanted
P([(45, 20), (41, 22), (39, 25), (41, 27), (45, 25), (48, 23)], 1)  # light in the eye
for x, y in [(41, 30), (44, 29), (47, 28), (50, 27), (42, 33), (45, 32), (48, 31), (51, 30), (45, 36), (48, 35), (48, 38), (53, 27)]:
    d.point((x, y), fill=255)                                # facets
P([(63, 13), (53, 13), (58, 18), (61, 24), (63, 27)], 0)     # black crown, a V between the eyes
L([(53, 12), (63, 12)], 1)                                   # rim of the crown
d.rectangle([58, 16, 59, 17], fill=255)                      # ocellus at the side
P([(58, 27), (60, 26), (61, 29), (59, 30)], 0)               # antenna socket
L([(57, 33), (54, 38), (54, 43), (57, 46), (63, 47)], 0)     # edge of the face shield
d.rectangle([62, 32, 63, 42], fill=0)                        # anchor mark on the shield
P([(63, 38), (60, 38), (58, 41), (61, 42), (63, 43)], 0)
P([(47, 46), (44, 50), (45, 55), (49, 59), (55, 62), (62, 63), (58, 59), (56, 55), (57, 52), (53, 50)], 1)  # mandible, a sickle
L([(47, 50), (49, 55), (53, 58)], 0)
P([(57, 54), (61, 56), (57, 57)], 1)                         # tooth
half = out.crop((0, 0, 64, 64))
out.paste(half.transpose(Image.FLIP_LEFT_RIGHT), (64, 0))
d.rectangle([63, 19, 64, 20], fill=255)                      # the middle ocellus shines
px = out.load()
# the firmware's field: 8 pages of 128 columns, bit 7 the top row, a set bit is a dark dot
data = bytes(sum((0x80 >> b) for b in range(8) if not px[c, p * 8 + b]) for p in range(8) for c in range(128))
(ROOT / "firmware/splash.json").write_text(json.dumps({"format": "gelumpe-patch", "version": 1, "id": "splash",
    "name": "Wasptribe Startbild", "builds": ["hacktribe", "stock"], "changes": [{"field": "splash", "bytes": data.hex()}], "ram": []}, indent=1) + "\n")
out.resize((1024, 512), Image.NEAREST).save(ROOT / "docs/splash.png")
