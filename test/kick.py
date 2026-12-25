"""WASP KICK's machine part: runs the assembled ARM code in Unicorn, on memory and effect records of our own, without firmware bytes.
Called by test/firmware.test.mjs with the Python of the upstream checkout: kick.py UPSTREAM"""
import struct
import sys
import unittest

sys.path.insert(0, sys.argv.pop(1))
from unicorn import UC_HOOK_CODE, UcError  # noqa: E402
from unicorn.arm_const import (UC_ARM_REG_LR, UC_ARM_REG_PC, UC_ARM_REG_R0, UC_ARM_REG_R1, UC_ARM_REG_R2,  # noqa: E402
                               UC_ARM_REG_R9, UC_ARM_REG_R10, UC_ARM_REG_SP)
from tools.patch import test_script_hooks as hooks  # noqa: E402
from tools.patch.script_hooks import MORE_START, build  # noqa: E402

SIZE, PATTERN, RECORDS, VARS, ENTRY, STACK, END = 0x20C, 0xC7010000, 0xC7020000, 0xC7040000, 0xC7050000, 0xC7060F00, 0xC7070000
MODS = 0xC019FFFC + 7 * 0x58 + 4
UNITS = {0: 0x0F, 1: 0x06, 2: 0x16, 40: 0}             # preset -> unit on stage 1: Distortion, EQ, ring modulator
DONOR = {50: 0x10, 51: 0x05, 52: 0x0A}                 # presets that have DRIVE, LOUD and a filter on stage 2


class Kick(unittest.TestCase):
    def setUp(self):
        self.m, built = hooks.HookTests().machine()
        self.uc, self.s = self.m.uc, self.m.symbols
        for at, size in ((0xC7000000, 0x100000), (0xC003E000, 0x1000), (0xC019F000, 0x4000), (0xC0346000, 0x1000), (0xC002B000, 0x1000)):
            try:
                self.uc.mem_map(at, size)
            except UcError:
                pass                                  # mapped by the machine already
        for i in range(100):
            rec = bytearray((i + k) & 0xFF for k in range(SIZE))
            rec[298], rec[372] = UNITS.get(i, 0x06 if i not in DONOR else 0x0A), DONOR.get(i, 0)
            self.uc.mem_write(RECORDS + i * SIZE, bytes(rec))
        self.uc.mem_write(PATTERN, b"\0" * 0x4000)
        self.m.write(0xC033E6A4, PATTERN)
        self.uc.mem_write(MODS, bytes(range(0x58)))
        self.m.write(self.m.runtime + self.s["RT_ENTRY"], ENTRY)
        self.m.write(ENTRY + self.s["SCRIPT_ENTRY_VARS"], VARS)
        # the firmware's getter (index -> record), and the way back into its loader
        self.uc.mem_write(0xC003E738, struct.pack("<I", 0xE12FFF1E))
        self.uc.hook_add(UC_HOOK_CODE, lambda uc, a, n, u: uc.reg_write(UC_ARM_REG_R0, RECORDS + uc.reg_read(UC_ARM_REG_R0) * SIZE), begin=0xC003E738, end=0xC003E738)
        self.loads = []
        self.uc.mem_write(0xC003EDEC, struct.pack("<I", 0xE12FFF1E))
        self.uc.hook_add(UC_HOOK_CODE, lambda uc, a, n, u: self.loads.append((uc.reg_read(UC_ARM_REG_R0), uc.reg_read(UC_ARM_REG_R1), uc.reg_read(UC_ARM_REG_R2))), begin=0xC003EDEC, end=0xC003EDEC)
        self.uc.mem_write(0xC002BF70, struct.pack("<II", 0xE3A00E5A, 0xE12FFF1E))   # tempo 1440

    def run_at(self, name, until=END, **regs):
        names = dict(r0=UC_ARM_REG_R0, r1=UC_ARM_REG_R1, r2=UC_ARM_REG_R2, r9=UC_ARM_REG_R9, r10=UC_ARM_REG_R10)
        for k, v in regs.items():
            self.uc.reg_write(names[k], v)
        self.uc.reg_write(UC_ARM_REG_SP, STACK)
        self.uc.reg_write(UC_ARM_REG_LR, END)
        self.uc.emu_start(self.s[name], until, count=200000)
        self.assertEqual(self.uc.reg_read(UC_ARM_REG_PC), until, name)
        self.assertEqual(self.uc.reg_read(UC_ARM_REG_SP), STACK, name)
        return self.uc.reg_read(UC_ARM_REG_R0)

    def call(self, file, index, handle=0):
        return self.run_at("w_glue", r0=handle, r1=file, r2=index)

    def put(self, place, value):
        return self.call(107, place + value * 256)

    def part_type(self, part, mod):
        self.uc.mem_write(PATTERN + 4 + 0x800 + part * 0x330 + 16, bytes([mod]))

    def stage2(self, part, preset):
        at = self.run_at("w3_stage2", until=0xC003ED98, r9=preset, r10=2 * part + 1)
        return at, bytes(self.uc.mem_read(at, SIZE))

    def kick(self, part, unit, *params):
        self.part_type(part, 7)
        for i in range(15):
            self.put(3 + i, params[i] if i < len(params) else 255)
        self.put(2, unit)
        self.put(1, part)
        self.put(0, 1)

    def record(self, preset):
        return RECORDS + preset * SIZE

    def test_off_the_loader_gets_the_firmwares_record(self):
        for part in range(16):
            self.assertEqual(self.stage2(part, 0)[0], self.record(0))

    def test_the_kick_part_gets_its_effect_and_only_that_part(self):
        self.kick(4, 0x10, 87, 23)
        at, rec = self.stage2(4, 0)
        self.assertEqual(at, self.s["k_scratch"])
        own, donor = (bytes(self.uc.mem_read(self.record(i), SIZE)) for i in (0, 50))
        want = bytearray(own)
        want[372:446] = donor[372:446]
        want[376], want[383], want[385] = 1, 87, 23
        self.assertEqual(rec, bytes(want))
        self.assertEqual(self.stage2(3, 0)[0], self.record(0))

    def test_a_pattern_whose_part_is_no_kick_stays_without(self):
        self.kick(4, 0x10, 87, 23)
        self.part_type(4, 1)
        self.assertEqual(self.stage2(4, 0)[0], self.record(0))

    def test_pairs_that_crash_are_refused(self):
        for unit, preset in ((0x10, 2), (0x05, 2), (0x0A, 2), (0x10, 50)):       # behind the ring modulator, a preset of two stages
            self.kick(4, unit)
            self.assertEqual(self.stage2(4, preset)[0], self.record(preset), (unit, preset))
        self.kick(4, 0x0A, 100, 2)
        self.assertEqual(self.stage2(4, 1)[1][372], 0x0A)

    def test_a_unit_only_on_stage_1_comes_from_there(self):
        self.kick(4, 0x0F)
        self.put(3 + 1, 100)
        self.put(3 + 14, 21)
        at, rec = self.stage2(4, 1)
        donor = bytes(self.uc.mem_read(self.record(0), SIZE))
        self.assertEqual((at, rec[372], rec[372 + 4]), (self.s["k_scratch"], 0x0F, 1))
        want = bytearray(donor[298:372])
        want[4], want[11 + 2], want[11 + 28] = 1, 100, 21
        self.assertEqual(rec[372:446], bytes(want))
        self.assertEqual(rec[:372], bytes(self.uc.mem_read(self.record(1), 372)))

    def test_two_delay_lines_are_refused(self):
        lines = (0x11, 0x12, 0x18)
        for n, first in enumerate((3, 5, 8, 9, 0x0F, 0x11, 0x12, 0x13, 0x14, 0x15, 0x18)):
            self.uc.mem_write(self.record(60 + n) + 298, bytes([first]))
        for n, first in enumerate((3, 5, 8, 9, 0x0F, 0x11, 0x12, 0x13, 0x14, 0x15, 0x18)):
            for unit in (3, 8, 9, 0x0F, 0x11, 0x12, 0x13, 0x14, 0x15, 0x18):
                self.kick(4, unit)
                got = self.stage2(4, 60 + n)[1][372]
                self.assertEqual(got, 0 if first in lines and unit in lines else unit, (hex(first), hex(unit)))

    def test_beside_wasp_303_each_has_its_own(self):
        self.kick(4, 0x10, 87, 23)
        self.uc.mem_write(self.s["w3_state"], bytes([1, 0]))
        self.call(106, 0 + 7 * 256)
        self.uc.mem_write(self.s["w3_state"] + 33, b"\xff" * 15)
        self.assertEqual(self.put(254, 0), 1)
        a, r303 = self.stage2(0, 1)
        self.assertEqual((a, r303[372]), (self.record(1), 0))        # no preset here has that unit: nothing is made up
        self.call(106, 0 + 0x10 * 256)
        a, r303 = self.stage2(0, 1)
        self.assertEqual((a, r303[372]), (self.s["w3_scratch"], 0x10))
        self.assertEqual(self.stage2(4, 0)[0], self.s["k_scratch"])
        self.uc.mem_write(self.s["w3_state"], bytes([1, 4]))         # the 303 on the same part goes first
        self.assertEqual(self.stage2(4, 0)[0], self.s["w3_scratch"])

    def test_the_modulation_comes_and_goes(self):
        around = bytes(self.uc.mem_read(MODS - 0x58, 0x58)), bytes(self.uc.mem_read(MODS + 0x58, 0x58))
        for first in (100, 30):                                      # the second time over our own: the firmware's is kept
            self.uc.mem_write(VARS + 40, struct.pack("<88i", *[(first + i) & 0xFF for i in range(88)]))
            self.call(108, 0, 10 | 88 << 16)
            self.assertEqual(bytes(self.uc.mem_read(MODS, 0x58)), bytes((first + i) & 0xFF for i in range(88)))
        self.call(109, 0)
        self.assertEqual(bytes(self.uc.mem_read(MODS, 0x58)), bytes(range(0x58)))
        self.uc.mem_write(MODS, b"\x55" * 0x58)
        self.call(109, 0)                                            # nothing kept: nothing written
        self.call(108, 0, 10 | 87 << 16)                             # too short an array
        self.assertEqual(bytes(self.uc.mem_read(MODS, 0x58)), b"\x55" * 0x58)
        self.assertEqual(around, (bytes(self.uc.mem_read(MODS - 0x58, 0x58)), bytes(self.uc.mem_read(MODS + 0x58, 0x58))))

    def test_places_outside_do_nothing_and_255_loads(self):
        before = bytes(self.uc.mem_read(self.s["k_state"], 20))
        for place in (18, 19, 100, 253):
            self.put(place, 77)
        self.assertEqual(bytes(self.uc.mem_read(self.s["k_state"], 20)), before)
        self.uc.mem_write(0xC034680E + 2 * 4, bytes([3]))
        self.put(255, 4)
        self.assertEqual(self.loads, [(3, 4, 1440)])          # preset, part, tempo * 10

    def test_the_page_is_loaded_from_its_own_place(self):
        kick = [data for at, data in self.built_sections() if at == MORE_START]
        self.assertEqual(kick[0][:4], b"GSCR")

    @staticmethod
    def built_sections():
        return build(hooks.contract_data()["include"]).sections


if __name__ == "__main__":
    unittest.main()
