# Wasptribe aufspielen und zurück

**Eigene Gefahr.** Wasptribe ist eine Alpha und läuft bisher auf einer einzigen echten Electribe. Version 0.4.0 ist eine Testversion. Für den Sampler gilt sie als stabil: Der gleiche Stand hat dort zwei Dauertests ohne Absturz überstanden. Der Start mit EXIT und der Rückweg zu Korgs Original sind mit einer früheren Version am Gerät bestätigt. Eine Firmware, die nicht startet, kann das Gerät
unbrauchbar machen, bis man es über JTAG rettet.

## Vorher

1. Am Gerät DATA UTILITY, EXPORT ALL PATTERN und EXPORT ALL SAMPLE, dann die ganze SD-Karte auf den Rechner kopieren.
2. Korgs originale `SYSTEM.VSB` (Sampler, 2.02) bereitlegen. Sie ist der Rückweg.
3. Netzteil anstecken. Ohne Netzteil schreibt die Electribe nichts.

## Aufspielen

Am Computer mit Chrome oder Edge erledigt das der Baukasten der Webseite unter „Alles auf die SD-Karte“: Er legt die Datei in den richtigen Ordner, legt
`KORG/wasptribe` an und kopiert deine Samples und Patterns hinein. Danach weiter bei Schritt 2. Von Hand geht es so:

Die Datei muss genau `SYSTEM.VSB` heißen. Der Ordner richtet sich danach, was **jetzt** auf dem Gerät läuft:

| Jetzt auf dem Gerät | Ordner für die neue Datei |
|---|---|
| Korgs Original | `KORG/electribe sampler/System/` |
| Hacktribe | `KORG/hacktribe/System/` |
| BLECHTRIBE | `KORG/blechtribe/System/` |
| Wasptribe | `KORG/wasptribe/System/` |

1. Die `SYSTEM.VSB` aus dem Baukasten der Webseite (oder `dist/SYSTEM.VSB`, wenn du am Rechner gebaut hast) in diesen Ordner legen. WASP 303 steckt in der Firmware, sonst kommt nichts auf die Karte.
2. Einschalten, DATA UTILITY, dort mit EDIT zur Seite SOFTWARE UPDATE, MENU drücken und bestätigen.
3. Nicht ausschalten, bis sie von selbst fertig ist.

**Von Hacktribe + BLECHTRIBE:** beim ersten Start steht `NEW: WASPTRIBE` auf dem Display. MENU kopiert Samples, Patterns, Plugins und
Einstellungen nach `KORG/wasptribe/`, dafür muss auf der Karte genug Platz sein. Der alte Ordner bleibt, wie er ist. EXIT startet ohne sie.
Neu sind der Reiter WASP 303 (steht zuerst auf OFF), der Reiter EUCLID, das neue Menü, GABBER, TRIBE und FRENCH auf den Filtertasten, das gelbe Licht und die Wespe. Hast du in
BLECHTRIBE eine Displayfarbe gespeichert, bleibt sie.

Danach liest Wasptribe `KORG/wasptribe/`. Kommst du von Korgs Firmware, liegen die Oszillatoren wie bei Hacktribe auf den
Plätzen der Werks-Samples: alte Patterns klingen dann anders. Deine Samples kommen mit dem Sample-Packer auf 501 bis 999.

Was die Webseite oder App von BLECHTRIBE für die Karte speichert, legst du ab jetzt in `KORG/wasptribe/`. Nur Doom liest weiter
aus `KORG/blechtribe/Doom/`.

## Groovebox (blau oder grau) mit Hacktribe

**Testversion (ungetestet):** nur im Firmware-Emulator geprüft, noch auf keiner echten Groovebox. Die Groovebox wird damit zum Sampler, ihre Werksklänge sind weg, bis du sie als Samples dazulegst.

Der Baukasten der Webseite macht das: Stell „Deine Electribe 2“ auf Groovebox, wähl Korgs Datei der Groovebox (dein Rückweg) und Korgs Datei für den Sampler. Bei „Alles auf die
SD-Karte“ sagst du, was jetzt läuft. Die Datei bekommt dann die passende Kennung und den passenden Ordner:

| Jetzt auf der Groovebox | Ordner | Kennung |
|---|---|---|
| Korgs Original | `KORG/electribe/System/` | Groovebox |
| BLECHTRIBE mit Werksklängen | `KORG/blechtribe/System/` | Groovebox |
| Hacktribe | `KORG/hacktribe/System/` | Sampler |
| BLECHTRIBE mit Hacktribe | `KORG/blechtribe/System/` | Sampler |
| Wasptribe | `KORG/wasptribe/System/` | Sampler |

Eine falsche Kennung lehnt das Gerät mit „Invalid File“ ab und schreibt nichts. **Zurück zu Korg:** `KORG/wasptribe/Rueckweg/SYSTEM.VSB` nach `KORG/wasptribe/System/` kopieren, dann SOFTWARE UPDATE.
Alte Patterns stellt der Sample-Packer auf die neuen Plätze um.

## Wenn etwas nicht stimmt

**EXIT beim Einschalten halten:** die Umbauten bleiben aus, das Gerät startet fast wie das Original. Dann Korgs `SYSTEM.VSB`
nach `KORG/wasptribe/System/` legen und SOFTWARE UPDATE ausführen. Ausführlich:
[Zurück zu Korgs Original](https://github.com/KuhlerBuhler/kuhlers-gelumpe/blob/main/docs/original-zurueck.md).
