#!/usr/bin/env python3
"""The faults found in 0.3.1.8, each with the steps that showed it, on the fast emulator (tools/fast). One line each: ok or FAIL.
    python3 tools/fault_check.py SYSTEM.VSB flash.bin card.img [NAME ...]"""
import ctypes
import json
import os
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools/fast"))
sys.path.insert(0, str(ROOT / "tools"))
from dev import Dev  # noqa: E402
from pages import Hands  # noqa: E402

FILES = [Path(p).read_bytes() for p in sys.argv[1:4]]
ONLY = [a for a in sys.argv[4:] if a != "--edit"]
PATTERN, SELECTED, PSEL, PLAYER, APP_OPEN, MODS = 0xC033E6A4, 0xC06B2428, 0xC03487E8, 0xC034029C, 0xC01D6B58, 0xC019FFFC + 0x26C
REC, STOP, PLAY, TAP, EDITL, MENU, SHIFT, PARTL, EDITR, EXIT, WRITE, PARTR = 0, 1, 2, 3, 8, 9, 10, 11, 12, 13, 14, 15
W303, KICK, EUCLID, INFO = 3, 4, 5, 6
dev = Dev(*FILES)
if not dev.boot():
    sys.exit("the main screen did not come")
dev.run(6)
cases, failed = [], []


def case(name):
    def add(f):
        cases.append((name, f))
        return f
    return add


pat = lambda: dev.u32(PATTERN) + 4
rec = lambda p: pat() + 0x800 + p * 0x330
byte = lambda p, o: dev.read(rec(p) + o, 1)[0]
poke = lambda p, o, *v: dev.m.uc.mem_write(rec(p) + o, bytes(v))
steps = lambda p: bytes(b for s in range(64) for b in dev.read(rec(p) + 48 + 12 * s, 8))
heard = lambda p: [bytes(dev.read(rec(p) + 48 + 12 * s, 8)) if dev.read(rec(p) + 48 + 12 * s, 1)[0] else b"" for s in range(64)]
on = lambda p: [dev.read(rec(p) + 48 + 12 * s, 1)[0] for s in range(64)]
mod = lambda p: tuple(dev.read(rec(p) + 16, 3))
stage2 = lambda p: dev.read(0xC03478A8 + (2 * p + 1) * 0x72, 1)[0]
led = lambda k: dev.m.leds.get(k)
number = lambda: dev.u32(dev.u32(PLAYER) + 0x318)
opened = lambda: dev.u32(APP_OPEN) != 0
M_GEN, STORE_PENDING, STORE_FRAME = 0xC01D6E20, 0xC01AE0B8, 0xC01AE0BC
CONFIRM = 0xC0180F10                                                   # the setting PATTERN CONFIRM, behind it the browse in STOP
OLD = "--edit" in sys.argv                                      # a firmware whose EDIT keys choose the field: up to 0.3.1.8
hands = None if OLD else Hands(dev, lambda: dev.u32(APP_OPEN))
key, turn = dev.key, dev.turn


def edit(n):
    if not OLD:
        return hands.field(n)
    for _ in range(abs(n)):
        key(EDITR if n > 0 else EDITL, .06)


def pad(n, wait=.12):
    dev.m.send([4, n, 0, 100, 1]); dev.run(.05); dev.m.send([4, n, 0, 0, 0]); dev.run(wait)


def back():
    """TAP held and the dial: the last change back."""
    dev.m.send([0, TAP, 1, 0, 0]); dev.run(.1); turn(1, .1); dev.m.send([0, TAP, 0, 0, 0]); dev.run(.6)


def panic():
    dev.m.send([0, TAP, 1, 0, 0]); dev.run(.1); key(STOP, .15); dev.m.send([0, TAP, 0, 0, 0]); dev.run(.5)


def out():
    for _ in range(4):
        key(EXIT, .12)


def fill(p, bars=1):
    for s in range(64):
        poke(p, 48 + 12 * s, 1 if s < bars * 16 and s % 3 == 0 else 0, 72, 84, 1, 61 + s % 5, 0, 0, 0)


def row():
    screens = dev.u32(0xC03404C0)
    return dev.screen()["number"], dev.u32(dev.u32(screens + 0x20) + 0x20)


def bars(n):
    dev.m.uc.mem_write(pat() + 37, bytes([n - 1]))


@case("1 EUCLID: back after another part leaves that part alone")
def _():
    fill(0), fill(1)
    dev.menu(EUCLID); turn(1, .5); edit(1); turn(1, .5)
    key(PARTR, .6)
    had = steps(1); back()
    return steps(1) == had


@case("3 WASP 303: back takes a pad's step back, chords and all, and nothing older")
def _():
    fill(0); poke(0, 48 + 12 * 3, 1, 72, 84, 1, 61, 65, 68, 0)
    dev.menu(W303); edit(5); turn(1, .8); line = steps(0)
    seen = []
    for page in range(3):
        key(TAP, .2)
        if page == 0: key(TAP, .2)
        for s in (0, 5):
            for again in range(2):                    # the second press on NOTES takes the step out
                had = steps(0); pad(s); changed = steps(0) != had; back(); seen.append((steps(0) == had, changed)); pad(s) if page == 0 and not again else None
    return all(a for a, b in seen) and sum(b for a, b in seen) >= 8, seen


@case("4 WASP KICK: off gives a part's own modulation 8 back")
def _():
    poke(0, 16, 7, 40, 90)
    dev.menu(KICK); turn(1, .5); turn(-1, .5)
    return mod(0) == (7, 40, 90), mod(0)


@case("5 EUCLID and WASP 303: EXIT in the middle of writing, and the line is whole")
def _():
    bars(4); seen = []
    for page, go in ((EUCLID, lambda: (key(TAP, .2), turn(1, .02))), (W303, lambda: (edit(5), turn(1, .02)))):
        fill(0, 4); dev.menu(page); go(); key(EXIT, .02, .02); dev.run(1.5); early = steps(0)
        o = on(0)
        seen.append((sum(o[:16]) > 3, o[:12] == o[16:28] == o[32:44] == o[48:60]))
        dev.menu(page); dev.run(1); seen.append(steps(0) == early); out()
    return all(seen[0]) and seen[1] and all(seen[2]) and seen[3], seen


@case("5 and a pattern change in between writes nothing into the new pattern")
def _():
    bars(4); seen = []
    for wait in (.0, .03, .06, .1, .2):
        dev.menu(EUCLID); key(TAP, .2); turn(1, .02); key(EXIT, wait, .02); turn(1, .0); key(MENU, .02)
        dev.run(.6); now = steps(0); num = number(); bank = dev.read(pat(), 0x4000); dev.run(1.5)
        seen.append((num, dev.read(pat(), 0x4000) == bank and steps(0) == now)); out()
    return all(b for a, b in seen), seen


@case("6 WASP KICK: back brings the kick home to the part it had")
def _():
    a, b = mod(0), mod(1)
    dev.menu(KICK); turn(1, .5); edit(3); turn(5, .3); mine = mod(0)
    edit(-2); turn(1, .3); edit(-1); turn(1, .5); moved = mod(0) == a and mod(1)[0] == 7
    back()
    return moved and mod(0) == mine and mod(1) == b, (moved, mine, mod(0), mod(1), b)


@case("7 EUCLID: the KEY chosen on an empty part stays")
def _():
    poke(2, 48, *bytes(768)); key(PARTR), key(PARTR)
    dev.menu(EUCLID); edit(3); turn(1, .2); turn(1, .2); key(TAP, .2); turn(1, .6)
    low = min(dev.read(rec(2) + 48 + 12 * s + 4, 1)[0] - 1 for s in range(16) if on(2)[s])
    return low >= 60, low


@case("8 EUCLID: LINE, back and LINE again are the same line")
def _():
    poke(2, 48, *bytes(768)); key(PARTR), key(PARTR)
    dev.menu(EUCLID); key(TAP, .2); turn(1, .6); one = heard(2); back(); turn(1, .6)
    return heard(2) == one, (one[:4], heard(2)[:4])


@case("9 WASP 303: another part and back keeps the way to the old steps")
def _():
    fill(0); fill(1); had, other = steps(0), steps(1)
    dev.menu(W303); edit(5); turn(1, .6); turn(1, .6)
    edit(-4); turn(1, .3); turn(-1, .3); edit(4); turn(-1, .6); turn(-1, .6)
    return steps(0) == had and steps(1) == other


@case("10 WASP KICK: TYPE stays on the 303's part")
def _():
    dev.menu(W303); turn(1, .4); out(); dev.menu(KICK); edit(2); OLD or hands.menu(); a = dev.fb(); turn(1, .4)
    return dev.fb() == a


@case("11 PLAY after a wheel step, a knob and another wheel step in a tenth of a second")
def _():
    seen = []
    for first in (1, 255):
        for second in (1, 255):
            for wait in (.005, .02, .05):
                dev.m.send([1, 0, 0, first, 0]); dev.run(wait)
                dev.m.send([2, 0, 0, 0, 0]); dev.run(.004); dev.m.send([2, 0, 0, 200, 0]); dev.run(wait)
                dev.m.send([1, 0, 0, second, 0]); dev.run(1.5)
                key(PLAY, .5); seen.append(led(9)); key(STOP, .3); key(EXIT, .2)
                turn(1, .3); key(MENU, .6)
    return all(seen), seen


@case("11 and a load that really runs is not disturbed: what plays is the pattern in the bank")
def _():
    seen = []
    for n in range(40):
        wait = .002 + n * .004
        dev.m.send([1, 0, 0, 1 if n % 3 else 255, 0]); dev.run(wait)
        if n % 2:                                                    # and with a knob and a wheel step in the middle of it
            dev.m.send([2, 0, 0, 0, 0]); dev.run(.003); dev.m.send([2, 0, 0, 200, 0]); dev.run(.003); dev.m.send([1, 0, 0, 1, 0]); dev.run(wait)
        key(PLAY, .5, .03)
        if led(9) != 255:                                            # the firmware drops a PLAY while it loads; the next one has to work
            dev.run(.5); key(PLAY, .5)
        num = number()
        bank = dev.u32(0xC0180F00 + 0x1C)
        same = n % 2 or dev.read(pat() + 0x800, 0x3300) == dev.read(bank + 0x800, 0x3300) if 0xC0000000 < bank < 0xC4000000 else None
        seen.append((led(9) == 255, 0 <= num < 250, same)); key(STOP, .3); key(EXIT, .3); turn(1, .4); key(MENU, .8)      # a pattern without an edit again
    return all(a and b and c is not False for a, b, c in seen), [s for s in seen if not all(s)]


@case("12 WASP INFO leads to EXPORT ALL PATTERN every time, also after a look around there")
def _():
    seen = []
    for n in range(5):
        dev.menu(INFO)
        for _ in range(4): key(TAP, .2)
        turn(1, 1.8); seen.append(row())
        edit(n * 3 % 7); out()
    return seen == [(15, 1)] * 5, seen


@case("13 WASP KICK: TAP + STOP gives the part its own modulation back, and a second time the kick as it was")
def _():
    poke(1, 16, 3, 40, 50); key(PARTR)
    dev.menu(KICK); turn(1, .4); edit(3); turn(-7, .3); edit(3); turn(1, .6); kick, fx = mod(1), stage2(1); out()
    theirs = bytes(dev.read(MODS, 0x58)); panic(); off = mod(1), stage2(1), bytes(dev.read(MODS, 0x58)) != theirs
    panic(); dev.run(1.5); again = mod(1), stage2(1)
    dev.menu(KICK); turn(-1, .6); end = mod(1)
    return kick[0] == 7 and fx and off[0] == (3, 40, 50) and off[2] and off[1] != fx and again == (kick, fx) and end == (3, 40, 50), (kick, fx, off, again, end)


@case("13 and off in one pattern, on in another: that one gets no kick")
def _():
    dev.menu(KICK); turn(1, .5); out(); panic(); key(WRITE, .4); key(WRITE, 2); turn(1, .8); key(MENU, .8); before = mod(0); panic(); dev.run(1.5)
    return mod(0) == before and before[0] != 7, (number(), before, mod(0))


@case("14 EXPORT ALL EFFECTS writes the firmware's modulation 8, not the kick")
def _():
    own = bytes(dev.read(MODS, 0x58)); dev.menu(KICK); turn(1, .6); ours = bytes(dev.read(MODS, 0x58)); out()
    at, w = 0xC01D6E00, lambda a, v: dev.m.uc.mem_write(a, struct.pack("<I", v))
    w(dev.u32(0xC03404C0) + 0x60, 45), w(at + 0xE0, 8), w(at + 0xE4, 0), w(at + 8, 2)      # the third of BLECHTRIBE's pages in DATA UTILITY
    key(MENU, .5); key(MENU, 4)
    card = bytes(dev.card)
    return own[12:80] in card and ours[12:80] not in card and bytes(dev.read(MODS, 0x58)) == ours, (own[12:80] in card, ours[12:80] in card)


@case("15 the hour's test leaves the pages and the log alone while WASP INFO is open")
def _():
    dev.menu(INFO)
    for _ in range(3): key(TAP, .2)
    turn(1, .5); out(); dev.menu(INFO); dev.run(25); key(STOP, .3); dev.run(3); out(); seen = []
    for r in (W303, EUCLID, KICK):
        dev.menu(r); seen.append(opened()); out()
    return all(seen), seen


def notes(seconds):
    """How many notes start: the machine's own list of what goes to the sound engine"""
    n = dev.lib.event_count(); dev.run(seconds); now = dev.lib.event_count()
    at = ctypes.cast(dev.lib.at_events(), ctypes.POINTER(ctypes.c_double))
    return sum(at[i % 4096 * 6 + 1] == 2 for i in range(max(n, now - 4096), now))


transport = lambda: dev.u32(dev.u32(0xC03405BC) + 0x308)


@case("22 the hour's test does not pause a pattern that runs, and STOP ends it for good")
def _():
    seen = []
    for bars_, tempo, first, wait in ((1, 1200, 0, .3), (4, 1233, 1, .3), (4, 1233, 0, .03), (2, 1500, 1, 1.5)):
        dev.m.uc.mem_write(pat() + 34, struct.pack("<H", tempo)); bars(bars_)
        for s in range(0, 64, 4):
            poke(8, 48 + 12 * s, 1, 72, 84, 1, 61, 0, 0, 0)
        if first: key(PLAY, .5)
        dev.menu(INFO)
        for _ in range(3): key(TAP if OLD else EDITR, .2)
        turn(1, wait)
        run = transport(); key(STOP, 3); seen.append((run, transport(), notes(3))); out()
    return all(a == 1 and b == 0 and n == 0 for a, b, n in seen), seen


@case("23 SHIFT and PLAY while another pattern is shown goes there at once, and it sounds")
def _():
    def shift_play():
        dev.m.send([0, SHIFT, 1, 0, 0]); dev.run(.05); key(PLAY, .1); dev.m.send([0, SHIFT, 0, 0, 0]); dev.run(1)
    key(PLAY, 1); there = notes(2); turn(1, .1); shift_play(); a = transport(), number(), notes(2)
    shift_play(); b = transport(), number(), notes(2)
    key(STOP, .5); c = transport(), notes(2); turn(1, 1); key(MENU, 1); d = transport(), number(), notes(2)
    return there > 0 and a == (1, 1, there) and b == (1, 1, there) and c == (0, 0) and d == (0, 2, 0), (there, a, b, c, d)


@case("16 TAP + STOP works in the menu, and a TAP let go there does not count as held")
def _():
    dev.menu(KICK); turn(1, .5); out(); key(MENU, .4); panic(); out(); off = mod(0)[0]; dev.menu(KICK); shut = not opened(); out()
    panic(); dev.menu(KICK); there = opened(); out()
    dev.m.send([0, TAP, 1, 0, 0]); dev.run(.1); key(MENU, .3); dev.m.send([0, TAP, 0, 0, 0]); dev.run(.1); out(); key(STOP, .5); dev.menu(W303)
    return off != 7 and shut and there and opened(), (off, shut, there, opened())


@case("18 WASP 303: after TAP + STOP twice OSC EDIT is still Glide alone")
def _():
    dev.menu(W303); turn(1, .5); out(); panic(); panic(); a = byte(0, 11); g = byte(0, 37)
    dev.m.send([2, 9, 0, 200, 0]); dev.run(.4); dev.m.send([2, 9, 0, 120, 0]); dev.run(.4)
    return byte(0, 11) == a and byte(0, 37) != g, (a, byte(0, 11), g, byte(0, 37))


@case("20 WASP KICK says OFF when its part has lost the kick")
def _():
    dev.menu(KICK); off = dev.fb()[:128 * 4]; turn(1, .5); shown = dev.fb()[:128 * 4]; out()
    dev.m.send([0, EXIT, 1, 0, 0]); dev.run(.1); pad(0, .5); dev.m.send([0, EXIT, 0, 0, 0]); dev.run(1)
    dev.menu(KICK); dev.run(.5)
    return shown != off and mod(0)[0] != 7 and dev.fb()[128 * 2:128 * 2 + 30] == off[128 * 2:128 * 2 + 30], mod(0)


@case("21 WASP 303 turned past the kick's part leaves the kick on, and stopped there takes the part")
def _():
    key(PARTR); dev.menu(KICK); turn(1, .5); out(); key(PARTL); dev.menu(W303); turn(1, .4); edit(1)
    turn(1, .5); turn(1, 2.5); past = mod(1)[0]; turn(-1, 3); taken = mod(1)[0]
    return past == 7 and taken != 7, (past, taken)


@case("24 a key that leaves the menu writes the settings only when the card is free")
def _():
    # a setting is changed, then the pages' values go to the card and SHIFT + pad 16 leaves the menu D ms later: once from the panel's task, now one after the other
    dev.menu(0); turn(-1, .3); made, bad = dev.u32(M_GEN), []
    for d in range(0, 81, 5):
        r, w = os.pipe()
        if os.fork() == 0:
            dev.m.send([0, SHIFT, 1, 0, 0]); dev.run(.05); dev.m.uc.mem_write(STORE_FRAME, bytes(4)); dev.m.uc.mem_write(STORE_PENDING, bytes((1, 0, 0, 0))); dev.run(d / 1000)
            dev.m.send([4, 15, 0, 99, 1]); dev.run(.05); dev.m.send([4, 15, 0, 0, 0]); dev.m.send([0, SHIFT, 0, 0, 0]); dev.run(1.5); os.write(w, json.dumps([dev.m.asserts, dev.u32(M_GEN) - made, dev.screen()["number"]]).encode()); os._exit(0)
        os.close(w)
        with os.fdopen(r) as p: got = json.loads(p.read() or "[0]")
        os.wait()
        if got != [[], 1, 9]: bad.append((d, got))
    return not bad, bad


@case("26 PATTERN CONFIRM switched off after a look at another pattern in STOP: the dial loads again and PLAY plays")
def _():
    dev.m.send([2, 0, 0, 90, 0]); dev.run(.3); turn(1, .5); view = dev.u32(CONFIRM + 4); key(PLAY, .5); key(EXIT, .3); key(MENU, .5)
    dev.m.uc.mem_write(CONFIRM, bytes(4)); dev.run(.3); out(); key(STOP, .5); was = number()
    turn(1, 1); now = number(); key(PLAY, .6)
    return view == 1 and now == was + 1 and led(PLAY), (view, was, now, led(PLAY))


@case("B5 the step pages show the part")
def _():
    dev.menu(W303); edit(1); turn(1, .2); key(TAP, .2); key(TAP, .3); a = dev.fb(); out(); dev.menu(W303); edit(1); turn(1, .2); turn(1, .2); key(TAP, .2); key(TAP, .3); b = dev.fb()
    return a[53:95] != b[53:95]


for name, f in cases:
    if ONLY and name.split()[0] not in ONLY:
        continue
    r, w = os.pipe()
    if os.fork() == 0:
        try:
            got = f(); good, seen = got if isinstance(got, tuple) else (got, "")
            if dev.m.asserts: good, seen = False, dev.m.asserts
            text = [bool(good) if good is not None else None, str(seen)[:600]]
        except Exception as e:                                         # noqa: BLE001
            text = [False, repr(e)[:300]]
        os.write(w, json.dumps(text).encode()); os._exit(0)
    os.close(w)
    with os.fdopen(r) as p:
        good, seen = json.loads(p.read() or '[false, "the emulator broke off"]')
    os.wait()
    print("ok  " if good else "FAIL" if good is not None else "?   ", name, "" if good else seen, flush=True)
    if good is False:
        failed.append(name)
sys.exit(1 if failed else 0)
