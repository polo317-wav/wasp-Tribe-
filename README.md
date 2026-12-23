<p align="center"><img src="docs/splash.png" alt="Wespenkopf in Pixelgrafik, das Startbild von Wasptribe" width="520"></p>

<h1 align="center">WASPTRIBE</h1>

<p align="center">
<a href="https://polo317-wav.github.io/wasp-Tribe-/"><b>Webseite</b></a> ·
<a href="https://polo317-wav.github.io/wasp-Tribe-/#emulator"><b>Emulator</b></a> ·
<a href="https://polo317-wav.github.io/wasp-Tribe-/#packer"><b>Sample-Packer</b></a> ·
<a href="docs/tutorial.md"><b>Tutorial</b></a> ·
<a href="docs/flashen.md"><b>Aufspielen</b></a>
</p>

Firmware-Umbau für die **Korg Electribe 2 Sampler (rot)** auf Basis von
[BLECHTRIBE](https://github.com/KuhlerBuhler/kuhlers-gelumpe), [Hacktribe](https://github.com/bangcorrupt/hacktribe) und
[Freetribe](https://github.com/bangcorrupt/freetribe), dazu ein Emulator mit Ton für den Browser.

> **Alpha 0.0.1. Noch auf keinem Gerät gelaufen.** Der Bau mit einer echten `SYSTEM.VSB` und die Prüfung im
> Firmware-Emulator stehen noch aus. `npm run firmware` gibt nur eine Datei heraus, wenn diese Prüfung besteht.

## Update News

**0.0.1** (23. Dezember 2026)
- Alle Funktionen von BLECHTRIBE 1.4.11, dazu Hacktribes Oszillatoren, Inserts und Master-Effekte
- 17 neue Filter als Insert-Effekt
- WASP 303: Plugin für Acid-Linien mit Accent und Slide
- Eigene Samples ab Platz 19 statt 501
- Das Display leuchtet gelb statt weiß
- Startbild: ein Wespenkopf in Pixelgrafik
- Webseite mit Emulator, Sample-Packer und geführtem Tutorial

## Was drin ist

| | Woher | Stand |
|---|---|---|
| Alles aus BLECHTRIBE 1.4.11: Plugins, zweiter Master-Effekt, Sync-Gruppen, Notenassistent, Würfeln, Farben, 128 Effektplätze ... | BLECHTRIBE | im Satz |
| 76 Hacktribe-Oszillatoren (Platz 422 bis 497), 11 Inserts, 4 Master-Effekte | Hacktribe, Nachbau von BLECHTRIBE | im Satz |
| 16 Filter auf LPF, HPF, BPF: electribe, MS20, MG, P5, OB, Acid | BLECHTRIBE | im Satz |
| **17 weitere Filter** als Insert-Effekt, Platz 75 bis 91: LPF mit 12, 18, 24 und 48 dB, HPF 12 und 24, BPF, Acid und verzerrte | neu | im Satz |
| **WASP 303**, Plugin mit Acid-Linien, Accent und Slide | neu | übersetzt, im Browsermodell geprüft |
| **Samples ab Platz 19** statt 501 | neu, `npm run samples` | Datei geprüft |
| **Gelbes Displaylicht** ab dem Einschalten statt weiß, weiter einstellbar unter MENU, WASP, CUSTOMIZATION, DISPLAY | neu | ARM-Code getestet |
| Startbild und Version | neu | im Satz |

### Samples ab 19: die Basis entscheidet

Hacktribe legt seine Oszillatoren auf die Werksplätze, darum beginnen eigene Samples dort erst bei 501. Wasptribe nimmt
**Korgs Original 2.02** als Basis und setzt die Oszillatoren auf die freien Plätze dahinter:

| Platz | Korg-Basis (empfohlen) | Hacktribe-Basis |
|---|---|---|
| 1 bis 18 | Korgs Oszillatoren | Korgs Oszillatoren |
| 19 bis 421 | Werks-Samples oder **eigene** | Oszillatoren |
| 422 bis 500 | Hacktribe-Oszillatoren | frei, nicht genutzt |
| 501 bis 999 | eigene | eigene |

Was auf der Korg-Basis fehlt: Hacktribes zusätzliche Grooves und Skalen, seine Menüs für FX- und Groove-Import und der
Hacktribe-Editor über SysEx. Auf der Hacktribe-Basis ist das alles da, dafür bleibt es bei 501. Beides zusammen ist offen.

Es bleiben 25 MB Ton für eigene Samples, egal auf welchen Plätzen.

### Zu den Filtern

Die 17 neuen sind Insert-Effekte, keine zusätzlichen Typen auf den Filtertasten. Der Part behält seinen eigenen Filter, beide
laufen hintereinander, der Cutoff liegt auf IFX EDIT. Dafür ist der Insert-Platz des Parts belegt. Sie nutzen den Filterbaustein,
den Korgs DSP schon hat; der DSP-Code bleibt unberührt.

### Freetribe

Freetribe ist eine eigene Firmware von Grund auf, ohne Sequencer, Karte und USB. Sie lässt sich nicht mit Korgs Firmware
mischen. Sie dient hier als Wissensquelle.

## Webseite

`docs/` ist die fertige Webseite: Settings, Pages, Branch `main`, Ordner `/docs`.

- **Emulator** mit Ton. Der Klang ist ein Nachbau, Korgs DSP läuft nicht mit.
- **Sample-Packer:** WAV, MP3 und andere reinziehen, Plätze und Namen vergeben, `e2sSample.all` speichern. Eine vorhandene
  Datei lässt sich laden und ergänzen, Loops und Slices bleiben. Alles läuft im Browser.
- **Tutorial:** zehn Schritte, die der Emulator zeigt und selbst abhakt.
- **Mit der echten Firmware, ohne Ton:** `npm run emulator:firmware` startet den Emulator von BLECHTRIBE, der den ARM-Code
  deiner `SYSTEM.VSB` ausführt.

## Bauen

Gebraucht werden Node.js 20, Python 3.10 und git.

```bash
npm install                                 # nur für die Webseite und die Tests
npm run setup                               # holt BLECHTRIBE 1.4.11, einmalig
npm run firmware -- /pfad/SYSTEM.VSB        # baut, prüft im Emulator, legt dist/SYSTEM.VSB an
npm run samples -- MeineWavs                # e2sSample.all ab Platz 19
npm run emulator                            # baut die Webseite docs/ neu
npm test
```

Die `SYSTEM.VSB` kommt aus Korgs Paket "electribe sampler System Updater v2.02". Sie gehört Korg und nie in dieses Repo.
Vor dem Aufspielen: [docs/flashen.md](docs/flashen.md).

## Offen

- Bau und Prüfung mit einer echten `SYSTEM.VSB`, danach ein Test am Gerät
- Klang und Pegel der 17 Filter und der 303 am Gerät
- Hacktribes Grooves und Skalen auf der Korg-Basis
- Ob IMPORT SAMPLE am Gerät selbst auf 19 bis 421 schreibt (über die Datei geht es)
- Weitere Filtertypen direkt auf LPF, HPF und BPF: Korgs Firmware hat vier unbenutzte Filterarten

## Lizenz

AGPL-3.0, Herkunft der Teile in [NOTICE](NOTICE). Kein Produkt von Korg, Nutzung auf eigene Gefahr.
