#!/usr/bin/env python3
"""Many random sessions in the firmware emulator, each from the same freshly started machine and from its own seed, so every fault can be played
again: keys held together, all pages of ours, Korg's pad modes, menus, recording, WRITE, filter keys, knobs, touch pad and pattern changes, stopped
and playing. After each session EXIT has to lead to the main screen, the pattern has to run and stop, and every page of ours has to open.
    python3 tools/fuzz.py SYSTEM.VSB flash.bin card.img RESULT.jsonl FIRST COUNT [STEPS] [--trace] [--shrink: cuts the fault of session FIRST down]"""
import json
import os
import random
import re
import struct
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UP = ROOT / ".upstream"
sys.path.insert(0, str(ROOT / "tools/fast"))
from dev import Dev  # noqa: E402

args = [a for a in sys.argv[1:] if not a.startswith("--")]
TRACE = "--trace" in sys.argv
OUT, FIRST, COUNT, STEPS = Path(args[3]), int(args[4]), int(args[5]), int(args[6]) if len(args) > 6 else 1000
RUNTIME, PATTERN, SELECTED, TRANSPORT, PSEL = 0xC01AE000, 0xC033E6A4, 0xC06B2428, 0xC03405BC, 0xC03487E8
FRAMES = RUNTIME + 152
ERRORS = ("OK", "FUEL", "BAD_OPCODE", "BOUNDS", "DIV_ZERO", "STACK", "BAD_JUMP", "TIME", "CALL_DEPTH", "BAD_CONST", "BAD_STRING", "BAD_VAR",
          "API_UNKNOWN", "API_ARGC", "API_EVENT", "API_ARG", "TRUNCATED")
REC, STOP, PLAY, TAP, EDITL, MENU, SHIFT, PARTL, EDITR, EXIT, WRITE, PARTR = 0, 1, 2, 3, 8, 9, 10, 11, 12, 13, 14, 15
MODES = (16, 17, 19, 21, 23, 24, 25, 26, 27)
CARD = (14, 15)                      # DATA UTILITY and what lies behind it: left at once, the update is no part of this
STEPNO = 0xC031668C                  # the firmware's step counter
area = json.loads((UP / "data/patches/script-runtime.json").read_text())["ram"][0]
APPS_OPEN = int(area["at"], 16) + area["length"] - int(re.search(r"^APPS_STATE_SIZE\s*=\s*(\d+|0x[0-9A-Fa-f]+)", (UP / "tools/emu/menu_cases.py").read_text(), re.M)[1], 0)
dev = Dev(*[Path(p).read_bytes() for p in args[:3]])
if not dev.boot():
    sys.exit("the main screen did not come")
dev.run(6)


def entries():
    at = int(re.search(r"\bhead=(\d+)", (UP / "tools/patch/script_vm.py").read_text())[1])
    e, out = dev.u32(RUNTIME + at), {}
    while e and len(out) < 20:
        raw = bytes(dev.read(dev.u32(e + 4), 64))
        out[next((n for n in ("WASP 303", "WASP KICK", "EUCLID", "WASP INFO", "Wespe") if n.encode() in raw), hex(e))] = e
        e = dev.u32(e)
    return out


OURS = entries()
dev.bars = lambda n: dev.m.uc.mem_write(dev.u32(PATTERN) + 4 + 37, bytes([n]))

class Tape:
    """Notes what a session does to the machine, one group of raw actions for each thing it does."""
    def __init__(self):
        self.groups, self.now, self.deep = [], [], 0
        for name in ("send", "run", "key", "menu", "bars"):
            owner = dev.m if name == "send" else dev
            setattr(owner, name, self.wrap(name, getattr(owner, name)))

    def wrap(self, name, call):
        def wrapped(*a):
            if self.deep == 0:
                self.now.append((name, a))
            self.deep += 1
            try:
                return call(*a)
            finally:
                self.deep -= 1
        return wrapped

    def cut(self, what):
        self.groups.append((what, self.now)); self.now = []


def play(groups):
    """Whether these groups, from the start on, end in a fault: its kinds."""
    r, w = os.pipe()
    if os.fork() == 0:
        kinds = []
        try:
            s = Session(0, 0)
            s.ending = True
            try:
                for what, acts in groups:
                    for name, a in acts:
                        if name == "send" and a[0][0] in (0, 4):      # what is held has to be let go again by out()
                            held, down = (s.held, a[0][2]) if a[0][0] == 0 else (s.pads, a[0][4])
                            (held.add if down else held.discard)(a[0][1])
                        (dev.m.send if name == "send" else getattr(dev, name))(*a)
                    s.look(what)
                s.after()
            except Exception:                                    # noqa: BLE001
                s.note("EXCEPTION", "")
            kinds = sorted({x["kind"] for x in s.found})
        finally:
            os.write(w, json.dumps(kinds).encode()); os._exit(0)
    os.close(w)
    with os.fdopen(r) as f:
        kinds = json.loads(f.read() or "[]")
    os.wait()
    return kinds


def shrink(seed):
    """The session of `seed`, cut down to the actions its fault needs."""
    r, w = os.pipe()
    if os.fork() == 0:
        tape = Tape(); s = Session(seed, STEPS); s.tape = tape
        result = s.run()
        with os.fdopen(w, "w") as f:
            json.dump([[x["kind"] for x in result["found"]], tape.groups, tape.now], f)
        os._exit(0)
    os.close(w)
    with os.fdopen(r) as f:
        kinds, groups, tail = json.load(f)
    os.wait()
    if not kinds:
        sys.exit("this session has no fault")
    want = kinds[0]
    groups = groups[:-4] if len(groups) >= STEPS else groups + [("cut off", tail)]      # the check at the end is done anew each time
    print(seed, want, len(groups), "groups; again:", play(groups), flush=True)
    if want not in play(groups):
        sys.exit("played from the tape the fault does not come: the tape misses something")
    for last in (10, 20, 40, 80, 160, 320):                      # often the end alone does it
        if last < len(groups) and want in play(groups[-last:]):
            groups = groups[-last:]
            print("the last", last, "do", flush=True)
            break
    size = len(groups) // 2
    while size:
        at = 0
        while at < len(groups):
            less = groups[:at] + groups[at + size:]
            if want in play(less):
                groups = less
                print(len(groups), "left", flush=True)
            else:
                at += size
        size //= 2
    for g in groups:
        print(g, flush=True)


PAGES = {3: "WASP 303", 4: "WASP KICK", 5: "EUCLID", 6: "WASP INFO"}


class Session:
    def __init__(self, seed, steps):
        self.r, self.seed, self.steps = random.Random(seed), seed, steps
        self.trail, self.found, self.held, self.pads, self.frame, self.still = [], [], set(), set(), dev.u32(FRAMES), 0
        self.tape = None
        self.done, self.ending, self.where, self.opened = 0, False, {}, 0

    def note(self, kind, what):
        self.found.append({"kind": kind, "what": what, "step": self.done, "trail": self.trail[-30:]})

    def look(self, what):
        self.done += 1
        if self.tape:
            self.tape.cut(what)
        self.trail.append(what)
        if TRACE:
            print(self.done, what, dev.screen(), flush=True)
        for n, e in OURS.items():
            if dev.u32(e + 12) == 3:
                self.note("FAULT", f"{n} {ERRORS[min(dev.u32(e + 16), 16)]} line {dev.u32(e + 24)} event {dev.u32(e + 28)}")
                dev.m.uc.mem_write(dev.a(e + 12), struct.pack("<I", 2))
        if dev.m.asserts:
            self.note("ASSERT", str(dev.m.asserts)[:200])
            raise RuntimeError("assertion")
        now = dev.u32(FRAMES)
        self.still = 0 if now != self.frame else self.still + 1
        self.frame = now
        if self.still == 80:
            self.note("STILL", "no frame of the display for eighty actions")

    def key(self, k, wait=.03):
        dev.m.send([0, k, 1, 0, 0]); dev.run(self.r.choice((.01, .03, .06)))
        dev.m.send([0, k, 0, 0, 0]); dev.run(wait)
        self.look(f"key {k}")
        if dev.screen()["number"] in CARD:
            self.trail.append("left DATA UTILITY")
            self.out()

    def hold(self, k):
        down = k not in self.held
        (self.held.add if down else self.held.discard)(k)
        dev.m.send([0, k, 1 if down else 0, 0, 0]); dev.run(.03)
        self.look(f"{'hold' if down else 'let go'} {k}")

    def free(self):
        for k in sorted(self.held):
            dev.m.send([0, k, 0, 0, 0]); dev.run(.02)
        for p in sorted(self.pads):
            dev.m.send([4, p, 0, 0, 0]); dev.run(.01)
        self.held.clear(), self.pads.clear()
        dev.m.send([3, 0, 0, 0, 0]); dev.run(.03)

    def out(self):
        self.free()
        for _ in range(8):
            if dev.screen()["number"] == 1 and dev.u32(APPS_OPEN) == 0 and not dev.screen()["window"]:
                break
            dev.m.send([0, EXIT, 1, 0, 0]); dev.run(.05); dev.m.send([0, EXIT, 0, 0, 0]); dev.run(.25)
        if dev.screen()["number"] != 1 and dev.u32(dev.u32(TRANSPORT) + 0x308) == 2 and (dev.u32(dev.u32(PSEL) + 0x340) >> 8) & 255:
            # Korg's own rule (0xC0083D60): in PAUSE with a chosen pattern still waiting no screen changes until PLAY or STOP
            self.trail.append("paused with a pattern waiting: STOP"); dev.key(STOP, .3); dev.key(EXIT, .3)
        if dev.u32(dev.u32(TRANSPORT) + 0x308) in (10, 11, 12):                    # Korg's own sampling ("Now Sampling!"): EXIT does nothing there, STOP ends it (the same with Korg's file)
            self.trail.append("sampling: STOP"); dev.key(STOP, 2)
            for _ in range(4): dev.key(EXIT, .3)
        return dev.screen()["number"] == 1 and dev.u32(APPS_OPEN) == 0

    def page(self, row):
        self.out()
        dev.menu(row)
        if row in PAGES and dev.u32(APPS_OPEN) == 0 and dev.u32(OURS[PAGES[row]] + 12) == 1 and not self.ending:
            dev.m.send([0, TAP, 1, 0, 0]); dev.run(.05)               # switched off before: all of them on again, or the rest of the session sees no page
            for _ in range(2):
                dev.key(STOP, .1)
                if dev.u32(OURS[PAGES[row]] + 12) != 1:
                    break
            dev.m.send([0, TAP, 0, 0, 0]); dev.run(.1)
            dev.menu(row)
        self.where[row] = self.where.get(row, 0) + 1
        self.look(f"open row {row}")

    def dial(self):
        d = self.r.choice((1, 1, 1, -1, -1, -1, 5, -5, 30, -30, 63, -63))
        if SHIFT in self.held:                                       # the firmware takes it times ten there and wraps the pattern's number once: over 25 steps in one message, which no hand turns, would lead out of the bank
            d = max(-20, min(20, d))
        dev.m.send([1, 0, 0, d & 255, 0]); dev.run(self.r.choice((.003, .01, .03, .1)))
        self.look(f"dial {d}")

    def act(self):
        r, k = self.r, self.r.random()
        if k < .28: self.dial()
        elif k < .40: self.key(r.choice((MENU, MENU, EDITR, EDITL)) if dev.u32(APPS_OPEN) else r.choice((EDITR, EDITR, EDITL)))
        elif k < .46: self.key(TAP)
        elif k < .58:
            p, v = r.randrange(16), r.randrange(1, 128)
            if p in self.pads or r.random() < .8:
                dev.m.send([4, p, 0, v, 1]); dev.run(r.choice((.005, .02, .08))); dev.m.send([4, p, 0, 0, 0]); dev.run(.01); self.pads.discard(p)
            else:
                dev.m.send([4, p, 0, v, 1]); dev.run(.01); self.pads.add(p)
            self.look(f"pad {p} {v}")
        elif k < .68:
            for _ in range(r.choice((1, 1, 2, 8))):
                i, v = r.randrange(11), r.choice((0, 128, 255, r.randrange(256)))
                dev.m.send([2, i, 0, v, 0]); dev.run(.004)
            self.look(f"knob {i} {v}")
        elif k < .71:
            i, d = r.randrange(1, 5), r.choice((1, -1, 8, -8))
            dev.m.send([1, i, 0, d & 255, 0]); dev.run(.02)
            self.look(f"encoder {i} {d}")
        elif k < .76: self.key(r.choice((PLAY, PLAY, STOP)))
        elif k < .80: self.key(r.choice(MODES))
        elif k < .83: self.key(r.choice((28, 29, 30, 31, PARTL, PARTR)))
        elif k < .86: self.key(r.choice((18, 20, 22)))
        elif k < .88: self.key(r.choice((4, 5, 6, 7, 32, 33)))
        elif k < .905: self.hold(r.choice((SHIFT, TAP, EXIT, EDITL, EDITR, 23, 17, WRITE)))
        elif k < .92:
            for _ in range(4):
                dev.m.send([3, 1, r.randrange(256), r.randrange(256), 0]); dev.run(.01)
            if r.random() < .6: dev.m.send([3, 0, 0, 0, 0])
            dev.run(.01); self.look("touch")
        elif k < .925: self.key(REC)
        elif k < .93: self.key(WRITE), self.key(WRITE, .5)
        elif k < .937: self.key(MENU)
        elif k < .945: self.key(EXIT)
        elif k < .955:
            self.out(); dev.m.send([1, 0, 0, r.choice((1, 255)), 0]); dev.run(.2); self.look("another pattern")
        elif k < .957: self.page(r.choice((0, 2)))
        else: self.page(r.choice((3, 3, 3, 4, 4, 5, 5, 6)))

    def run(self):
        begun, real = dev.m.time_ns, time.time()
        try:
            r = self.r
            dev.bars(r.randrange(4))                                                # 1 to 4 bars
            if r.random() < .5: self.key(PLAY)
            self.page(r.choice((3, 4, 5, 6)))
            while self.done < self.steps:
                self.act()
                self.opened += dev.u32(APPS_OPEN) != 0
            self.ending = True
            self.after()
        except Exception as e:                                                      # noqa: BLE001: whatever breaks the machine is the result
            if not self.found or self.found[-1]["kind"] != "ASSERT":
                self.note("EXCEPTION", repr(e)[:300])
        return {"seed": self.seed, "steps": self.done, "found": self.found, "with_page": self.opened, "sim_s": round((dev.m.time_ns - begun) / 1e9, 1), "real_s": round(time.time() - real, 1)}

    def after(self):
        if not self.out():
            self.note("NO MAIN SCREEN", str(dev.screen()))
            return
        for key, want in ((STOP, False), (PLAY, True), (STOP, False)):
            dev.m.send([0, key, 1, 0, 0]); dev.run(.05); dev.m.send([0, key, 0, 0, 0]); dev.run(.4)
            if key == STOP:                                         # the end of WASP INFO's TEST loads the pattern again, about 2.6 s: PLAY only counts behind it, but the load has to end
                still, left = 0, 60
                while still < 15 and left:
                    dev.run(.1); left -= 1
                    still = 0 if dev.u32(dev.u32(PSEL) + 0x340) & 255 or dev.u32(dev.u32(TRANSPORT) + 0x308) else still + 1
                if not left:
                    self.note("TRANSPORT", "key 1: six seconds later it still plays or loads")
                continue
            seen = set()                                            # looked at more than twice: a pattern may be on the same step again
            for _ in range(11):
                seen.add(dev.u32(STEPNO)); dev.run(.11)
            moved = len(seen) > 1 and dev.u32(dev.u32(TRANSPORT) + 0x308) == 1
            if moved != want:
                self.note("TRANSPORT", f"key {key}: the step counter {'moves' if moved else 'stands'}")
        for row in (3, 4, 5, 6):
            self.page(row)
            if dev.u32(APPS_OPEN) == 0 and dev.u32(OURS[PAGES[row]] + 12) != 1:
                self.note("NOT OPEN", f"menu row {row}")           # state 1: switched off on the page PAGES or with TAP and STOP
        self.out()


if "--shrink" in sys.argv:
    shrink(FIRST)
    sys.exit(0)
for seed in range(FIRST, FIRST + COUNT):
    child = os.fork()                                        # each session has the machine as it stands here
    if child == 0:
        code = 1
        try:
            result = Session(seed, STEPS).run()
            with OUT.open("a") as f:
                f.write(json.dumps(result) + "\n")
            print(seed, result["steps"], "found", [x["kind"] + " " + x["what"] for x in result["found"]], result["sim_s"], "s simulated in", result["real_s"], flush=True)
            code = 0
        finally:
            os._exit(code)
    status = os.waitpid(child, 0)[1]
    if status:
        with OUT.open("a") as f:
            f.write(json.dumps({"seed": seed, "found": [{"kind": "EMULATOR", "what": f"status {status}"}]}) + "\n")
        print(seed, "the emulator itself broke off, status", status, flush=True)
