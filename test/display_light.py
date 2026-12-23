"""The display lights yellow: runs the assembled ARM code in Unicorn, on memory of our own, without firmware bytes.
Called by test/firmware.test.mjs with the Python of the upstream checkout: display_light.py UPSTREAM"""
import struct
import sys
import unittest

sys.path.insert(0, sys.argv.pop(1))
from unicorn import UC_HOOK_CODE, UcError  # noqa: E402
from unicorn.arm_const import UC_ARM_REG_R1  # noqa: E402
from tools.patch import test_script_hooks as hooks  # noqa: E402
from tools.patch.script_hooks import MENU_STATE  # noqa: E402

PINS = {"red": (0xC0016C98, 0x08), "green": (0xC0016CE0, 0x10), "blue": (0xC0016D28, 0x20)}
M_ON_NAMES = ("M_ON", "M_BL_R", "M_BL_ON", "MX_INTENS", "BL_DIM_FLAG", "GLOBALS_PTR", "PANEL", "KILL_MASK", "BOOT_SLOT")


class Light(unittest.TestCase):
    def setUp(self):
        self.m, _ = hooks.HookTests().machine()
        s = self.m.symbols
        self.s = s
        for name in M_ON_NAMES:
            self.assertIn(name, s, name)
        self.page(0xC0016000)
        self.now = {}
        for name, (at, _) in PINS.items():
            target = s[f"bl_set_{name}"]
            self.m.write(at, 0xEA000000 | ((target - at - 8) >> 2) & 0xFFFFFF)
            self.m.write(at + 4, 0xE8BD8800)                          # the firmware's function ends here: pop {fp, pc}
            self.m.uc.hook_add(UC_HOOK_CODE, lambda uc, a, n, u: self.now.__setitem__(u, uc.reg_read(UC_ARM_REG_R1)), name, at + 4, at + 4)
        for at in (s["BL_DIM_FLAG"], s["GLOBALS_PTR"], s["PANEL"]):
            self.page(at & ~0xFFF)
        self.page(0xC7000000)
        self.m.uc.mem_write(s["BL_DIM_FLAG"], b"\0")
        self.m.uc.mem_write(MENU_STATE - 0x40, b"\0" * 0x240)
        self.page(s["objects_test_mode"] & ~0xFFF)
        self.m.uc.mem_write(s["objects_test_mode"], b"\0")
        self.m.write(s["PANEL"], 0xC7000000)
        self.m.uc.mem_write(0xC7000000, b"\0" * 0x800)
        self.m.write(s["GLOBALS_PTR"], 0xC7000400)

    def page(self, at):
        try:
            self.m.uc.mem_read(at, 4)
        except UcError:
            self.m.uc.mem_map(at, 0x1000)

    def look(self, colour):
        self.m.write(MENU_STATE + self.s["M_ON"], 1)
        self.m.uc.mem_write((MENU_STATE + self.s["MX_INTENS"]) & 0xFFFFFFFF, b"\x0f")
        for i, level in enumerate(colour):
            self.m.write(MENU_STATE + self.s["M_BL_R"] + 4 * i, level)
        self.m.call("menu_look_apply")
        return self.now, self.m.read(MENU_STATE + self.s["M_BL_ON"])

    def test_without_a_colour_of_the_user_the_light_is_yellow(self):
        self.assertEqual(self.look((0, 0, 0)), ({"red": 1, "green": 1, "blue": 0}, 0x18))

    def test_a_colour_of_the_user_still_counts(self):
        self.assertEqual(self.look((0, 0, 15)), ({"red": 0, "green": 0, "blue": 1}, 0x20))
        self.assertEqual(self.look((15, 14, 14))[0], {"red": 1, "green": 1, "blue": 1})

    def start(self, kept, held=0):
        self.m.write(MENU_STATE + self.s["M_ON"], 0)
        self.m.uc.mem_write(0xC7000400 + self.s["BOOT_SLOT"], bytes([kept]))
        self.m.write(0xC7000018, held)
        for name, (at, _) in PINS.items():
            self.m.symbols["pin"] = at
            self.m.call("pin", 0, 1)
        return self.now

    def test_yellow_from_the_start_on_before_the_menu_runs(self):
        self.assertEqual(self.start(0), {"red": 1, "green": 1, "blue": 0})

    def test_a_kept_colour_and_exit_held_at_power_on(self):
        self.assertEqual(self.start(0x80 | 0x20), {"red": 0, "green": 0, "blue": 1})
        self.assertEqual(self.start(0, self.s["KILL_MASK"]), {"red": 1, "green": 1, "blue": 1}, "EXIT: the firmware's white")


if __name__ == "__main__":
    unittest.main()
