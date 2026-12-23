# Die Electribe im Browser

Ein eigenes Programm unter GPL-2.0-only (LICENSE). Es führt die Firmware der roten Electribe 2 Sampler in einem Worker aus.

- `cpu.c`: ARM926EJ-S als Interpreter
- `machine.c`: das Gerät drumherum (Interrupts, Display, Panel, Flash, Karte, Host-Port zum DSP), nach `machine.py`, `sdcard.py` und `dsp_model.py`
- `card.mjs`: eine FAT32-Karte, nach `fat32.py`
- `worker.mjs`: Start, Takt und Nachrichten zur Seite, die Werksbank nach `factorybank.py`

Die Vorlagen stehen in `tools/emu` von [BLECHTRIBE](https://github.com/KuhlerBuhler/kuhlers-gelumpe), Copyright Kuhler Buhler, GPL-2.0-only.
`build.sh` baut `machine.wasm` (clang mit wasm32 und wasm-ld). Firmware liegt keine bei.
