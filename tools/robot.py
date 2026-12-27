#!/usr/bin/env python3
"""Turns everything on our pages in the firmware emulator and looks for what breaks: first in order (each page, each field, the main dial to
both ends, each knob to both ends, each pad and key, stopped and playing), then at random with a seed. A page that stopped, a dropped frame,
an assertion of the firmware or a display task that stands still is printed with the last things done.
    .upstream/tools/emu/.venv/bin/python tools/robot.py dist/SYSTEM.VSB samples.all e2sPlugin.all [SECONDS] [SEED]"""
import random
import struct
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / ".upstream/tools/emu"), str(ROOT / ".upstream/tools/patch")]
import ht_osc_cases as osc  # noqa: E402
import menu_cases as mc  # noqa: E402
from pages import Hands, open_at  # noqa: E402

payload = Path(sys.argv[1]).read_bytes()[0x100:]
samples, plugin = (Path(p).read_bytes() for p in sys.argv[2:4])
seconds = int(sys.argv[4]) if len(sys.argv) > 4 else 300
seed = int(sys.argv[5]) if len(sys.argv) > 5 else 1
RUNTIME = 0xC01AE000
HEAD, FRAMES = 0, RUNTIME + 152
ERRORS = ("OK", "FUEL", "BAD_OPCODE", "BOUNDS", "DIV_ZERO", "STACK", "BAD_JUMP", "TIME", "CALL_DEPTH", "BAD_CONST", "BAD_STRING", "BAD_VAR", "API_UNKNOWN", "API_ARGC", "API_EVENT", "API_ARG", "TRUNCATED")
PAGES = [("WASP 303", 3, 8), ("WASP KICK", 4, 8), ("EUCLID", 5, 6)]
KEYS = {"rec": 0, "stop": 1, "play": 2, "tap": 3, "edit<": 8, "edit>": 12, "menu": 9, "shift": 10, "part<": 11}
mc.for_build(payload)
box = osc.Box(payload, None, data=samples, extra={"KORG/wasptribe/Plugin/e2sPlugin.all": plugin}, seconds=12)
dev = box.dev
hands = Hands(dev, lambda: dev.u32(open_at(ROOT / ".upstream")))
trail, faults = [], {}


def name_of(entry):
    blob = dev.u32(entry + 4)
    raw = bytes(dev.read(blob, 64))
    for n in ("WASP 303", "WASP KICK", "EUCLID", "WASP INFO", "Wespe"):
        if n.encode() in raw:
            return n
    return hex(blob)


def entries():
    import re
    text = (ROOT / ".upstream/tools/patch/script_vm.py").read_text()
    at = int(re.search(r"\bhead=(\d+)", text)[1])
    e, out = dev.u32(RUNTIME + at), []
    while e and len(out) < 20:
        out.append(e)
        e = dev.u32(e)
    return out


ours = {name_of(e): e for e in entries()}
print("entries", list(ours), flush=True)
frames_before = [dev.u32(FRAMES)]


def look(what):
    trail.append(what)
    del trail[:-14]
    for n, e in ours.items():
        if dev.u32(e + 12) == 3:
            key = (n, ERRORS[dev.u32(e + 16)] if dev.u32(e + 16) < len(ERRORS) else dev.u32(e + 16), dev.u32(e + 24))
            if key not in faults:
                print("FAULT", key, "after", trail, flush=True)
            faults[key] = faults.get(key, 0) + 1
            dev.m.uc.mem_write(dev.a(e + 12), struct.pack("<I", 2))
    if dev.m.asserts:
        key = ("ASSERT", str(dev.m.asserts)[:80])
        if key not in faults:
            print(key, "after", trail, flush=True)
        faults[key] = 1
        dev.m.asserts.clear()
    now = dev.u32(FRAMES)
    if now == frames_before[0]:
        frames_before.append(now)
        if len(frames_before) > 60:
            key = ("STILL", "no frame for sixty actions")
            if key not in faults:
                print(key, "after", trail, flush=True)
            faults[key] = 1
            del frames_before[1:]
    else:
        frames_before[:] = [now]


def turn(d, wait=0.05):
    dev.turn(d, wait=wait)
    look(f"dial {d:+d}")


def knob(i, v, wait=0.02):
    dev.m.send([2, i, 0, v, 0])
    dev.run(wait)
    look(f"knob {i}={v}")


def pad(n, v=100, hold=0.03):
    dev.m.send([4, n, 0, v, 1])
    dev.run(hold)
    dev.m.send([4, n, 0, 0, 0])
    dev.run(0.03)
    look(f"pad {n + 1}")


def key(k, wait=0.06):
    mc.press(dev, KEYS.get(k, k), wait=wait)
    look(f"key {k}")


def back(d=-1):
    """TAP held, the dial, TAP let go: the last change taken back."""
    dev.m.send([0, KEYS["tap"], 1, 0, 0])
    dev.run(0.7)
    dev.turn(d, wait=0.1)
    dev.m.send([0, KEYS["tap"], 0, 0, 0])
    dev.run(0.1)
    look("back")


def enter(page):
    mc.press(dev, "exit", wait=0.3)
    mc.press(dev, "exit", wait=0.3)
    mc.goto_top(dev, page)
    mc.press(dev, "menu", wait=0.5)
    look(f"open {page}")


def ordered():
    for playing in (False, True):
        if playing:
            enter(3)
            key("play", 0.2)
        for name, page, cells in PAGES:
            enter(page)
            for sub in range(5 if page == 3 else 2):
                for cell in range(cells if sub < 2 else 3):
                    for d in [1] * 12 + [-1] * 26 + [12, 12, -12, -12, 63, -63, 1]:
                        turn(d, 0.03)
                    back()
                    for i in (2, 5, 9):
                        knob(i, 0), knob(i, 255)
                    hands.field(1)
                    look("next field")
                for n in range(16):
                    pad(n), pad(n)
                key("tap")
            for i in range(11):
                for v in (0, 255, 128):
                    knob(i, v)
            enter(page)
            for k in (16, 19, 21, 23, 24, 25, 27, 19, 0x12, 0x14, 0x16, 28, 29, 30, 31):
                key(k)
            print("ordered", name, "playing" if playing else "stopped", "faults", len(faults), flush=True)
        if playing:
            key("stop", 0.2)


def wild(until):
    r, n, begun = random.Random(seed), 0, time.time()
    page = r.choice(PAGES)[1]
    enter(page)
    while time.time() - begun < until:
        n += 1
        k = r.random()
        if k < 0.34:
            (hands.dial if r.random() < .5 else dev.turn)(r.choice((1, 1, -1, -1, 5, -5, 30, -30)), r.choice((0.004, 0.01, 0.04, 0.1)))
        elif k < 0.48:
            key(r.choice(("menu", "menu", "edit>", "edit<")), 0.03)
        elif k < 0.56:
            key("tap", r.choice((0.01, 0.05)))
        elif k < 0.70:
            pad(r.randrange(16), r.randrange(1, 128), 0.01)
        elif k < 0.80:
            for _ in range(r.choice((1, 1, 6))):
                knob(r.randrange(11), r.randrange(256), 0.005)
        elif k < 0.86:
            key(r.choice(("play", "play", "stop")), 0.05)
        elif k < 0.92:
            key(r.choice((16, 19, 21, 23, 24, 25, 27, 0x12, 0x14, 0x16, 28, 29, 30, 31)), 0.03)
        elif k < 0.93:
            back()
        elif k < 0.95:
            dev.m.send([3, 0, 0, 0, 0])
            dev.run(0.02)
            look("touch")
        elif k < 0.965:
            mc.press(dev, "exit", wait=0.2)
            mc.press(dev, "exit", wait=0.2)
            dev.turn(r.choice((1, -1)), wait=0.3)       # another pattern
            look("pattern")
            enter(r.choice(PAGES)[1])
        else:
            enter(r.choice(PAGES)[1]) if r.random() < 0.3 else pad(r.randrange(16))
    print("wild", n, "actions, seed", seed, flush=True)


def info():
    """WASP INFO: measuring anew, each page off and on, the log, two minutes of its own test with the display watched, STOP."""
    enter(6)
    turn(1)
    key("tap")
    for _ in range(4):
        turn(-1), turn(1), key("edit>")
    key("tap"), key("tap")
    turn(1, 0.5)
    for n in range(240):
        dev.run(0.5)
        look(f"its own test, {n / 2:.0f} s")
    key("stop", 2.5)
    dev.run(2)
    look("its own test ended")
    print("info done, faults", len(faults), flush=True)


ordered()
info()
wild(seconds)
print("RESULT", len(faults), "kinds", faults, flush=True)
sys.exit(1 if faults else 0)
