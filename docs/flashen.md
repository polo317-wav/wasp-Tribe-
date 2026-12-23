# Wasptribe aufspielen und zurück

**Eigene Gefahr.** Version 0.0.1 ist noch auf keinem Gerät gelaufen. Eine Firmware, die nicht startet, kann das Gerät
unbrauchbar machen, bis man es über JTAG rettet.

## Vorher

1. Ganze SD-Karte auf den Rechner kopieren, vor allem `e2sSample.all` und die Patterns (DATA UTILITY, EXPORT ALL PATTERN).
2. Korgs originale `SYSTEM.VSB` (Sampler, 2.02) bereitlegen. Sie ist der Rückweg.
3. Netzteil anstecken. Ohne Netzteil schreibt die Electribe nichts.

## Aufspielen

Die Datei muss genau `SYSTEM.VSB` heißen. Der Ordner richtet sich danach, was **jetzt** auf dem Gerät läuft:

| Jetzt auf dem Gerät | Ordner für die neue Datei |
|---|---|
| Korgs Original | `KORG/electribe sampler/System/` |
| Hacktribe | `KORG/hacktribe/System/` |
| BLECHTRIBE oder Wasptribe | `KORG/blechtribe/System/` |

1. `dist/SYSTEM.VSB` in diesen Ordner legen, den Inhalt von `dist/card` auf die Karte kopieren. Liegt dort schon eine
   `e2sPlugin.all`, ersetzt sie deine Plugins: dann das Plugin lieber in der App von BLECHTRIBE dazupacken.
2. Einschalten, DATA UTILITY, dort mit EDIT zur Seite SOFTWARE UPDATE, MENU drücken und bestätigen.
3. Nicht ausschalten, bis sie von selbst fertig ist.

Danach liest Wasptribe `KORG/blechtribe/`. Der Ordnername bleibt, damit Plugins und die App von BLECHTRIBE weiter passen.

## Wenn etwas nicht stimmt

**EXIT beim Einschalten halten:** die Umbauten bleiben aus, das Gerät startet fast wie das Original. Dann Korgs `SYSTEM.VSB`
nach `KORG/blechtribe/System/` legen und SOFTWARE UPDATE ausführen. Ausführlich:
[Zurück zu Korgs Original](https://github.com/KuhlerBuhler/kuhlers-gelumpe/blob/main/docs/original-zurueck.md).
