#!/usr/bin/env python3
"""End to end in the firmware emulator, on a built SYSTEM.VSB: own samples from slot 501, the menu row WASP 303, the dancing wasp,
the yellow light, and that a card BLECHTRIBE was used with (its plugins) goes on working.
    .upstream/tools/emu/.venv/bin/python tools/device_check.py dist/SYSTEM.VSB samples.all e2sPlugin.all [PICTURES]"""
import json
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / ".upstream/tools/emu"), str(ROOT / ".upstream/tools/patch")]
import ht_osc_cases as osc  # noqa: E402
import menu_cases as mc  # noqa: E402
from unicorn import UC_HOOK_CODE  # noqa: E402
from unicorn.arm_const import UC_ARM_REG_R0  # noqa: E402

payload = Path(sys.argv[1]).read_bytes()[0x100:]
samples, plugin = (Path(p).read_bytes() for p in sys.argv[2:4])
pictures = Path(sys.argv[4]) if len(sys.argv) > 4 else None
failed = []


def check(name, ok, seen=""):
    print("ok  " if ok else "FAIL", name, seen, flush=True)
    if not ok:
        failed.append(name)


def picture(dev, name):
    if not pictures:
        return
    fb = dev.fb()
    rows = bytearray()
    for y in range(64):
        for x in range(128):
            rows += b"\xff\xd4\x00" if (fb[(y // 8) * 128 + x] >> (y % 8)) & 1 else b"\x1a\x15\x03"
    (pictures / f"{name}.ppm").write_bytes(b"P6 128 64 255\n" + bytes(rows))


mc.for_build(payload)
box = osc.Box(payload, None, data=samples, extra={"KORG/wasptribe/Plugin/e2sPlugin.all": plugin}, seconds=45 if len(samples) > 2000000 or samples[16 + 4 * 900:16 + 4 * 901] != bytes(4) else 12)
dev = box.dev
want = {}
for slot in range(1020):
    at = struct.unpack_from("<I", samples, 16 + 4 * slot)[0]
    if at:
        size = struct.unpack_from("<I", samples, at + 4)[0]
        want[slot] = samples[at:at + 8 + size][-1172 + 2:-1172 + 18].split(b"\0")[0].decode("latin-1")
got = {slot: box.name(slot) for slot in want}
check(f"{len(want)} own samples load, the first on slot {min(want) + 1}", got == want, {s + 1: got[s] for s in want if got[s] != want[s]})
check("Hacktribe's oscillators are on 19 to 274", (box.name(18), box.name(47), box.name(273)) == ("DUAL-SAW", "X-SAW 0", "VPM-SINE 32"), box.name(18))
check("no assertion, light is red and green: yellow", not dev.m.asserts and mc.pins(dev) == 0x18, f"{mc.pins(dev):#x}")
picture(dev, "main")
number = lambda slot: struct.unpack_from("<H", box.entry(slot), 0x12)[0]
wrong = [slot + 1 for slot in want if number(slot) != slot + 50]
check("every sample points at its own audio", not wrong and len({number(s) for s in want}) == len(want), wrong[:8])
first = sorted(want)[:12]
walked = box.walk(273, 1, len(first))
check("the OSC dial stops on the own samples from slot 501 on", walked == first, [s + 1 for s in walked])
box.set_sample(500)
picture(dev, "slot501")
mc.goto_top(dev, 0)
check("the menu is called WASP", mc.tab(dev).strip() == "WASP", mc.tab(dev))
picture(dev, "menu")
rows = []
for _ in range(10):
    rows.append(mc.texts_of(dev)[0].upper())
    mc.press(dev, "edit_next")
check("the menu has BLECHTRIBE's rows and WASP 303", rows[:8] == ["FEATURES", "PLUGINS", "CUSTOMIZATION", "WASP 303", "WASP KICK", "EUCLID", "WASP INFO", "TOOLS"] and rows[8].startswith("WASP 0."), rows)
mc.goto_plugin(dev)
check("the card's plugin is loaded", mc.texts_of(dev)[0].upper() == "CARD TOOL", mc.texts_of(dev))

part = box.record(0)
byte = lambda o: dev.read(part + o, 1)[0]
step = lambda s: dev.read(part + 48 + 12 * s, 5)
KEYS = {"play": 2, "stop": 1, "tap": 3}
EG, DECAY, LEVEL, GLIDE, OSC_EDIT = 15, 21, 24, 37, 11


def knob(index, raw):
    dev.m.send([2, index, 0, raw, 0])
    dev.run(0.3)


def pad(n):
    dev.m.send([4, n, 0, 100, 1])
    dev.run(0.1)
    dev.m.send([4, n, 0, 0, 0])
    dev.run(0.2)


def screen(row=0):
    mc.goto_top(dev, 3)
    mc.press(dev, "menu", wait=0.8)
    for _ in range(row):
        mc.press(dev, "edit_next", wait=0.12)


knob(9, 80)
check("303 off: OSC EDIT is OSC EDIT", (byte(OSC_EDIT), byte(GLIDE)) == (40, 0), (byte(OSC_EDIT), byte(GLIDE)))
screen()
picture(dev, "wasp303")
dev.turn(1, wait=0.2)
picture(dev, "wasp303_on")
mc.press(dev, "exit", wait=0.6)
knob(9, 121)
picture(dev, "glide")
check("303 on: OSC EDIT turns Glide, OSC EDIT stays", (byte(OSC_EDIT), byte(GLIDE)) == (40, 60), (byte(OSC_EDIT), byte(GLIDE)))
screen(4)
dev.turn(1, wait=0.3)
check("SOUND sets SAW and the Acid LPF", (box.sample(), byte(12)) == (0, 6), (box.sample(), byte(12)))
line = lambda: dev.read(part + 48, 768)
engine = lambda: tuple(dev.read(dev.u32(0xC0348930) + o, 1)[0] for o in (0x25, 0x2B, 0x2E, 0x37))
tempo = lambda: dev.read(dev.u32(0xC033E6A4) + 4 + 34, 2)
dev.m.uc.mem_write(dev.a(part + 48), bytes([1, 72, 84, 1, 61, 0, 0, 0]))
before = line()
mc.press(dev, "edit_next", wait=0.12)
dev.turn(1, wait=0.6)
picture(dev, "wasp303_line")
sounding = lambda: [bytes(step(s)) if step(s)[0] else None for s in range(64)]
one, played = line(), sounding()
check("NEW LINE writes steps", one != before and 6 <= sum(step(s)[0] for s in range(16)) <= 16, [tuple(step(s)[:3]) for s in range(16)])
dev.turn(1, wait=0.6)
two = line()
dev.turn(-1, wait=0.6)
check("the dial back finds the line before", two != one and sounding() == played)
dev.turn(-1, wait=0.6)
check("and at last what was there", line() == before, bytes(line()[:12]))
dev.turn(1, wait=0.6)
beat = tempo()
mc.press(dev, KEYS["tap"], wait=0.3)
picture(dev, "fx")
mc.press(dev, KEYS["tap"], wait=0.3)
picture(dev, "notes")
free = next(s for s in range(16) if step(s)[0] == 0)
pad(free)
check("NOTES: a pad sets a step", step(free)[0] == 1 and step(free)[4] > 0, bytes(step(free)[:5]))
tone = step(free)[4]
dev.turn(1, wait=0.2)
check("the dial changes its note", step(free)[4] == tone + 1, (tone, step(free)[4]))
pad(free)
check("the pad again takes it out", step(free)[0] == 0, bytes(step(free)[:5]))
mc.press(dev, KEYS["tap"], wait=0.3)
picture(dev, "steps")
first = step(0)[1]
pad(0)
check("SLIDE: a pad switches the slide of its step", (step(0)[1] > 96) != (first > 96), (first, step(0)[1]))
mc.press(dev, KEYS["tap"], wait=0.3)
first = step(0)[2]
pad(0)
check("ACCENT: and its accent", (step(0)[2] > 119) != (first > 119), (first, step(0)[2]))
picture(dev, "steps_after")
mc.press(dev, KEYS["tap"], wait=0.3)
picture(dev, "wasp303_back")
check("TAP on the page leaves the tempo alone", tempo() == beat, (beat, tempo()))
mc.press(dev, "exit", wait=0.6)
# a plain pattern: every step on, slide on 3 and 7, accent on 5
for s in range(16):
    dev.m.uc.mem_write(dev.a(part + 48 + 12 * s), bytes([1, 127 if s in (3, 7) else 72, 127 if s == 5 else 84, 0 if s in (4, 8) else 1, 49 + s % 5, 0, 0, 0]))
stopped = tuple(byte(o) for o in (EG, DECAY, LEVEL, GLIDE))
eg, decay, level, glide = stopped
heard = []


def at_note(uc, address, size, user):
    if uc.reg_read(UC_ARM_REG_R0) == 0:
        heard.append(engine())


hook = dev.m.uc.hook_add(UC_HOOK_CODE, at_note, begin=0xC005AD48, end=0xC005AD48)      # the note-on, right behind WASP 303
seen = set()
mc.press(dev, KEYS["play"], wait=0.1)
for _ in range(210):
    dev.run(0.01)
    seen.add(tuple(byte(o) for o in (EG, DECAY, LEVEL, GLIDE)))
dev.m.uc.hook_del(hook)
plain, slide, hot = (eg, decay, level, 0), stopped, (eg + 16, decay - 12, level + 18, 0)
want = [hot if s == 5 else slide if s in (4, 8) else plain for s in range(16)]
check("while it plays: glide only into the slides, the accent on its own note, from the first note on", heard[:16] == want, (stopped, heard[:16]))
check("the pattern's own values stay as they are", seen == {stopped}, sorted(seen))
mc.press(dev, KEYS["stop"], wait=0.4)
screen()
dev.turn(-1, wait=0.2)
mc.press(dev, "exit", wait=0.6)
check("303 off: the sound has the part's own values again", engine() == stopped, (engine(), stopped))
knob(9, 200)
check("303 off again: OSC EDIT is back", (byte(OSC_EDIT), byte(GLIDE)) == (100, glide), (byte(OSC_EDIT), byte(GLIDE)))

# EUCLID: the steps of the part, against the rule written down here again
def circle(steps, hits, rot, acc):
    k = [(i % steps - rot) % steps * hits for i in range(16)]
    return [0 if v % steps >= hits else 127 if acc and v // steps * acc % hits < acc else 90 for v in k]


there = line()
scale_at = dev.u32(0xC033E6A4) + 4 + 40
scale_was = dev.read(scale_at, 1)[0]
dev.m.uc.mem_write(dev.a(scale_at), b"\0")              # chromatic: the lines as written
mc.goto_top(dev, 5)
mc.press(dev, "menu", wait=0.8)
picture(dev, "euclid")
check("EUCLID leaves the steps alone until the dial turns", line() == there)
dev.turn(1, wait=0.3)
heard_steps = lambda: [step(s)[2] if step(s)[0] else 0 for s in range(16)]
check("HITS 5 of 16", heard_steps() == circle(16, 5, 0, 0), heard_steps())
mc.press(dev, "edit_next", wait=0.12)
dev.turn(1, wait=0.2)
dev.turn(1, wait=0.2)
mc.press(dev, "edit_next", wait=0.12)
dev.turn(1, wait=0.2)
dev.turn(1, wait=0.3)
check("ROTATE 2 and ACCENT 2", heard_steps() == circle(16, 5, 2, 2) and heard_steps().count(127) == 2, heard_steps())
picture(dev, "euclid_turned")
mc.press(dev, "edit_next", wait=0.12)
mc.press(dev, "edit_next", wait=0.12)                 # BACK
dev.turn(1, wait=0.4)
check("BACK gives the old steps back", line() == there)
dev.turn(-1, wait=0.4)
check("and to the left the circle again", heard_steps() == circle(16, 5, 2, 2))
dev.turn(1, wait=0.4)

# LINES, its second page: the table is read from the source, the rules are written down here again
table = [int(v) for v in re.search(r"const lines = \[(.*?)\];", (ROOT / "firmware/euclid.js").read_text(), re.S)[1].split(",")]
table = [table[i:i + 16] for i in range(0, 128, 16)]
root = min((s for s in range(64) if step(s)[0]), default=None)
root = step(root)[4] - 1
now_steps = lambda: [(step(s)[4] - 1 - root, step(s)[2] == 127, step(s)[1] > 96) if step(s)[0] else None for s in range(16)]
written = lambda v: None if v == 0 else (v % 32 - 1, bool(v & 32), v > 63)
mc.press(dev, KEYS["tap"], wait=0.4)
picture(dev, "euclid_lines_off")
check("LINES leaves the steps alone until the dial turns", line() == there)
for n in range(8):
    dev.turn(1, wait=0.6)
    picture(dev, f"euclid_line_{n + 1}")
    check(f"LINE {n + 1}: notes, accents and slides as written", now_steps() == [written(v) for v in table[n]], now_steps())
dev.turn(-1, wait=0.5)
mc.press(dev, "edit_next", wait=0.12)
mc.press(dev, "edit_next", wait=0.12)                 # ROTATE
dev.turn(1, wait=0.6)
check("ROTATE moves the line by one step", now_steps() == [written(v) for v in table[6][-1:] + table[6][:-1]], now_steps())
dev.turn(-1, wait=0.5)
mc.press(dev, "edit_next", wait=0.12)                 # SCALE
dev.turn(1, wait=0.6)
picture(dev, "euclid_scale")
MAJOR = (0, 2, 4, 5, 7, 9, 11)
near = lambda o: next(t for d in range(3) for t in (o - d, o + d) if t % 12 in MAJOR)
check("SCALE MAJ: every note of the line moves to the nearest one of C major", now_steps() == [None if v == 0 else (near(v % 32 - 1), bool(v & 32), v > 63) for v in table[6]] and near(10) == 9, now_steps())
dev.turn(-1, wait=0.6)
check("SCALE OFF: as written again", now_steps() == [written(v) for v in table[6]], now_steps())
mc.press(dev, "edit_prev", wait=0.12)
mc.press(dev, "edit_prev", wait=0.12)                 # MODE EUCL
dev.turn(1, wait=0.6)
picture(dev, "euclid_line_circle")
tones, beat_ = [v for v in table[6] if v], circle(16, 5, 2, 2)
want = []
for s in range(16):
    if not beat_[s]:
        want.append(None)
        continue
    v = tones[(s - 2) % 16 * 5 // 16 % len(tones)]
    want.append((v % 32 - 1, bool(v & 32) or beat_[s] == 127, v > 63 and bool(beat_[(s + 1) % 16])))
check("MODE EUCL: the line's notes on the circle", now_steps() == want, (now_steps(), want))
mc.press(dev, KEYS["tap"], wait=0.3)
dev.turn(1, wait=0.6)                                 # HITS 6
check("HITS on the first page keeps the line's notes", [bool(v) for v in now_steps()] == [bool(v) for v in circle(16, 6, 2, 2)] and now_steps()[2][0] == tones[0] % 32 - 1, now_steps())
seen = bytes(dev.fb())[:58]
pad(3)
mc.press(dev, KEYS["tap"], wait=0.3)
pad(0)
dev.run(0.6)
picture(dev, "euclid_part_back")
check("another part and back: the steps stay, and the page knows the line", [bool(v) for v in now_steps()] == [bool(v) for v in circle(16, 6, 2, 2)])
mc.press(dev, "edit_prev", wait=0.12)
mc.press(dev, "edit_prev", wait=0.12)
dev.m.uc.mem_write(dev.a(part + 48), bytes(there))
mc.press(dev, "exit", wait=0.6)
dev.m.uc.mem_write(dev.a(scale_at), b"\1")              # Ionian: EUCLID starts with the pattern's scale
mc.goto_top(dev, 5)
mc.press(dev, "menu", wait=0.8)
mc.press(dev, KEYS["tap"], wait=0.3)
pad(3)                                                # a part EUCLID has not had yet
four = box.record(3)
four_was = dev.read(four + 48, 768)
for _ in range(7):
    dev.turn(1, wait=0.1)
dev.run(0.6)
got = [bytes(dev.read(four + 48 + 12 * s, 5)) for s in range(16)]
got = [(g[4] - got[0][4], g[2] == 127, g[1] > 96) if g[0] else None for g in got]
check("the pattern in C major: LINE 7 comes in it", got == [None if v == 0 else (near(v % 32 - 1), bool(v & 32), v > 63) for v in table[6]], got)
dev.m.uc.mem_write(dev.a(four + 48), bytes(four_was))
pad(0)
dev.m.uc.mem_write(dev.a(scale_at), bytes([scale_was]))
print("     the first pattern's own scale is", scale_was)
mc.press(dev, "exit", wait=0.6)

# the list of the menu: the row chosen is the band, the text under it dark; the state of the page stays what it was
def band(y, h, x1=124):
    fb = dev.fb()
    return sum(fb[(r // 8) * 128 + x] >> (r % 8) & 1 for r in range(y, y + h) for x in range(x1)) / (h * x1)


mc.goto_group(dev, 4, 6)
dev.run(0.4)
check("menu: the chosen row is inverted, the others are not", band(29, 9) > 0.6 and band(20, 9) < 0.4 and band(38, 9) < 0.4 and band(0, 9, 128) > 0.6, [round(band(y, 9), 2) for y in (0, 11, 20, 29, 38, 47)])
def orig():
    fb = dev.fb()
    return sum(fb[(r // 8) * 128 + x] >> (r % 8) & 1 for r in range(57, 64) for x in range(100, 124)) > 30


stored = orig()
was = mc.texts_of(dev)
dev.turn(1 if was[1] == "OFF" else -1, wait=0.4)
changed = mc.texts_of(dev)
check("menu: ORIG stands under the stored value, not under a changed one", stored and not orig(), (stored, orig()))
check("menu: the dial changes that page and no other", changed[0] == was[0] and changed[1] != was[1], (was, changed))
dev.turn(-1 if was[1] == "OFF" else 1, wait=0.4)
mc.press(dev, "exit", wait=0.4)
mc.press(dev, "exit", wait=0.4)
mc.press(dev, "exit", wait=0.6)

# the first reports from a real device: with a page open the firmware missed the finger leaving the touchpad, and its value window never showed
master = []
hook = dev.m.uc.hook_add(UC_HOOK_CODE, lambda uc, a, n, x: master.append(uc.reg_read(UC_ARM_REG_R0)), begin=0xC003EA5C, end=0xC003EA5C)
mc.press(dev, KEYS["master_fx"], wait=0.3) if "master_fx" in KEYS else None
for name, page in (("main screen", None), ("WASP 303", 3), ("WASP KICK", 4), ("EUCLID", 5)):
    if page:
        mc.goto_top(dev, page)
        mc.press(dev, "menu", wait=0.8)
    dev.m.send([0, 34, 1, 0, 0])
    dev.run(0.05)
    for x in (100, 500, 900):
        dev.m.send([5, x >> 8, x & 255, 1, 200])
        dev.run(0.05)
    down = len(master)
    dev.m.send([0, 34, 0, 0, 0])
    dev.run(0.2)
    check(f"touchpad on {name}: letting go reaches the master effect", len(master) - down == 4 or not down, (down, len(master) - down))
    if page:
        closed = bytes(dev.fb())
        dev.m.send([2, 0, 0, 40 * page, 0])
        dev.run(0.4)
        picture(dev, f"window{page}")
        check(f"{name}: a knob shows the firmware's value window", band(0, 9, 128) < 0.5 or bytes(dev.fb())[256:768] != closed[256:768])
        if page < 6:
            dev.turn(1, wait=0.4)
            check(f"{name}: the main dial brings the page back", band(0, 9, 128) > 0.5, round(band(0, 9, 128), 2))
        mc.press(dev, "exit", wait=0.6)
        mc.press(dev, "exit", wait=0.3)
dev.m.uc.hook_del(hook)

# FX: the 303's own effect on the free second stage of the part's insert effect; stage 2 of part 1 as it goes to the DSP
stage = lambda n: (lambda b: (b[0], b[3], b[5]))(dev.read(0xC03478A8 + n * 0x72, 6))
ifx = lambda: (byte(0x20), byte(0x21))
cutoff = lambda: dev.read(dev.u32(0xC0348930) + 0x23, 1)[0]
screen(7)                                             # IFX 2 on the first page: the second effect, not the part's own insert effect
had1 = ifx()[1]
dev.turn(1, wait=0.6)
picture(dev, "wasp303_ifx2")
check("IFX 2 on the first page sets the second effect and leaves the insert effect's type", ifx() == (1, had1) and stage(1)[0] == 0x10, (ifx(), had1, stage(1)))
dev.turn(-1, wait=0.6)
check("and takes it out again", stage(1)[0] == 0, stage(1))
mc.press(dev, KEYS["tap"], wait=0.3)
mc.press(dev, "edit_prev", wait=0.15)                 # IFX 1
while ifx() != (1, 2):                                # IFX 3, Distortion
    was = ifx()
    dev.turn(1 if was[0] == 0 or was[1] < 2 else -1, wait=0.15)
    if ifx() == was and was[0]:
        break
check("IFX 1 on the FX page sets the part's insert effect", ifx() == (1, 2) and stage(0)[0] == 0x0F, (ifx(), stage(0)))
mc.press(dev, "edit_next", wait=0.15)                 # IFX 2
check("without an effect its second stage is empty", stage(1)[0] == 0, stage(1))
# with memory of its own for stage 2 (stage2-memory) every unit may stand behind every other but the ring modulator (0x16)
own = {i: dev.read(0xC00A80F0 + i * 0x20C + 372, 1)[0] for i in range(100)}
for name, unit in (("DRIVE", (0x10, 87, 23)), ("LOUD", (5, 100, 0)), ("EQ", (6, 106, 2)), ("LPF", (0x0A, 100, 2)), ("HPF", (0x0A, 100, 4)), ("BPF", (0x0A, 100, 3))):
    dev.turn(1, wait=0.5)
    picture(dev, "fx_" + name.lower())
    check(f"FX {name} behind Distortion: its unit and values", stage(0)[0] == 0x0F and stage(1) == unit, (stage(0), stage(1)))
    if name in ("HPF", "BPF"):
        continue
    mc.press(dev, "edit_prev", wait=0.15)
    wrong, got = [], 0
    for d in [-1] * 2 + [1] * 73:
        dev.turn(d, wait=0.06)
        i, a, b = ifx()[1], stage(0)[0], stage(1)[0]
        good = b == own[i] if own[i] or a in (0, 0x16) else b == unit[0]
        got += b == unit[0]
        if not good:
            wrong.append((i + 1, hex(a), hex(b)))
    check(f"FX {name}: behind every preset with a free second stage but the ring modulator, up to 74", not wrong and got > 40, (wrong, got))
    while ifx()[1] != 2:
        dev.turn(-1, wait=0.04)
    dev.run(0.2)
    mc.press(dev, "edit_next", wait=0.15)
dev.turn(1, wait=0.5)
check("and nothing comes behind BPF", stage(1)[:1] == (0x0A,), stage(1))
for _ in range(5):
    dev.turn(-1, wait=0.15)
dev.run(0.3)
mc.press(dev, "edit_next", wait=0.2)
for _ in range(5):
    dev.turn(1, wait=0.12)
dev.run(0.4)
check("DRIVE 10 is Korg's own pair of values", stage(1) == (0x10, 127, 11), stage(1))
check("the other parts keep their second stage", all(stage(2 * n + 1)[0] != 0x10 for n in range(1, 16)), [hex(stage(2 * n + 1)[0]) for n in range(16)])
mc.press(dev, "edit_prev", wait=0.2)
mc.press(dev, "edit_prev", wait=0.2)
dev.turn(1, wait=0.6)                                 # IFX 4, Decimator
check("DRIVE behind the decimator, which crashed before stage2-memory", ifx() == (1, 3) and stage(0)[0] == 9 and stage(1)[0] == 0x10, (ifx(), stage(0), stage(1)))
for _ in range(2):
    dev.turn(1, wait=0.4)                             # IFX 6, Ring Modulator
picture(dev, "fx_no")
check("the ring modulator gets nothing behind it", ifx() == (1, 5) and stage(0)[0] == 0x16 and stage(1)[0] == 0, (ifx(), stage(0), stage(1)))
for _ in range(3):
    dev.turn(-1, wait=0.3)
dev.run(0.3)
check("back on Distortion the effect is back", stage(1)[0] == 0x10, stage(1))
# SWEEP and RAND: the cutoff of each note, while the pattern's own stays
kept = line()
for s in range(16):
    dev.m.uc.mem_write(dev.a(part + 48 + 12 * s), bytes([1, 72, 84, 1, 49, 0, 0, 0]))
own = byte(13)
heard = []
hook = dev.m.uc.hook_add(UC_HOOK_CODE, lambda uc, a, n, x: heard.append(cutoff()) if uc.reg_read(UC_ARM_REG_R0) == 0 else None, begin=0xC005AD48, end=0xC005AD48)


def cutoffs():
    heard.clear()
    mc.press(dev, KEYS["play"], wait=2.3)
    mc.press(dev, KEYS["stop"], wait=0.4)
    return heard[:16]


for _ in range(3):
    mc.press(dev, "edit_prev", wait=0.12)             # SWEEP
for _ in range(10):
    dev.turn(1, wait=0.1)
got = cutoffs()
turn = [min(i, 16 - i) for i in range(16)]
check("SWEEP 10 over 16 notes: up to 80 more and back", any(got == [min(127, own + 10 * t) for t in turn[k:] + turn[:k]] for k in range(16)), (own, got))
check("and the pattern keeps its cutoff", byte(13) == own, (own, byte(13)))
for _ in range(10):
    dev.turn(-1, wait=0.1)
check("without it every note has the part's own", set(cutoffs()) == {own}, got)
mc.press(dev, "edit_next", wait=0.12)
mc.press(dev, "edit_next", wait=0.12)                 # RAND
for _ in range(4):
    dev.turn(1, wait=0.1)
got = cutoffs()
picture(dev, "fx_rand")
check("RAND 4: each note a little off, by 20 at most", len(set(got)) > 6 and max(abs(v - own) for v in got) <= 20, (own, got))
dev.m.uc.hook_del(hook)
dev.m.uc.mem_write(dev.a(part + 48), bytes(kept))
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.3)
screen()
dev.turn(-1, wait=0.4)
check("303 off takes the effect out and gives the cutoff back", stage(1)[0] == 0 and cutoff() == own, (stage(1), cutoff(), own))
dev.turn(1, wait=0.4)
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.3)

# WASP KICK on part 2, beside the 303 on part 1: the part carries modulation 8, its record is ours, DRIVE sits on the part's second stage
two = box.record(1)
kb = lambda o: dev.read(two + o, 1)[0]
MOD8 = 0xC019FFFC + 7 * 0x58 + 4
theirs, had = dev.read(MOD8, 0x58), (kb(16), kb(17), kb(18))
dev.run(3.2)
mc.goto_top(dev, 4)
mc.press(dev, "menu", wait=0.8)
dev.turn(1, wait=0.5)
check("KICK: the 303's part is refused", byte(16) != 7 and dev.read(MOD8, 0x58) == theirs, byte(16))
had1 = (byte(16), stage(1))
mc.press(dev, KEYS["tap"], wait=0.2)
closed = bytes(dev.fb())
for _ in range(4):
    mc.press(dev, "edit_next", wait=0.12)             # FX
for _ in range(3):
    dev.turn(1, wait=0.2)
dev.run(0.4)
picture(dev, "kick_303")
dev.turn(-3, wait=0.2)
for _ in range(4):
    mc.press(dev, "edit_prev", wait=0.12)
check("and its FX page says 303 there and takes nothing", bytes(dev.fb()) == closed and (byte(16), stage(1)) == had1, (had1, stage(1)))
mc.press(dev, KEYS["tap"], wait=0.2)
mc.press(dev, "edit_next", wait=0.15)
dev.turn(1, wait=0.2)                                 # PART 2
mc.press(dev, "edit_prev", wait=0.15)
dev.turn(1, wait=0.6)
picture(dev, "kick")
check("KICK: part 2 carries modulation 8, and that is ours", kb(16) == 7 and bytes(dev.read(MOD8, 9)) == b"WASP KICK", (kb(16), bytes(dev.read(MOD8, 9))))
for _ in range(6):
    mc.press(dev, "edit_next", wait=0.12)             # DRIVE
for _ in range(5):
    dev.turn(1, wait=0.12)
dev.run(0.5)
picture(dev, "kick_drive")
check("KICK DRIVE sits behind the insert effect of part 2 only", stage(3)[0] == 0x10, (stage(2), stage(3)))
own2 = kb(0x21)
mc.press(dev, "edit_next", wait=0.12)                 # IFX 2
dev.turn(1, wait=0.6)
picture(dev, "kick_ifx2")
check("KICK IFX 2 on the first page: LOUD, and the insert effect's type stays", stage(3)[0] == 5 and kb(0x21) == own2, (stage(3), kb(0x21), own2))
dev.turn(-1, wait=0.6)
check("and back to DRIVE", stage(3)[0] == 0x10, stage(3))
mc.press(dev, KEYS["tap"], wait=0.2)
for _ in range(3):
    dev.turn(1, wait=0.1)                             # MOD 2 on the filter
mc.press(dev, "edit_next", wait=0.12)
dev.turn(1, wait=0.1)                                 # SINE
mc.press(dev, "edit_next", wait=0.12)
dev.turn(1, wait=0.6)                                 # RATE 1/16
picture(dev, "kick_mod2")
got = list(struct.unpack("9b", bytes(dev.read(0xC06924DD + 9, 9))))
check("MOD 2: its rate and strength reach the engine beside PUNCH", got[1] == 13 and got[3] > 0 and got[6] == 30, got)
mc.press(dev, KEYS["tap"], wait=0.2)
dev.turn(-1, wait=0.6)
check("off gives the modulation back, the part's and the firmware's", (kb(16), kb(17), kb(18)) == had and dev.read(MOD8, 0x58) == theirs, ((kb(16), kb(17), kb(18)), had))
check("and takes the effect out", stage(3)[0] != 0x10, stage(3))
picture(dev, "kick_off")
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.3)

# the pads' mode, the filter keys and the bars stay the player's while a page is open: once SEQUENCER was on, nothing but EXIT led out of it
modes = {19: "TRIGGER", 21: "SEQUENCER", 23: "KEYBOARD", 24: "CHORD", 25: "STEP JUMP", 27: "PATTERN SET", 16: "PART MUTE"}
modeleds = lambda: tuple(dev.m.leds.get(0x20 if k == 16 else k + 0x0F if k == 19 else k + 0x0E if k == 21 else k + 0x0D if k < 26 else 0x27, 0) for k in modes)
mc.press(dev, 21, wait=0.4)
for name, page in (("WASP 303", 3), ("WASP KICK", 4), ("EUCLID", 5)):
    mc.goto_top(dev, page)
    mc.press(dev, "menu", wait=1.0)
    seen = []
    for k in (*modes, 21, 19):
        mc.press(dev, k, wait=0.4)
        seen.append(modeleds())
    check(f"{name}: every pad mode can be chosen while it is open", len(set(seen[:7])) == 7 and seen[7] == seen[1] and seen[8] == seen[0], seen)
    check(f"{name}: and the page stays", band(0, 9, 128) > 0.5, round(band(0, 9, 128), 2))
    mc.press(dev, "exit", wait=0.6)
    mc.press(dev, "exit", wait=0.3)

# the most a page can be asked for: four bars, every row turned fast while it plays, and all other knobs with it. A fault would stand on
# the display instead of the page, without its inverted head.
bars = dev.read(dev.u32(0xC033E6A4) + 4 + 37, 1)[0]
dev.call(0xC004A560, dev.u32(0xC033E6A4), 3, 1)      # the pattern's length, as its page sets it
mc.press(dev, KEYS["play"], wait=0.2)
for name, page, rows_ in (("WASP 303", 3, 8), ("WASP KICK", 4, 8), ("EUCLID", 5, 6)):
    mc.goto_top(dev, page)
    mc.press(dev, "menu", wait=0.8)
    broken = []
    for turn_ in range(3 if name == "WASP 303" else 2):
        if turn_ == (1 if name == "EUCLID" else 2):
            mc.press(dev, KEYS["tap"], wait=0.4)      # its FX page, eight fields as well
        for row in range(rows_):
            for d in (1, 1, 5, 12, 12, -3, 12, 1, 1, 1):
                if turn_ < 2 and name == "WASP 303" and row == 6:
                    break                             # FX: the dial goes to that page
                dev.turn(d, wait=0.02)
            for k in range(12):
                dev.m.send([2, k, 0, 40 + 15 * k, 0])
                dev.run(0.01)
            dev.run(0.5)
            mc.press(dev, "edit_next", wait=0.4)      # also shuts the firmware's window of the last knob
            if band(0, 9, 128) < 0.5:
                broken.append((turn_, row))
    if name == "WASP 303":
        mc.press(dev, "exit", wait=0.4)
        screen()
        for page_ in range(4):
            mc.press(dev, KEYS["tap"], wait=0.2)
            for n in range(16 if page_ else 0):       # on FX the pads stay the firmware's
                pad(n)
            dev.turn(3, wait=0.2)
            if band(0, 9, 128) < 0.5:
                broken.append("steps")
        check("a line fills all four bars", any(step(s)[0] for s in range(48, 64)))
        mc.press(dev, KEYS["tap"], wait=0.2)
    picture(dev, name.split()[-1].lower() + "_long")
    check(f"{name}: four bars, playing, everything turned: no fault", not broken, broken)
    mc.press(dev, "exit", wait=0.6)
mc.press(dev, KEYS["stop"], wait=0.4)
dev.call(0xC004A560, dev.u32(0xC033E6A4), bars, 1)

# LPF, HPF and BPF go on to GABBER, TRIBE and FRENCH: the filter types 17 to 25
screen()
TYPE, CUT, RES, IFX = 12, 13, 14, 32
FILTER = {"LPF": 0x12, "HPF": 0x14, "BPF": 0x16}
mc.press(dev, "exit", wait=0.6)
pad(0)
insert = dev.read(part + IFX, 3)
for fam, (name, code) in enumerate(FILTER.items()):
    last = (6, 11, 16)[fam]
    for _ in range(9):
        if byte(TYPE) == last:
            break
        mc.press(dev, code, wait=0.25)
    check(f"{name} still walks through the firmware's own types", byte(TYPE) == last, byte(TYPE))
    seen = []
    for k in range(4):
        mc.press(dev, code, wait=0.4)
        seen.append(byte(TYPE))
        picture(dev, f"key_{name}{k}")
    own = 17 + 3 * fam
    check("behind them come GABBER, TRIBE and FRENCH, then OFF", seen == [own, own + 1, own + 2, 0], seen)
    mc.press(dev, code, wait=0.4)
    check(f"and {name} starts over", byte(TYPE) == (1, 7, 12)[fam], byte(TYPE))
for _ in range(9):
    if byte(TYPE) == 6:
        break
    mc.press(dev, FILTER["LPF"], wait=0.25)
seen = []
for name in ("LPF", "HPF", "HPF", "BPF", "LPF"):
    mc.press(dev, FILTER[name], wait=0.4)
    seen.append(byte(TYPE))
check("another key keeps the style", seen == [17, 20, 21, 24, 18], seen)
was = byte(CUT)
for d in (256 - 30, 256 - 30, 60, 60, 60, 256 - 40):
    dev.m.send([1, 2, 0, d, 0])
    dev.run(0.15)
check("CUTOFF turns", byte(CUT) != was, (was, byte(CUT)))
check("the insert stays as it was", dev.read(part + IFX, 3) == insert, insert.hex())
pad(1)
pad(0)
dev.run(0.3)
check("another part and back changes nothing", byte(TYPE) == 18, byte(TYPE))
# the LED of the key is lit whichever part is selected, also from one of our types to the next
LEDS = (0x0C, 0x0D, 0x0E)
types = [17, 18, 20, 25, 7, 0, 3]
family = lambda t: None if t == 0 else (t - 17) // 3 if t > 16 else (t > 6) + (t > 11)
kept = [byte(TYPE + 0x330 * p) for p in range(7)]
for p, t in enumerate(types):
    dev.m.uc.mem_write(dev.a(part + TYPE + 0x330 * p), bytes([t]))
wrong = []
for a in range(7):
    for b in range(7):
        if a != b:
            pad(a)
            pad(b)
            dev.run(0.4)
            if [dev.m.leds.get(i, 0) > 0 for i in LEDS] != [family(types[b]) == i for i in range(3)]:
                wrong.append((types[a], types[b]))
check("the LEDs of the filter keys follow the part", not wrong, wrong)
for p, t in enumerate(kept):
    dev.m.uc.mem_write(dev.a(part + TYPE + 0x330 * p), bytes([t]))
pad(1)
pad(0)


def shifted(key):
    dev.m.send([0, 0x0A, 1, 0, 0])
    dev.run(0.1)
    mc.press(dev, key, wait=0.3)
    dev.m.send([0, 0x0A, 0, 0, 0])
    dev.run(0.3)
    return byte(TYPE)


seen = [shifted(FILTER["LPF"]), shifted(FILTER["LPF"])]
check("SHIFT and the key: off, and on again with TRIBE", seen == [0, 18], seen)
# WRITE, another pattern and back
for key in ("write", "write", "menu"):
    mc.press(dev, {"write": 0x0E, "menu": 0x09}[key], wait=0.8)
dev.run(1)
home = dev.u32(0xC06B2420)
dev.turn(1, wait=0.8)
away = dev.u32(0xC06B2420)
dev.turn(-1, wait=0.8)
check("a stored pattern keeps the type", away != home and byte(TYPE) == 18, (home, away, byte(TYPE)))
top = dev.read(0xC0049EF0, 1)[0] + 1
check("the insert list has no effect of ours: it ends at 74", top == 74, top)
check("no assertion by the filter keys", not dev.m.asserts, dev.m.asserts)

mc.goto_blechy(dev)
dev.run(1.5)
shots = set()
for i in range(12):
    dev.run(0.12)
    if dev.fb() not in shots:
        shots.add(dev.fb())
        picture(dev, f"wasp{len(shots)}")
check("the wasp dances on the last page, also while nothing plays", len(shots) == 4, len(shots))
mc.press(dev, KEYS["play"], wait=0.3)
shots = set()
for i in range(30):
    dev.run(0.06)
    if dev.fb() not in shots:
        shots.add(dev.fb())
        picture(dev, f"dance{len(shots)}")
check("and dances while the pattern plays", len(shots) == 4, len(shots))
mc.press(dev, KEYS["stop"], wait=0.3)
# a page that breaks off (firmware/wasp_guard.s). Too little time drops what it was at and goes on; anything else stops it, and opening starts it anew
RUNTIME = 0xC01AE000
poke = lambda at, v: dev.m.uc.mem_write(dev.a(RUNTIME + at), struct.pack("<I", v))
time_, fuel = dev.u32(RUNTIME + 28), dev.u32(RUNTIME + 24)
screen()
if step(0)[0] == 0:
    pass
dev.turn(1, wait=0.4)
poke(28, 0)
dev.turn(1, wait=0.2)
poke(28, time_)
dev.turn(1, wait=0.5)
check("too little time for a few frames: WASP 303 goes on", band(0, 9, 128) > 0.5, round(band(0, 9, 128), 2))
mc.press(dev, "edit_prev", wait=0.2)                  # IFX 2
dev.turn(1, wait=0.6)
was = stage(1)[0]
poke(24, 60)
dev.turn(1, wait=0.4)
poke(24, fuel)
dev.run(0.6)
picture(dev, "stopped_303")
check("a fault: the page says so, and its effect is out", band(0, 9, 128) < 0.5 and stage(1)[0] == 0, (was, stage(1), round(band(0, 9, 128), 2)))
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.4)
screen()
picture(dev, "again_303")
check("opened again it runs", band(0, 9, 128) > 0.5, round(band(0, 9, 128), 2))
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.4)
# WASP INFO (firmware/info.js): it has seen that fault; a page switched off gives everything back and does not open; TAP and STOP for all three
screen()
dev.turn(1, wait=0.4)
mc.press(dev, "edit_prev", wait=0.2)
dev.turn(1, wait=0.6)
was = stage(1)[0]
mc.press(dev, KEYS["tap"], wait=0.02)
dev.m.send([0, KEYS["tap"], 1, 0, 0])
dev.run(1.0)
picture(dev, "help_303")
dev.turn(-1, wait=0.6)
dev.m.send([0, KEYS["tap"], 0, 0, 0])
dev.run(0.4)
picture(dev, "undo_303")
check("TAP held and the dial: the page is back, without a window of the firmware", band(0, 9, 128) > 0.5, round(band(0, 9, 128), 2))
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.4)
mc.goto_top(dev, 6)
mc.press(dev, "menu", wait=0.8)
for n in range(5):
    picture(dev, f"info{n + 1}")
    if n == 1:
        dev.turn(-1, wait=0.4)
        picture(dev, "info_off")
        check("PAGES: WASP 303 off, its effect is out", stage(1)[0] == 0, stage(1))
    mc.press(dev, KEYS["tap"], wait=0.4)
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.4)
screen()
grid = lambda: all(dev.fb()[(y // 8) * 128 + 32] >> (y % 8) & 1 for y in range(20, 36))      # the line between its first two fields
check("and it does not open", not grid())
picture(dev, "off_303")
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.4)
for _ in range(2):                                    # TAP held and STOP: all off, all on
    dev.m.send([0, KEYS["tap"], 1, 0, 0])
    dev.run(0.1)
    mc.press(dev, KEYS["stop"], wait=0.2)
    dev.m.send([0, KEYS["tap"], 0, 0, 0])
    dev.run(0.3)
screen()
check("all off and all on again: it opens", grid())
mc.press(dev, "exit", wait=0.6)
mc.press(dev, "exit", wait=0.4)
mc.goto_top(dev, 6)
mc.press(dev, "menu", wait=0.8)
for _ in range(4):
    mc.press(dev, KEYS["tap"], wait=0.3)
dev.turn(1, wait=2.0)
picture(dev, "save_patterns")
check("INFO leads to EXPORT ALL PATTERN", dev.screen()["number"] == 15, dev.screen())
for _ in range(4):
    mc.press(dev, "exit", wait=0.5)
NUMBER = 0xC06B2420
screen()
mc.press(dev, KEYS["stop"], wait=0.2)
was = dev.u32(NUMBER)
for d in (1, 1, 1, -1):
    dev.turn(d, wait=0.3)
check("the dial in WASP 303 leaves the pattern alone", dev.u32(NUMBER) == was, (was, dev.u32(NUMBER)))
mc.press(dev, "exit", wait=0.8)
dev.turn(1, wait=0.5)
check("and chooses patterns again outside", dev.u32(NUMBER) != was, dev.u32(NUMBER))
check("still no assertion", not dev.m.asserts, dev.m.asserts)
off = mc.boot(payload, adapter=False, seconds=3)              # on batteries, the power key ends it
off.m.send([6, 1, 0, 0, 0])
bye = json.loads((ROOT / "firmware/power-off.json").read_text())["changes"][1]["bytes"]
seen = []
for i in range(60):
    off.run(0.02)
    if off.fb() not in seen:
        seen.append(off.fb())
        picture(off, f"off{len(seen):02d}")
check("switching off: the wasp says goodbye", bytes.fromhex(bye) in seen, len(seen))
sys.exit(1 if failed else 0)
