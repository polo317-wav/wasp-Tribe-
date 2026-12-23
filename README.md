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

> **Alpha 0.0.6. Startet im Firmware-Emulator, lief aber noch auf keinem Gerät.** `npm run firmware` gibt nur eine Datei
> heraus, wenn die Prüfung im Emulator besteht.

## Update News

**0.0.6** (23. Dezember 2026)
- Das Menü ist wieder aufgebaut wie bei BLECHTRIBE. WASP 303 und Wellenform stehen unter WASP, die tanzende Wespe kommt danach am Ende
- Emulator: drei Knöpfe springen direkt zu WASP 303, Wellenform und tanzender Wespe
- Emulator: nimmt die Wasptribe-ZIP, ohne sie vorher zu entpacken
- Emulator: sagt, welche Firmware läuft. Mit Korgs Original oder Hacktribe gibt es WASP 303 und Wespe nicht

**0.0.5** (23. Dezember 2026)
- MENU öffnet jetzt neun Oberordner mit Symbolen: PATTERN, PART, STEP, UTIL, SAMPLE, GLOBAL, DATA, EVENT und WASP. Kein Durchscrollen durch 32 Seiten mehr
- MENU zweimal drücken führt wie bisher ins zuletzt benutzte Menü
- Neuer Emulator auf der Webseite: Er führt die echte Firmware aus deiner SYSTEM.VSB aus, mit Ton, Karte und allen Tasten, auch am Handy. Der alte Nachbau ist weg
- Patterns, die du dort mit WRITE speicherst, und deine Samples bleiben in deinem Browser

**0.0.4** (23. Dezember 2026)
- Behoben: Im Reiter WASP 303 wechselte das Hauptrad nebenbei das Pattern, und beim Blättern durch die Patterns konnten Accent-Werte im Part stehen bleiben
- Neuer Reiter Wellenform: Seite 1 zeigt das Sample des gewählten Parts, Seite 2 den Pegel des ganzen Tracks
- Die Wespe tanzt jetzt immer auf der letzten Menüseite. Beim Ausschalten winkt sie und sagt Hauste rinn meen Akhi
- Emulator: Knackser bei Loops, Patternwechsel und Effekten behoben

**0.0.3** (23. Dezember 2026)
- Eigener Kartenordner `KORG/wasptribe`
- Beim ersten Start fragt Wasptribe, ob es den alten Ordner von BLECHTRIBE oder Hacktribe kopieren soll. MENU kopiert Samples, Patterns, Plugins und Einstellungen, der alte Ordner bleibt
- Sample-Packer: führt mehrere `e2sSample.all` zusammen, doppelte Plätze löst er selbst
- Emulator mit ganzem Bedienfeld: Ein/Aus, Lautstärke, Hauptrad, MENU, EXIT, SHIFT, WRITE und EDIT, dazu 60 Menüseiten, 250 Patterns, Akkorde, Step Jump, Pattern Set, Gate Arp, Touch Scale, Motion Sequence, Sampling und Audio-Export
- Emulator: 12 weitere Insert-Effekte und 6 weitere Master-Effekte
- Das 3D-Modell auf der Webseite ist weg

**0.0.2** (23. Dezember 2026)
- Basis ist jetzt Hacktribe: alle seine Oszillatoren, Grooves, Skalen und Menüs, eigene Samples wie dort auf 501 bis 999
- Zum ersten Mal mit Korgs echter Firmware gebaut und im Firmware-Emulator gestartet
- Sample-Packer: Samples ab Platz 601 spielten falsche Töne, behoben
- Der Wespenkopf bleibt auch beim Laden der Samples stehen, mit Prozentanzeige
- Das Display ist vom ersten Moment an gelb
- WASP 303 ist fest eingebaut und hat einen eigenen Reiter im Menü: OSC EDIT wird Glide, Slides und Accents je Step
- Statt Blechy tanzt eine Wespe auf der letzten Menüseite
- Alles andere bleibt wie bei Hacktribe + BLECHTRIBE: Einstellungen, Plugins, Patterns und Samples der Karte laufen weiter
- Kuhler Buhlers Emulator ist auf der Webseite

**0.0.1** (23. Dezember 2026)
- Alle Funktionen von BLECHTRIBE 1.4.11, dazu Hacktribes Oszillatoren, Inserts und Master-Effekte
- 17 neue Filter als Insert-Effekt
- WASP 303: Plugin für Acid-Linien mit Accent und Slide
- Das Display leuchtet gelb statt weiß
- Startbild: ein Wespenkopf in Pixelgrafik
- Webseite mit Emulator, Sample-Packer und geführtem Tutorial

## Was drin ist

| | Woher | Stand |
|---|---|---|
| Alles aus BLECHTRIBE 1.4.11: Plugins, zweiter Master-Effekt, Sync-Gruppen, Notenassistent, Würfeln, Farben, 128 Effektplätze ... | BLECHTRIBE | im Satz |
| Alles aus Hacktribe 2.02: 256 Oszillatoren (Platz 19 bis 274), Grooves, Skalen, Import-Menüs, SysEx | Hacktribe | Basis |
| 16 Filter auf LPF, HPF, BPF: electribe, MS20, MG, P5, OB, Acid | Hacktribe | Basis |
| **17 weitere Filter** als Insert-Effekt, Platz 75 bis 91: LPF mit 12, 18, 24 und 48 dB, HPF 12 und 24, BPF, Acid und verzerrte | neu | im Satz |
| **WASP 303**, eigener Reiter im Menü: OSC EDIT als Glide, Slides, Accents, Acid-Linien | neu | im Emulator geprüft |
| Tanzende Wespe statt Blechy, winkt beim Ausschalten | neu | im Emulator geprüft |
| **Wellenform** vom Sample des Parts und vom ganzen Track | neu | im Emulator geprüft |
| **Gelbes Displaylicht** ab dem Einschalten statt weiß, weiter einstellbar unter MENU, WASP, CUSTOMIZATION, DISPLAY | neu | im Emulator geprüft |
| Startbild und Version | neu | im Satz |

### Samples

Eigene Samples liegen auf 501 bis 999, wie bei Hacktribe, zusammen höchstens 25 MB. Werks-Samples gibt es dort nicht: Wer sie
behalten will, exportiert sie vorher mit Korgs Firmware (DATA UTILITY, EXPORT ALL SAMPLE), lädt die Datei in den
Sample-Packer. Dort lassen sich auch mehrere Dateien zusammenführen, etwa deine und eine mit den Samples der blauen
Electribe. Korgs Samples liegen hier nicht bei.

### WASP 303

![Die tanzende Wespe](docs/lib/wespe.gif) ![Reiter WASP 303](docs/lib/303.png)

Im Menü WASP steht hinter CUSTOMIZATION der Reiter **WASP 303**, ENTER öffnet ihn. EDIT wählt die Zeile, das Hauptrad ändert sie.

| Zeile | Wirkung |
|---|---|
| 303 MODE | ON: für den 303-Part ist OSC EDIT jetzt Glide, und er spielt Slides und Accents. OFF: alles wie bei BLECHTRIBE |
| PART | der 303-Part, 1 bis 16 |
| GLIDE | wie lange ein Slide gleitet, derselbe Wert wie OSC EDIT |
| ACCENT | 0 bis 4: mehr EG INT, kürzeres DECAY, lauter |
| SOUND | stellt den Part auf SAW oder PULSE mit Acid LPF |
| NEW LINE | jede Raste würfelt eine neue Linie und überschreibt die Steps des Parts |

**TAP** wechselt auf die Steps: Pads setzen Slides, nach einem Dreh am Hauptrad Accents. EDIT blättert durch die Takte. EXIT
schließt, Modus, Part und Accent bleiben auf der Karte. Slide ist im Pattern ein TIE, Accent eine Velocity ab 120: WRITE
speichert beides mit. Von Karten-Plugins mit eigenem Bildschirm passen 10 statt 12 ins Menü, zwei Plätze brauchen WASP 303 und die Wellenform.

### Wellenform

Im Menü WASP hinter WASP 303. **Seite 1** zeigt das ganze Sample des gewählten Parts, leise Samples werden auf volle Höhe gezogen. Ein
Pad wählt einen anderen Part. Oszillatoren erscheinen als Skizze, ihr Klang entsteht im DSP und ist für die Firmware unsichtbar.
**Seite 2** (EDIT) zeichnet den Pegel des ganzen Tracks mit, links oben, rechts unten, mit einem Strich je Viertel.
Das Laden der Samples dauert dafür beim Einschalten etwas länger, bei voller Karte geschätzt eine halbe Sekunde.

### Zu den Filtern

Die 17 neuen sind Insert-Effekte, keine zusätzlichen Typen auf den Filtertasten. Der Part behält seinen eigenen Filter, beide
laufen hintereinander, der Cutoff liegt auf IFX EDIT. Dafür ist der Insert-Platz des Parts belegt. Sie nutzen den Filterbaustein,
den Korgs DSP schon hat; der DSP-Code bleibt unberührt.

### Freetribe

Freetribe ist eine eigene Firmware von Grund auf, ohne Sequencer, Karte und USB. Sie lässt sich nicht mit Korgs Firmware
mischen. Sie dient hier als Wissensquelle.

## Webseite

`docs/` ist die fertige Webseite: Settings, Pages, Branch `main`, Ordner `/docs`.

- **Emulator:** führt deine `SYSTEM.VSB` wirklich aus, mit Display, Tasten, Pads, Reglern, Touchpad und Karte. Er läuft als WebAssembly
  im Browser, auch am Handy. Die Datei wählst du einmal, sie wird nicht hochgeladen. Noten, Hüllkurven und Filterfahrten kommen
  von der Firmware selbst. Korgs DSP läuft nicht mit, darum ist der Klang nachgebaut: Am Gerät klingt es anders.
  Das Rechenwerk (`emulator/arm`, GPL-2.0) ist nach dem Emulator von Kuhler Buhler gebaut.
- **Sample-Packer:** WAV, MP3 und andere reinziehen, Plätze und Namen vergeben, `e2sSample.all` speichern. Eine vorhandene
  Datei lässt sich laden und ergänzen, Loops und Slices bleiben. Alles läuft im Browser.
- **Tutorial:** zehn Schritte, die der Emulator zeigt und selbst abhakt.

## Bauen

Gebraucht werden Node.js 20, Python 3.10 und git.

```bash
npm run setup                               # holt BLECHTRIBE 1.4.11, einmalig
npm run firmware -- /pfad/SYSTEM.VSB        # baut, prüft im Emulator, legt dist/SYSTEM.VSB an
npm run samples -- MeineWavs                # e2sSample.all ab Platz 501
npm run emulator                            # baut die Webseite docs/ neu
npm test
```

`npm run firmware` macht aus Korgs Datei zuerst Hacktribe 2.02 (die Patchdatei lädt es aus Hacktribes Repo) und setzt Wasptribe
darauf. Eine fertige Hacktribe-Datei geht auch.

Die `SYSTEM.VSB` kommt aus Korgs Paket "electribe sampler System Updater v2.02". Sie gehört Korg und nie in dieses Repo.
Vor dem Aufspielen: [docs/flashen.md](docs/flashen.md).

## Offen

- Test am Gerät: Klang und Pegel der 17 Filter, WASP 303, Displaylicht
- Weitere Filtertypen direkt auf LPF, HPF und BPF: Korgs Firmware hat vier unbenutzte Filterarten

## Lizenz

AGPL-3.0, Herkunft der Teile in [NOTICE](NOTICE). Kein Produkt von Korg, Nutzung auf eigene Gefahr.

## Mehr von mir

[WASP CHOPPER](https://github.com/polo317-wav/wasp-chopper): Firmware für den M-VAVE FM-1, aktuell Version 0.9.0.9.
