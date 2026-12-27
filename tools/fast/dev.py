"""The Electribe with its real firmware, run by the C machine of the web page (emulator/arm: CPU, interrupts, display, panel, flash, card) as a
library of this computer: many times faster than BLECHTRIBE's machine.py, which stays the reference. Offers what the checks use of that one:
dev.run, dev.read, dev.u32, dev.press, dev.turn, dev.screen, dev.m.send, dev.m.uc.mem_write, dev.m.asserts, dev.m.leds. A session runs in a
forked process, so each starts from the very same machine."""
import ctypes
import mmap
import os
import struct
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
RAM = 0xC0000000
SCREENS, STATE = 0xC03404C0, 0xC01D6E00
PLACES = (0xC00298BC, 0xC001E4AC, 0xC0011AB8, 0xC0024CB4)      # assertion, flash read, DSP upload, full UART queue: the same in every 2.02 build (worker.mjs)


def library():
    source = [HERE / "host.c", *(HERE.parents[1] / "emulator/arm").glob("*.[ch]")]
    source_c = [p for p in source if p.suffix == ".c"]
    out = Path(os.environ.get("TMPDIR", "/tmp")) / "wasptribe-fast.so"
    if not out.exists() or out.stat().st_mtime < max(p.stat().st_mtime for p in source):
        subprocess.run(["gcc", "-O3", "-march=native", "-fno-strict-aliasing", "-w", "-shared", "-fPIC", "-o", str(out) + ".new", *map(str, source_c)], check=True)
        os.replace(str(out) + ".new", out)
    lib = ctypes.CDLL(str(out))
    for name in ("at_ram", "at_flash", "at_lcd", "at_leds", "at_failed", "at_events"):
        getattr(lib, name).restype = ctypes.c_void_p
    lib.ms_now.restype = lib.work.restype = ctypes.c_double
    lib.run.argtypes = [ctypes.c_double]
    lib.set_card.argtypes = [ctypes.c_void_p]
    return lib


class Memory:
    def __init__(self, lib):
        self.lib, self.ram = lib, lib.at_ram()

    def mem_read(self, at, n):
        assert RAM <= at and at + n <= RAM + 0x4000000, hex(at)
        return ctypes.string_at(self.ram + at - RAM, n)

    def mem_write(self, at, data):
        assert RAM <= at and at + len(data) <= RAM + 0x4000000, hex(at)
        ctypes.memmove(self.ram + at - RAM, bytes(data), len(data))


class Machine:
    def __init__(self, lib):
        self.lib, self.uc = lib, Memory(lib)

    def send(self, msg):
        self.lib.panel(*[int(x) & 255 for x in msg])

    @property
    def time_ns(self):
        return round(self.lib.ms_now() * 1e6)

    @property
    def asserts(self):
        return [f"{ctypes.string_at(self.lib.at_failed()).decode('latin-1')} line {self.lib.failed_line()}"] if self.lib.state() & 2 else []

    @property
    def powered(self):
        return self.lib.state() & 1

    @property
    def leds(self):
        return dict(enumerate(ctypes.string_at(self.lib.at_leds(), 256)))


class Dev:
    def __init__(self, vsb, flash, card, held=0):
        """vsb: the file SYSTEM.VSB; flash: 16 MB; card: the image of an SD card, or b""."""
        self.lib = library()
        self.card = mmap.mmap(-1, max(len(card), 512), flags=mmap.MAP_PRIVATE | mmap.MAP_ANONYMOUS)
        self.card[:len(card)] = card
        self.lib.set_card(ctypes.addressof(ctypes.c_char.from_buffer(self.card)))
        self.m = Machine(self.lib)
        ctypes.memmove(self.lib.at_ram(), vsb[0x100:], len(vsb) - 0x100)
        ctypes.memmove(self.lib.at_flash(), flash, len(flash))
        self.lib.hold(held & 0xFFFFFFFF, held >> 32)
        self.lib.start(len(vsb) - 0x100, *[ctypes.c_uint32(p) for p in PLACES], len(card) // 512)

    def a(self, at):
        return at

    def run(self, seconds):
        self.lib.run(seconds * 1000)

    def read(self, at, n):
        return self.m.uc.mem_read(at, n)

    def u32(self, at):
        return struct.unpack("<I", self.read(at, 4))[0]

    def flash(self):
        return ctypes.string_at(self.lib.at_flash(), 0x1000000)

    def key(self, k, wait=.25, hold=.05):
        self.m.send([0, k, 1, 0, 0]); self.run(hold); self.m.send([0, k, 0, 0, 0]); self.run(wait)

    press = key

    def turn(self, d, wait=.3):
        self.m.send([1, 0, 0, d & 255, 0]); self.run(wait)

    def fb(self):
        raw = ctypes.string_at(self.lib.at_lcd(), 1024)
        return bytes(b ^ 255 for b in raw) if self.lib.state() & 8 else raw

    def screen(self):
        mgr = self.u32(SCREENS)
        return {"number": self.u32(mgr + 0x2C), "window": self.u32(mgr + 0x24)} if RAM < mgr < RAM + 0x3FF0000 else {"number": None, "window": 0}

    def boot(self, limit=40):
        """Until the main screen stands and two seconds more: the page WASP KICK comes back three seconds after the start."""
        for _ in range(limit * 10):
            self.run(.1)
            if self.screen()["number"] == 1:
                self.run(6)
                return True
        return False

    def menu(self, row):
        """Opens a row of the menu WASP as the keys would (worker.mjs, goTo)."""
        for i in range(8):
            if i > 1 and self.screen()["number"] == 1:
                break
            self.key(13, .07)
        if self.screen()["number"] != 1:
            return False
        w = lambda at, v: self.m.uc.mem_write(at, struct.pack("<I", v))
        w(self.u32(SCREENS) + 0x60, 45), w(STATE + 0xE0, 1), w(STATE + 0xE4, 0), w(STATE + 4, 0)
        self.key(9, .07)
        for _ in range(20):
            if self.u32(STATE + 4) == row:
                break
            self.m.send([1, 0, 0, 1 if self.u32(STATE + 4) < row else 255, 0]); self.run(.07)
        self.key(9, .3)
        return True
