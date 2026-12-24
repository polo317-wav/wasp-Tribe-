"""python3 tools/webfont.py: the website's headline font, site/lib/wasp-pixel.woff2, from the drawings of the firmware's own font
(firmware/schrift.mjs), so the page is set in what the display shows. Needs node, fonttools, brotli and skia-pathops; run it when the drawings change."""
import json
import pathlib
import subprocess

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.removeOverlaps import removeOverlaps

ROOT = pathlib.Path(__file__).parent.parent
CAPS, LOWER = json.loads(subprocess.run(["node", "-e", "import('./firmware/schrift.mjs').then(m => console.log(JSON.stringify([m.CAPS, m.LOWER])))"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
PX = 100          # ten pixels to the em: at font-size 40px a pixel is 4px
SIGNS = {         # rows from the top of the capitals down, two more below the line
    ".": ".. .. .. .. .. ## ##", ",": ".. .. .. .. .. ## ## .#", ":": ".. ## ## .. ## ## ..", ";": ".. ## ## .. ## ## .#", "-": ".... .... .... #### .... .... ....", "–": "...... ...... ...... ###### ...... ...... ......",
    "+": "...... ..##.. ..##.. ###### ..##.. ..##.. ......", "/": "....## ....## ...##. ..##.. .##... ##.... ##....", "?": ".####. ##..## ....## ..###. ..##.. ...... ..##..", "!": "## ## ## ## ## .. ##",
    "(": "..## .##. ##.. ##.. ##.. .##. ..##", ")": "##.. .##. ..## ..## ..## .##. ##..", "'": "## ## ..", "’": "## ## .#", "%": "##...## ##..##. ...##.. ..##... .##.... ##..##. #...##.", "&": ".###.. ##.##. .###.. ##.### ##.##. ##.##. .##.##",
    "<": "...## ..##. .##.. ##... .##.. ..##. ...##", ">": "##... .##.. ..##. ...## ..##. .##.. ##...", "=": ".... .... #### .... #### .... ....", "#": ".#.#. ##### ##### .#.#. ##### ##### .#.#.",
}
LOWER["z"][1] = "##### ...## .###. ##... #####"   # at headline size the display's z looks like an x
shapes = {" ": ([], 3)}


def put(char, rows, top):
    width = max(len(r) for r in rows)
    shapes[char] = ([(x, top - y) for y, r in enumerate(rows) for x, c in enumerate(r) if c == "#"], width)


for k, v in CAPS.items():
    put(k, v.split(), 6)
for k, v in SIGNS.items():
    put(k, v.split(), 6)
for k, (above, body, below) in LOWER.items():
    above = above.split()
    put(k, above + body.split() + below.split(), 4 + len(above))
for big, plain in ("ÄA", "ÖO", "ÜU"):
    cells, width = shapes[plain]
    shapes[big] = (cells + [(x, 8) for x in (0, 1, width - 2, width - 1)], width)
for small, plain in ("äa", "öo", "üu"):
    cells, width = shapes[plain]
    shapes[small] = (cells + [(x, 6) for x in (0, 1, width - 2, width - 1)], width)
put("ß", ".###. ##.## ##.## ####. ##.## ##.## ##.#.".split(), 6)

names = {c: f"u{ord(c):04X}" for c in shapes}
glyphs, metrics = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (600, 0)}
for c, (cells, width) in shapes.items():
    pen, left = TTGlyphPen(None), set(cells)
    while left:                                   # runs along a row, then as far down as the whole run goes: few points, no seams
        y = max(p[1] for p in left)
        x = min(p[0] for p in left if p[1] == y)
        end = x
        while (end + 1, y) in left:
            end += 1
        low = y
        while all((i, low - 1) in left for i in range(x, end + 1)):
            low -= 1
        left -= {(i, j) for i in range(x, end + 1) for j in range(low, y + 1)}
        a, b, lo, hi = x * PX, (end + 1) * PX, low * PX, (y + 1) * PX
        pen.moveTo((a, lo)); pen.lineTo((a, hi)); pen.lineTo((b, hi)); pen.lineTo((b, lo)); pen.closePath()
    glyphs[names[c]], metrics[names[c]] = pen.glyph(), ((width + 1) * PX, 0)
f = FontBuilder(1000, isTTF=True)
f.setupGlyphOrder(list(glyphs))
f.setupCharacterMap({ord(c): n for c, n in names.items()})
f.setupGlyf(glyphs)
f.setupHorizontalMetrics(metrics)
f.setupHorizontalHeader(ascent=900, descent=-200)
f.setupNameTable({"familyName": "Wasp Pixel", "styleName": "Regular"})
f.setupOS2(sTypoAscender=900, sTypoDescender=-200, sTypoLineGap=0, usWinAscent=900, usWinDescent=200, sxHeight=500, sCapHeight=700)
f.setupPost()
removeOverlaps(f.font)                             # one outline a letter: Safari shows a hairline between two that only touch
f.font.flavor = "woff2"
out = ROOT / "site/lib/wasp-pixel.woff2"
f.save(out)
print(out.name, out.stat().st_size, "bytes,", len(shapes), "signs")
