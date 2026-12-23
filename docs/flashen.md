# Wasptribe aufspielen und zurück

**Eigene Gefahr.** Version 0.0.2 startet im Firmware-Emulator, ist aber noch auf keinem Gerät gelaufen. Eine Firmware, die nicht startet, kann das Gerät
unbrauchbar machen, bis man es über JTAG rettet.

## Vorher

1. Am Gerät DATA UTILITY, EXPORT ALL PATTERN und EXPORT ALL SAMPLE, dann die ganze SD-Karte auf den Rechner kopieren.
2. Korgs originale `SYSTEM.VSB` (Sampler, 2.02) bereitlegen. Sie ist der Rückweg.
3. Netzteil anstecken. Ohne Netzteil schreibt die Electribe nichts.

## Aufspielen

Die Datei muss genau `SYSTEM.VSB` heißen. Der Ordner richtet sich danach, was **jetzt** auf dem Gerät läuft:

| Jetzt auf dem Gerät | Ordner für die neue Datei |
|---|---|
| Korgs Original | `KORG/electribe sampler/System/` |
| Hacktribe | `KORG/hacktribe/System/` |
| BLECHTRIBE oder Wasptribe | `KORG/blechtribe/System/` |

1. Nur `dist/SYSTEM.VSB` in diesen Ordner legen. WASP 303 steckt in der Firmware, sonst kommt nichts auf die Karte.
2. Einschalten, DATA UTILITY, dort mit EDIT zur Seite SOFTWARE UPDATE, MENU drücken und bestätigen.
3. Nicht ausschalten, bis sie von selbst fertig ist.

**Von Hacktribe + BLECHTRIBE:** Einstellungen, Plugins, Patterns und Samples liegen schon in `KORG/blechtribe/` und gelten weiter.
Neu sind der Reiter WASP 303 (steht zuerst auf OFF), die 17 Filter hinter den IFX, das gelbe Licht und die Wespe. Hast du in
BLECHTRIBE eine Displayfarbe gespeichert, bleibt sie.

Danach liest Wasptribe `KORG/blechtribe/`. Kommst du von Korgs Firmware, liegen die Oszillatoren wie bei Hacktribe auf den
Plätzen der Werks-Samples: alte Patterns klingen dann anders. Deine Samples kommen mit dem Sample-Packer auf 501 bis 999. Der Ordnername bleibt, damit Plugins und die App von BLECHTRIBE weiter passen.

## Wenn etwas nicht stimmt

**EXIT beim Einschalten halten:** die Umbauten bleiben aus, das Gerät startet fast wie das Original. Dann Korgs `SYSTEM.VSB`
nach `KORG/blechtribe/System/` legen und SOFTWARE UPDATE ausführen. Ausführlich:
[Zurück zu Korgs Original](https://github.com/KuhlerBuhler/kuhlers-gelumpe/blob/main/docs/original-zurueck.md).
