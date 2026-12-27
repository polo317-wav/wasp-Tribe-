"""Our pages as a hand works them: the main dial chooses a field, MENU takes it and lets it go, EDIT < and > turn the page. A check says which
field it wants (`field`) and what it turns there (`turn`); this remembers whether a field is taken and presses MENU where it is needed."""
import json
import re

MENU, TAP, EXIT, EDITL, EDITR = 9, 3, 13, 8, 12


def open_at(up):
    """Where the runtime keeps which page is open. up: the checkout of BLECHTRIBE"""
    area = json.loads((up / "data/patches/script-runtime.json").read_text())["ram"][0]
    size = re.search(r"^APPS_STATE_SIZE\s*=\s*(\d+|0x[0-9A-Fa-f]+)", (up / "tools/emu/menu_cases.py").read_text(), re.M)[1]
    return int(area["at"], 16) + area["length"] - int(size, 0)


class Hands:
    def __init__(self, dev, opened):
        """opened(): 0, or which of our pages is open"""
        self.dev, self.opened, self.page, self.taken, self.held, self.turned = dev, opened, 0, False, False, False
        self.dial, send = dev.turn, dev.m.send

        def sent(msg):
            if msg[0] == 1 and self.held:                                # TAP held and the dial takes back, the page stays
                self.turned = True
            if msg[0] == 0:
                if msg[1] == TAP:
                    self.held = bool(msg[2])
                if msg[2] and msg[1] in (EDITL, EDITR, EXIT) or msg[1] == TAP and not msg[2] and not self.turned:      # another page, or none: nothing is taken there
                    self.taken = False
                if msg[1] == TAP and not msg[2]:
                    self.turned = False
            return send(msg)
        dev.m.send, dev.turn = sent, self.turn

    def menu(self):
        self.dev.m.send([0, MENU, 1, 0, 0]); self.dev.run(.05); self.dev.m.send([0, MENU, 0, 0, 0]); self.dev.run(.08)
        self.taken = not self.taken

    def look(self):
        now = self.opened()
        if now != self.page:
            self.page, self.taken = now, False
        return now

    def turn(self, d, wait=.3):
        if self.look() and not self.held and not self.taken:
            self.menu()
        self.dial(d, wait=wait)

    def field(self, n, wait=.08):
        """n fields on, or back"""
        if self.look() and self.taken:
            self.menu()
        for _ in range(abs(n)):
            self.dial(1 if n > 0 else -1, wait=wait)
