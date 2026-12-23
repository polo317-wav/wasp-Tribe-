#!/usr/bin/env python3
"""The first start on a card from BLECHTRIBE or Hacktribe: the question, the copy to KORG/wasptribe, and what works afterwards.
    .upstream/tools/emu/.venv/bin/python tools/folder_check.py dist/SYSTEM.VSB samples.all e2sPlugin.all"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT / ".upstream/tools/emu"), str(ROOT / ".upstream/tools/patch")]
import fat32  # noqa: E402
import menu_cases as mc  # noqa: E402
import migrate_cases as mg  # noqa: E402

payload = Path(sys.argv[1]).read_bytes()[0x100:]
samples, plugin = (Path(p).read_bytes() for p in sys.argv[2:4])
mc.for_build(payload)
failed = []


def check(name, ok, seen=""):
    print("ok  " if ok else "FAIL", name, seen, flush=True)
    if not ok:
        failed.append(name)


def tree(dev, folder, names):
    volume, out = fat32.Volume(bytes(dev.card.medium.data)), {}
    for name in names:
        try:
            out[name] = volume.read(f"KORG/{folder}/{name}")
        except fat32.FatError:
            pass
    volume.close()
    return out


def again(dev):
    """Off and on with the same card."""
    new = mg.Dev(payload, None, 0)
    new.card = mg.SDCard(mg.MemoryMedium(bytearray(dev.card.medium.data)))
    new.m.insert_card(new.card)
    new.run(8)
    return new


blue = mc.settings_file_v2(4, 3, mc.look_word(1, (15, 7, 0), (0, 0, 15)))      # a display colour of the user: blue
own = {"Sample/e2sSample.all": samples, "Plugin/e2sPlugin.all": plugin, "settings.a.bin": blue,
       "electribe_sampler_allpattern.e2sallpat": b"P" * 9000, "Import/Kick.wav": mg.KICK}
card = {f"KORG/blechtribe/{k}": v for k, v in own.items()}
for label, more in (("BLECHTRIBE", {}), ("BLECHTRIBE and hacktribe", {"KORG/hacktribe/Sample/e2sSample.all": mg.OTHER})):
    dev = mg.boot(payload, {**card, **more})
    asked = mg.state(dev)[:3]
    dev.press(mg.MENU, 0.5)
    mg.wait(dev)
    dev.run(6)
    check(f"{label}: asks, MENU copies all of it, the old folder stays", asked == (1, 0, 1) and tree(dev, "wasptribe", own) == own and tree(dev, "blechtribe", own) == own,
          (asked, {k: len(v) for k, v in tree(dev, "wasptribe", own).items()}))
    mc.goto_plugin(dev)
    check("  the plugin runs at once", mc.texts_of(dev)[0].upper() == "CARD TOOL", mc.texts_of(dev))
    dev = again(dev)
    check("  the next start asks nothing, main screen", mg.state(dev)[0] != 1 and dev.screen()["number"] == 1 and not dev.m.asserts, dev.screen()["number"])
    check("  the settings came along: the user's colour", mc.pins(dev) != 0x18, hex(mc.pins(dev)))
dev = mg.boot(payload, card)
dev.press(mg.EXIT, 0.5)
mg.wait(dev)
check("EXIT copies nothing and starts", tree(dev, "wasptribe", own) == {} and dev.screen()["number"] == 1 and not dev.m.asserts)
dev = mg.boot(payload, mg.old("hacktribe"))
asked = mg.state(dev)[:3]
dev.press(mg.MENU, 0.5)
mg.wait(dev)
check("Hacktribe alone: copied as well", asked == (1, 0, 1) and tree(dev, "wasptribe", ["Sample/e2sSample.all"]) == {"Sample/e2sSample.all": mg.SAMPLE}, asked)
dev = mg.boot(payload, {f"KORG/blechtribe/{k}": v for k, v in own.items() if "Sample" not in k})
dev.run(3)
check("BLECHTRIBE without samples: asks for the patterns", mg.state(dev)[:3] == (1, 0, 1), mg.state(dev)[:3])
dev = mg.boot(payload, {})
dev.run(3)
check("an empty card: no question", mg.state(dev)[0] != 1 and not dev.m.asserts)
sys.exit(1 if failed else 0)
