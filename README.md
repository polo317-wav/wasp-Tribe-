<p align="center"><img src="docs/splash.png" alt="WASP-Graffiti mit Wespenkopf in Pixelgrafik, das Startbild von Wasptribe" width="520"></p>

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

> **Alpha. Wasptribe läuft auf einer echten Electribe, bisher auf einer einzigen. Version 0.4.0 ist eine Testversion. Für den Sampler gilt sie als stabil: Der gleiche Stand schaffte dort zwei Dauertests ohne Absturz. Für die Groovebox ist sie ungetestet.** `npm run firmware` gibt nur eine Datei
> heraus, wenn die Prüfung im Emulator besteht.

Gabber, Tribe und Acid für die Electribe 2 Sampler. Mit eigener 303, im Browser spielbar.

[Fehler melden](https://github.com/polo317-wav/wasp-Tribe-/issues/new?template=fehler.yml) ·
[Test am Gerät eintragen](https://github.com/polo317-wav/wasp-Tribe-/issues/new?template=test.yml)

## Was ist neu an Wasptribe?

Wasptribe baut auf Hacktribe und BLECHTRIBE auf. Das hier haben die beiden so nicht eingebaut.

| | |
|---|---|
| <img src="docs/lib/303.png" width="300" alt="Seite WASP 303 mit Mode, Part, Glide, Accent, Sound, Line, FX und IFX 2"> | **WASP 303** (Stabil)<br>Macht aus einem Part eine Acid-Maschine: Noten gleiten ineinander, Accents werden lauter und schärfer.<br><br>**So geht's:** Dreh an LINE und du bekommst jedes Mal eine neue Acid-Linie. Zurückdrehen holt die alte. |
| <img src="docs/lib/euclid.png" width="300" alt="Seite EUCLID mit den Schlägen im Kreis"> | **EUCLID** (Stabil)<br>Baut Rhythmen für dich: Du sagst, wie viele Schläge, EUCLID verteilt sie gleichmäßig.<br><br>**So geht's:** Dreh an HITS, bis es rollt. TAP holt acht fertige Acid-Lines dazu, passend zur Tonart. |
| <img src="docs/lib/kick.png" width="300" alt="Seite WASP KICK mit Kick, Part, Type, Punch, Time, Tail, Drive und IFX 2"> | **WASP KICK** (Stabil)<br>Formt eine harte Kick aus einem normalen Sample, mit Knall am Anfang und langem Ausklang.<br><br>**So geht's:** Wähl TRIBE, GABBER, FRENCH oder HARDTEK als Start, dann dreh PUNCH, TIME und TAIL. |
| <img src="docs/lib/303-fx.png" width="300" alt="FX-Seite von WASP 303 mit IFX 2, Amount, Sweep, Time, Random und IFX 1"> | **Zweiter Effekt** (Stabil)<br>Hinter dem normalen Insert-Effekt sitzt noch einer, zum Beispiel Verzerrung auf Verzerrung.<br><br>**So geht's:** Such dir bei IFX 2 etwas aus: DRIVE, LOUD, EQ, LPF, HPF oder BPF. Das geht auf dem 303-Part, auch auf dem KICK-Part. |
| <img src="docs/lib/info-pages.png" width="300" alt="Seite WASP INFO mit Schaltern für jede WASP-Seite"> | **WASP INFO** (Stabil)<br>Zeigt, wie viel die Seiten rechnen und ob eine abgebrochen ist. So findest du Probleme vor dem Auftritt.<br><br>**So geht's:** Hängt etwas, halt TAP und drück STOP: Dann sind WASP 303, EUCLID und WASP KICK aus. |

**Neun Filter mehr** (Stabil): Drei neue Klangfarben auf den Filtertasten, je als LPF, HPF und BPF. Drück die Filtertaste weiter, bis hinter Acid GABBER, TRIBE und FRENCH kommen. Der Insert-Effekt des Parts bleibt dabei frei. GABBER lässt die Kick dick, TRIBE rollt und pfeift, FRENCH schneidet und kreischt.

### Welche Firmware kann was?

| | Hacktribe | BLECHTRIBE | Wasptribe |
|---|---|---|---|
| Filter auf den Tasten | 16 | 16 | **25** |
| 303 mit Slides und Accents | nein | als Plugins | **eingebaut** |
| Rhythmen im Kreis (Euclid) | nein | als Plugin | **eingebaut** |
| Eigene Seite für Kicks | nein | nein | **eingebaut** |
| Zweiter Effekt hinter dem Insert-Effekt | in fertigen Effekten | fertig oder am Rechner gebaut | **frei wählbar für 303 und Kick** |
| Oszillatoren | 256 extra | 76 extra, mit Hacktribe 256 | **256 extra** |
| Extra Grooves und Skalen | ja | mit Hacktribe | **ja** |
| Plugins, zweiter Master-Effekt | nein | ja | **ja** |
| Blaue Electribe 2 | ja | ja, mit weniger Funktionen | **mit Hacktribe, ungetestet** |

Stand 26. Dezember 2026, nach den Anleitungen der Projekte. BLECHTRIBE läuft auch ohne Hacktribe. Die Plugins für BLECHTRIBE stammen aus seiner Community.

Dazu kommen das gelbe Display, eine eigene Pixelschrift, das WASP-Graffiti beim Start und eine Wespe, die im Tempo tanzt. Alles aus Hacktribe
2.02 und BLECHTRIBE 1.4.11 ist weiter dabei, etwa Plugins, Sync-Gruppen, Notenassistent und 128 Effektplätze.

## Der Weg zu 1.0

1.0 heißt: WASP 303, EUCLID, GABBER, TRIBE und FRENCH auf den Filtertasten und die Kick-Seite, alles am Gerät geprüft. Dazu gehören der
Start mit EXIT und der Weg zurück zu Korgs Original, und Tests auf mehr als einer Electribe. Alles andere kommt danach.

Auf der Webseite gibt es immer nur eine Version, die neueste. **Stabil** heißt sie für ein Gerät erst, wenn sie auf einem echten gelaufen ist.

Mit einer früheren Version am Gerät bestätigt: der Start mit gedrückter EXIT-Taste und der Weg zurück zu Korgs Original.

## Update News

**0.4.0** (29. Dezember 2026)

- Sampler: Testversion (stabil). Der gleiche Stand schaffte auf einer echten Electribe zwei Dauertests ohne Absturz
- Groovebox: Testversion (ungetestet). Der Baukasten baut sie mit Hacktribe, auf einer echten Groovebox lief sie noch nicht
- Emulator: Mit den Tasten ‹ OSC und OSC › wechselst du den Oszillator oder das Sample. Gedrückt halten blättert weiter
- Webseite: Es gibt nur noch eine Version für alles, 0.4.0. Die älteren stehen nur noch hier im Verlauf
- Neu: ein Intro beim ersten Besuch, mit Ton auf Tipp. Im Menü kannst du es noch einmal ansehen

**0.3.2.0** (28. Dezember 2026)

- Neue Bedienung auf allen WASP-Seiten: Das Hauptrad wählt das Feld. MENU nimmt es, dann ändert das Rad seinen Wert, und MENU noch einmal lässt es los. Die Pfeiltasten EDIT < und > wechseln die Seite, TAP blättert weiterhin auch
- In der Liste WASP im Menü läuft das Hauptrad durch die Zeilen, EDIT < und > springen fünf Zeilen weiter
- Behoben: Das Gerät konnte stehen bleiben, wenn du im Menü WASP eine Einstellung geändert und sofort mit SHIFT und einem Pad auf eine andere Seite gewechselt hast, während eine WASP-Seite gerade auf die Karte schrieb
- Behoben: Hast du PATTERN CONFIRM ausgeschaltet, lud das Hauptrad im Stopp manchmal kein Pattern mehr, und PLAY tat nichts
- Behoben: Zurück mit TAP und Hauptrad schrieb nach einem Wechsel von Part oder Pattern manchmal in den falschen Part oder das falsche Pattern. Jetzt vergisst die Seite den letzten Griff beim Wechsel
- Behoben: Auf NOTES, SLIDE und ACCENT nimmt Zurück jetzt den letzten Druck auf ein Pad zurück, auch bei Akkorden. Vorher verschwand stattdessen eine ältere Änderung, zum Beispiel die ganze Line
- Behoben: PLAY tat nichts mehr, wenn du bei STOP das Pattern gewechselt, sofort einen Regler bewegt und gleich weitergedreht hast
- Behoben: SHIFT + PLAY machte das laufende Pattern stumm, wenn du mit dem Rad schon ein anderes gewählt, aber noch nicht bestätigt hattest. Jetzt springt es wie bei Korg sofort dorthin
- Behoben: WASP INFO führte ab dem zweiten Mal nicht mehr zu EXPORT ALL PATTERN, sondern zu anderen Funktionen der Liste
- Behoben: EXPORT ALL EFFECTS speicherte bei eingeschalteter WASP KICK deren Modulation auf die Karte. Hast du das vorher gemacht, lösch die Datei KORG/wasptribe/Presets/e2sFx.all von der Karte. Eigene Effekte darin sind dann auch weg
- Behoben: WASP KICK gibt dem Part seine eigene Modulation jetzt auch nach TAP + STOP oder einem Abbruch zurück. Beim Wiedereinschalten kommt die Kick, wie sie war
- Behoben: EXIT direkt nach einem Dreh an LINE ließ eine halbe Line stehen. Sie wird jetzt fertig geschrieben
- Behoben: TAP + STOP geht jetzt auch bei offenem Menü
- Behoben: Der Dauertest schaltete WASP-Seiten ab, wenn du WASP INFO dabei geöffnet hast
- Behoben: WASP 303 findet nach einem Blick auf einen anderen Part mit LINE wieder zu den alten Steps. EUCLID behält auf leeren Parts den gewählten KEY
- NOTES, SLIDE und ACCENT zeigen oben den Part
- LOG leert sich erst, wenn du das Rad nach kurzer Pause noch einmal nach links drehst
- Neu im Sample-Packer: Patterns umstellen. Verschiebst du Samples, stellt die Seite deine Pattern-Datei auf die neuen Plätze um, auch Patterns der blauen Electribe 2
- Der Sample-Packer nimmt jetzt auch eine ZIP
- Der Baukasten baut Wasptribe mit Hacktribe jetzt auch für die Groovebox, die blaue Electribe 2. Nur zum Testen: Auf einer echten Groovebox lief sie noch nicht

<details>
<summary><b>Frühere Versionen</b></summary>

**0.3.1.8, Testversion** (26. Dezember 2026)

- Neue Seite WASP INFO im Menü. TIME zeigt für jede WASP-Seite die höchste Rechenzeit, ausgelassene Bilder und Abbrüche. Ab 5 Millisekunden wird es eng
- PAGES schaltet WASP 303, EUCLID und WASP KICK einzeln ab. TAP halten und STOP drücken schaltet überall alle drei aus, noch einmal wieder ein
- LOG merkt sich die letzten vier Abbrüche mit Seite, Fehler und Zeile, auch nach dem Ausschalten
- TEST lässt die Electribe eine Stunde allein durch alle WASP-Seiten drehen. Vorher WRITE drücken und leise drehen, STOP beendet ihn
- TAP gedrückt halten zeigt auf WASP 303, WASP KICK und EUCLID eine Hilfe. Drehst du dabei am Hauptrad, ist die letzte Änderung zurückgenommen
- Testversionen sagen beim Laden, dass sie Testversionen sind
- Von eigenen Karten-Plugins mit Bildschirm passen jetzt 8 statt 9 ins Menü

**0.3.1.7, Testversion** (26. Dezember 2026)

- Neues Startbild: das WASP-Graffiti, dahinter der Wespenkopf. Beim Laden der Samples bleibt das Graffiti stehen, mit der Prozentzahl
- EUCLID hat eine Tonart: KEY wählt den Grundton mit Namen, SCALE auf der Seite LINES eine von sieben Skalen, von MAJ und MIN bis BLUE und PENT. Töne der Line, die nicht passen, rücken auf den nächsten passenden. Beides beginnt mit der Einstellung des Patterns
- IFX 2 hat nur noch DRIVE, LOUD, EQ, LPF, HPF und BPF. DIST, COMP, DELAY, CHOR, FLANG, PHASE, TREM, SLICE, CRUSH und EXCIT sind wieder raus, weil sie an zweiter Stelle am Gerät nicht sicher funktionieren
- Bricht eine WASP-Seite ab, sagt das Display jetzt, was zu tun ist. EXIT und wieder öffnen startet sie neu, und der Part bekommt sofort seinen eigenen Klang zurück
- Reicht die Rechenzeit einmal nicht, lässt die Seite nur ein Bild aus, statt sich abzuschalten
- Behoben: Eine Acid-Line wurde abgeschnitten, wenn du gleich danach den Part gewechselt hast. Zurück auf dem Part steht sie jetzt auch noch auf der Seite
- Behoben: In WASP 303 löschte der erste Druck auf Pad 1 den Step. Der erste Druck wählt jetzt nur aus
- Behoben: Beim Drehen an SOUND verdeckte das Fenster mit dem Filter die Seite

**0.3.1.6, Testversion** (25. Dezember 2026)

- WASP KICK, neuer Reiter im Menü: macht aus einem Part eine Kick, mit PUNCH, TIME und TAIL, einer zweiten Modulation und einem zweiten Insert-Effekt. TRIBE, GABBER, FRENCH und HARDTEK geben Startwerte
- Mehr Effektpaare: Die zweite Stufe der Insert-Effekte hat jetzt eigenen Speicher, ein Umbau von BLECHTRIBE. In WASP 303 und WASP KICK gehen LOUD, EQ und die Filter damit auch hinter Distortion. Nur hinter dem Ring Modulator geht nichts
- Der Reiter Wellenform ist raus
- Behoben: Auf den WASP-Seiten waren die Tasten gesperrt, wer im SEQUENCER war, kam ohne EXIT nicht mehr heraus. Pad-Modi, Filtertasten, Takte, PART und SHIFT gehen jetzt auch dort
- EUCLID hat eine zweite Seite: LINES, mit TAP. Acht Acid-Lines, vier für Tribe und Acidcore, vier für Hard Acid, mit Slides und Accents. MODE LINE spielt sie wie geschrieben, MODE EUCL legt ihre Töne auf deinen EUCLID-Rhythmus. BACK holt die alten Steps zurück, vorher war das TAP
- IFX 2 bekam zehn weitere Effekte (in 0.3.1.7 wieder entfernt)
- IFX 2 steht jetzt auf der ersten Seite von WASP 303 und WASP KICK und stellt den zweiten Effekt ein. Vorher war die Kachel IFX dort nur der normale Insert-Effekt noch einmal. Der heißt auf der FX-Seite der 303 jetzt IFX 1
- Behoben: Der zweite Effekt in WASP KICK ließ sich auf dem Part der laufenden WASP 303 drehen, tat dort aber nichts. Die Seite zeigt jetzt 303, damit du einen anderen Part nimmst oder MODE ausschaltest
- Behoben: Im Emulator folgt der zweite Effekt jetzt auch bei LOUD und EQ seinen eigenen Reglern
- Webseite: Stabile Version und Testversion stehen getrennt, dazu Knöpfe für Fehler und Tests am Gerät
- Regler im Emulator zeichnen jetzt in Pixeln, wie auf dem Display

**0.3.0.9 Alpha** (24. Dezember 2026)

- Wasptribe läuft auf einer echten Electribe
- WASP 303 hat eine eigene Seite für Effekte: einmal TAP drücken. DRIVE, LOUD, EQ, LPF, HPF oder BPF sitzen hinter dem Insert-Effekt des Parts, so geht auch Distortion auf Distortion. Paare, die abstürzen können, sind gesperrt
- SWEEP öffnet und schließt den Cutoff der 303 über 4 bis 64 Noten, RAND versetzt ihn bei jeder Note ein wenig. Dein Pattern bleibt dabei, wie es ist
- Den Insert-Effekt wählst du jetzt auch direkt in WASP 303, auf der Kachel IFX
- Behoben: Der Master-Effekt blieb stehen, wenn du auf einer WASP-Seite den Finger vom Touchpad genommen hast
- Behoben: WASP 303, EUCLID und Wellenform zeigen jetzt Sample-Namen und Werte, wenn du an den Reglern drehst
- Komplett neue Webseite: das Display als Relief aus Pixeln, Überschriften in der Schrift der Firmware, ein Menü wie am Gerät

**0.3.0.8 Alpha** (24. Dezember 2026)

- Behoben: WASP 303 und EUCLID brachen bei Patterns mit mehreren Takten mit FUEL oder TIME ab, wenn du am Hauptrad gedreht hast
- Neu im Baukasten: Alles auf die SD-Karte. Legt KORG/wasptribe an und packt Firmware, Samples und Patterns hinein
- Der Emulator braucht deutlich weniger Rechenleistung. Vorher lief der Beat auf langsamen Geräten mal schneller, mal langsamer, obwohl die BPM-Zahl stimmte
- Der Emulator sagt Bescheid, wenn dein Gerät nicht mitkommt

**0.3.0.7 Alpha** (24. Dezember 2026), neues Menü und EUCLID

- Menü im Stil moderner Grooveboxen: WASP-Seiten als Liste, mit heller Kopfzeile, heller Auswahl und allen Werten auf einen Blick
- Korgs Seiten für Pattern, Part und Global bekommen einen hellen Titelbalken
- Neuer Reiter EUCLID: verteilt Schläge gleichmäßig auf 2 bis 32 Schritte, mit Drehung, Accents und Anzeige im Kreis. TAP holt deine alten Steps zurück
- WASP 303 mit Kacheln und kleinen Drehreglern statt Textzeilen
- Von eigenen Karten-Plugins mit Bildschirm passen jetzt 9 statt 10 ins Menü

**0.3.0.6 Alpha** (24. Dezember 2026), überarbeitete WASP 303

- Accents treffen jetzt jede Note ganz, in jedem Tempo. Vorher endeten sie nach etwa 60 ms
- Slides gleiten nur noch in die Note hinter dem Slide, auch gleich nach PLAY
- Dein Pattern bleibt beim Spielen unverändert, und es gehen keine zusätzlichen MIDI-Befehle mehr raus
- TAP blättert durch NOTES, SLIDE und ACCENT: Noten mit den Pads setzen, Tonhöhe am Hauptrad
- NEW LINE lässt sich zurückdrehen, bis zu den Steps, die vorher da waren
- SOUND, NEW LINE und Slides schalten die 303 von selbst ein und stellen den Part auf Mono

**0.3.0.5 Alpha** (23. Dezember 2026)

- SHIFT und eine Filtertaste schaltet jetzt auch GABBER, TRIBE und FRENCH aus und wieder ein
- Die Lampe der Filtertaste bleibt an, wenn du zwischen zwei Parts mit neuen Filtern wechselst
- Emulator: Wählst du eine andere Firmware, bleiben deine Patterns erhalten. Eine falsche Datei ersetzt nichts mehr
- Der Emulator braucht weniger Arbeitsspeicher, vor allem mit vielen Samples
- Die Seite lädt weniger Daten
- Baukasten: Die Felder für Effekte erscheinen erst, wenn eine Firmware da ist
- Alles zurücksetzen fragt jetzt immer erst nach
- Balken zeigen, wie weit CUTOFF und RESONANCE bei GABBER, TRIBE und FRENCH reichen
- Bessere Lesbarkeit und Bedienung mit Vorleseprogrammen, Menüleiste passt aufs iPad

**0.3.0.4 Alpha** (23. Dezember 2026)

- GABBER, TRIBE und FRENCH liegen direkt auf den Tasten LPF, HPF und BPF, hinter den bekannten 16 Filtern. CUTOFF, RESONANCE und EG INT steuern sie, der Insert-Effekt bleibt frei
- Die Filter auf den Insert-Plätzen ab 75 sind wieder raus
- Neue Pixelschrift im Stil alter Handheld-Rollenspiele
- Webseite: Schalter für Deutsch und Englisch oben rechts. Beim Start des Emulators laufen die Regler nicht mehr sichtbar durch, und er sagt Bescheid, wenn deine gespeicherte Firmware älter ist als die Seite

**0.3.0.3 Alpha** (23. Dezember 2026), der erste halböffentliche Release

Klang:

- WASP 303 mit eigenem Reiter im Menü: OSC EDIT wird Glide, dazu Slides, Accents und gewürfelte Acid-Linien
- Alle Oszillatoren, Effekte, Grooves und Skalen von Hacktribe und alle Funktionen von BLECHTRIBE

Am Gerät:

- Neuer Reiter Wellenform: der aktuelle Part und der ganze Track
- Gelbes Display und das WASP-Graffiti als Startbild
- Die Wespe tanzt im Tempo: ein Bild je Sechzehntel, je schneller der Beat, desto schneller sie. Beim Ausschalten sagt sie Tschüss
- Eigener Kartenordner KORG/wasptribe. Beim ersten Start übernimmt Wasptribe auf Wunsch deine Samples, Patterns, Plugins und Einstellungen
- Menü wie bei BLECHTRIBE, eigene Samples wie bei Hacktribe auf 501 bis 999

Auf der Webseite:

- Emulator: führt die echte Firmware im Browser aus, mit Ton und allen Tasten
- Sample-Packer: packt und vereint Samples in eine e2sSample.all
- Baukasten: baut die Firmware aus Korgs Datei und macht eigene Insert-Effekte, Master-Effekte und Modulationen für die Karte
- Tutorial in zehn Schritten

</details>

## Handbuch

### Samples

Eigene Samples liegen auf 501 bis 999, wie bei Hacktribe, zusammen höchstens 25 MB. Werks-Samples gibt es dort nicht: Wer sie
behalten will, exportiert sie vorher mit Korgs Firmware (DATA UTILITY, EXPORT ALL SAMPLE), lädt die Datei in den
Sample-Packer. Dort lassen sich auch mehrere Dateien zusammenführen, etwa deine und eine mit den Samples der blauen
Electribe. Korgs Samples liegen hier nicht bei.

### Die WASP-Seiten bedienen

| Griff | Wirkung |
|---|---|
| Hauptrad | wählt das Feld. Es ändert nichts, solange kein Feld genommen ist |
| MENU | nimmt das Feld, dann ändert das Hauptrad seinen Wert. Noch einmal MENU lässt es los |
| EDIT < und > | vorige und nächste Seite. TAP kurz blättert auch weiter |
| TAP halten | Hilfe. Drehst du dabei am Hauptrad, ist die letzte Änderung zurückgenommen |
| EXIT | schließt die Seite |

Der Weg dorthin: MENU, zweimal EDIT < bis WASP, MENU, am Hauptrad zur Seite drehen, MENU. Danach reicht MENU, MENU für dieselbe Seite.

### WASP 303

![Die tanzende Wespe](docs/lib/wespe.gif) ![Reiter WASP 303](docs/lib/303.png)

Im Menü WASP steht hinter CUSTOMIZATION der Reiter **WASP 303**, MENU öffnet ihn.

| Kachel | Wirkung |
|---|---|
| MODE | ON: für den 303-Part ist OSC EDIT jetzt Glide, und er spielt Slides und Accents. SOUND, NEW LINE und ein Slide schalten sie selbst ein. OFF: alles wie bei BLECHTRIBE |
| PART | der 303-Part, 1 bis 16 |
| GLIDE | wie lange ein Slide gleitet, derselbe Wert wie OSC EDIT |
| ACC | 0 bis 4: mehr EG INT, kürzeres DECAY, lauter. Mehrere Accents hintereinander steigern sich etwas |
| SOUND | stellt den Part auf SAW oder PULSE mit Acid LPF, einstimmig |
| LINE | jede Raste würfelt eine neue Linie über die Steps des Parts. Zurückdrehen holt die vorige, am Ende deine alten Steps. Das geht, bis du die Seite schließt |
| FX | MENU öffnet die Seite für Effekte |
| IFX 2 | der zweite Effekt, hinter dem Insert-Effekt: OFF oder einer aus der Liste unten. Seine Werte stehen auf der FX-Seite |

**EDIT >** blättert durch vier weitere Seiten und zurück: FX, NOTES, SLIDE und ACCENT.

![FX-Seite von WASP 303](docs/lib/303-fx.png)

| Kachel auf FX | Wirkung |
|---|---|
| IFX 2 | derselbe zweite Effekt wie auf der ersten Seite, hinter dem Insert-Effekt. `---` heißt: Hier geht keiner, weil der Insert-Effekt der Ring Modulator ist oder schon zwei Stufen hat |
| AMT, BASS, RESO | wie stark der Effekt ist, Bass beim EQ, Resonanz beim Filter |
| HIGH, FREQ | Höhen beim EQ, Frequenz beim Filter |
| VOL | Lautstärke |
| SWEEP | 0 bis 10: der Cutoff geht Note für Note auf und wieder zu |
| TIME | in 4, 8, 16, 32 oder 64 Noten |
| RAND | 0 bis 10: jede Note bekommt einen etwas anderen Cutoff |
| IFX 1 | der normale Insert-Effekt des Parts, wie das Rad IFX TYPE. Ganz links ist er aus |

| IFX 2 | Was er macht |
|---|---|
| DRIVE | Verzerrer, weich wie eine Röhre |
| LOUD | Limiter mit Röhre |
| EQ | Bass und Höhen |
| LPF, HPF, BPF | Filter mit RESO und FREQ |

Der Effekt nutzt die freie zweite Stufe des Insert-Effekts, mit Bausteinen und Werten aus Korgs und BLECHTRIBEs eigenen Effekten. Die
Presets bleiben unverändert. Bis 0.3.0.9 teilten sich beide Stufen Speicher, darum stürzten Limiter oder Filter hinter Distortion ab. Ab 0.3.1.0
hat die zweite Stufe eigenen, mit dem Umbau `stage2-memory` von [BLECHTRIBE](https://github.com/KuhlerBuhler/kuhlers-gelumpe). Dort liefen so bis auf den Ring Modulator alle
Paare in der Simulation und einige am Gerät, in Wasptribe ist es am Gerät noch nicht geprüft. Bleibt der Ton weg, hilft Aus- und Einschalten,
danach steht IFX 2 wieder auf OFF. SWEEP, TIME und RAND bleiben auf der Karte. Sie ändern nur, was klingt: im Pattern steht weiter dein eigener Cutoff.

Auf den drei Step-Seiten:

- NOTES: ein Pad setzt oder wählt einen Step, noch einmal drücken löscht ihn. Nach MENU ändert das Hauptrad die Tonhöhe
- SLIDE: ein Pad lässt seinen Step in den nächsten gleiten
- ACCENT: ein Pad betont seinen Step

Das Hauptrad geht Step für Step weiter, auch in den nächsten Takt. EXIT schließt, Modus, Part und Accent bleiben auf der Karte. Akkorde
behalten ihre Töne. Slide ist im Pattern ein TIE, Accent eine Velocity ab 120: WRITE speichert beides mit. Von Karten-Plugins mit eigenem Bildschirm passen 8 statt 12 ins Menü, vier Plätze brauchen WASP 303, WASP KICK, EUCLID und WASP INFO.

### WASP KICK

Im Menü WASP hinter WASP 303. Macht aus einem Part eine Kick, immer nur aus einem gleichzeitig. EDIT < und >
wechseln zwischen den zwei Seiten.

| Kachel auf Seite 1 | Wirkung |
|---|---|
| KICK | ON oder OFF. OFF holt die Modulation zurück, die der Part vorher hatte, solange du das Pattern nicht wechselst. `303` heißt: Diesen Part hat gerade WASP 303 |
| PART | der Part, 1 bis 16. Schaltest du dort KICK ein, geht sie auf dem alten Part aus |
| TYPE | TRIBE, GABBER, FRENCH, HARDTEK: Startwerte für PUNCH, TIME, TAIL und DRIVE |
| PUNCH | wie tief die Tonhöhe fällt, derselbe Wert wie MOD DEPTH |
| TIME | wie schnell, derselbe Wert wie MOD SPEED |
| TAIL | der Schwanz, derselbe Wert wie DECAY |
| DRIVE | Verzerrer hinter dem Insert-Effekt, 0 ist aus |
| IFX 2 | der zweite Insert-Effekt, dieselbe Liste wie bei WASP 303. Den ersten stellt das Rad IFX TYPE |

| Kachel auf Seite 2 | Wirkung |
|---|---|
| MOD 2 | Ziel der zweiten Modulation: PITCH, OSC, Filter, LEVEL, PAN oder IFX |
| SHAPE | EG (Hüllkurve, so schnell wie TIME) oder SINE, TRI, SAW, SQR, S+H |
| RATE | Tempo der Welle, 1/1 bis 1/64, unabhängig von TIME |
| AMT | Stärke, -10 bis 10 |
| IFX 2, AMT, TONE, VOL | der zweite Insert-Effekt, wie auf der FX-Seite von WASP 303 und mit derselben Sperre |

Solange die Kick an ist, trägt ihr Part die Modulation 8 (EG+ BPM Pitch), und WASP KICK ersetzt diese im Speicher durch die eigene. Benutzt ein
anderer Part auch Modulation 8, klingt er ebenfalls so. WRITE speichert PUNCH, TIME und TAIL mit dem Pattern. Ein Pattern, dessen Part
Modulation 8 nicht trägt, hat keine Kick. MOD 2 und TYPE gelten für alle Patterns und bleiben auf der Karte, IFX 2 ist nach dem Einschalten
aus. Die Startwerte sind geschätzt und nicht am Gerät gehört.

### EUCLID

![Reiter EUCLID](docs/lib/euclid.png) ![Menü WASP](docs/lib/menu.png)

Im Menü WASP hinter WASP KICK. EUCLID verteilt HITS Schläge so gleichmäßig wie möglich auf STEPS Schritte (2 bis 32) und schreibt sie in die
Steps des gewählten Parts, über das ganze Pattern. ROTATE verschiebt den Anfang, ACCENT betont einen Teil der Schläge, KEY ist der Grundton, mit Namen und Oktave.
Ein Pad im Modus TRIGGER wählt den Part. **BACK** auf ON holt die alten Steps zurück, auf OFF
wieder die neuen. Das geht, bis du den Part, das Pattern oder die Seite wechselst.

![Zweite Seite LINES](docs/lib/euclid-lines.png)

**EDIT >** öffnet die zweite Seite, LINES:

| Zeile | Wirkung |
|---|---|
| LINE | acht eigene Acid-Lines: 1 bis 4 Tribe und Acidcore, 5 bis 8 Hard Acid. Bei 0 steht wieder, was vorher da war |
| MODE | LINE spielt sie wie geschrieben. EUCL nimmt nur ihre Töne und legt sie der Reihe nach auf den Rhythmus der ersten Seite |
| ROTATE | verschiebt die Line um Steps, bei EUCL den Ton, mit dem sie anfängt |
| SCALE | OFF spielt die Line wie geschrieben. MAJ, MIN, PHRY, HARM, DOR, BLUE und PENT rücken Töne, die nicht passen, auf den nächsten passenden |
| KEY | Grundton, wie auf der ersten Seite |
| BACK | ON holt die alten Steps zurück |

Slides und Accents klingen nach 303, wenn auf demselben Part WASP 303 läuft: Sie macht aus ihnen Glide und Betonung.

### WASP INFO

![Seite WASP INFO](docs/lib/info.png)

Im Menü WASP hinter EUCLID. EDIT < und > blättern. Auf PAGES wählt das Hauptrad die Zeile, nach MENU schaltet es sie. Auf den anderen Seiten wirkt es sofort.

| Seite | Was sie zeigt |
|---|---|
| TIME | je Seite die höchste Rechenzeit in Millisekunden (MS), ausgelassene Bilder (SKIP) und Abbrüche (STOP). Drehen fängt neu an zu messen. Alle Seiten zusammen haben 5 Millisekunden je Bild |
| PAGES | jede WASP-Seite einzeln oder alle: ON oder OFF. Eine abgeschaltete Seite rechnet nicht und gibt ihrem Part den eigenen Klang zurück. TAP halten und STOP macht dasselbe überall mit allen dreien, auch im Menü. Nutzt du TAP MOTION, ist das derselbe Griff: STOP bei gehaltenem TAP schaltet die Seiten aus, noch einmal wieder ein |
| LOG | die letzten vier Abbrüche: Seite, Fehler, Zeile. Bleibt auf der Karte |
| TEST | eine Stunde Dauertest: Die Electribe spielt, wechselt Patterns und dreht auf allen WASP-Seiten. **Vorher WRITE drücken und leise drehen**, ungespeicherte Änderungen gehen verloren. STOP beendet ihn |
| INFO | Version, Grundlagen und mit dem Rad nach rechts der Weg zu EXPORT ALL PATTERN: MENU drücken, dann liegen alle Patterns auf der Karte |

**Hilfe und Zurück:** Auf WASP 303, WASP KICK und EUCLID zeigt TAP, länger gehalten, was die Bedienung tut. Drehst du dabei am Hauptrad, ist die letzte Änderung weg. Auf NOTES, SLIDE und ACCENT gilt das auch für den letzten Druck auf ein Pad. Nach einem Wechsel von Part oder Pattern gibt es nichts zurückzunehmen. Korgs eigenes Rückgängig, SHIFT + EDIT<, wirkt erst wieder nach EXIT, WRITE ebenso.

### Zu den Filtern

Die neuen Filter sind echte Filtertypen (17 bis 25), keine Insert-Effekte. LPF, HPF und BPF gehen hinter Acid zu GABBER, TRIBE und FRENCH
weiter, dann zu OFF. Wechselst du dort die Taste, bleibt der Stil. Es sind Filter, die Korgs DSP schon hat, mit eigenem Regelweg für CUTOFF
und RESONANCE; der DSP-Code bleibt unberührt, und eine Zerre ist nicht eingebaut. Dafür ist der Insert-Effekt frei.

- **GABBER:** Bauart MS20 mit wenig Resonanz. Der Tiefpass macht nie ganz zu, die Kick bleibt dick.
- **TRIBE:** Bauart MG (LPF) und P5 (HPF, BPF), immer mit kräftiger Resonanz. Für rollende Bässe und lange Aufbauten.
- **FRENCH:** Bauart Acid mit schneidender Resonanz, greift höher, damit die schnelle Kick ihren Druck behält.

Abgestimmt nach Geschmack der Stile und noch nicht am Gerät gehört. Mit Hacktribe oder BLECHTRIBE geöffnet, wird aus diesen Typen der erste LPF.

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
- **Baukasten:** macht aus Korgs `SYSTEM.VSB` 2.02 im Browser Wasptribe und gibt die Datei nur heraus, wenn ihre Prüfsumme die der geprüften ist.
  Dazu Effekte und Modulationen: Kuhlers ganzer Katalog, unsere und die aus deiner Firmware, alle Werte änderbar, gespeichert als `e2sFx.all`
  für `KORG/wasptribe/Presets/`. Patcher, Formate, Prüfregeln und Katalog sind von BLECHTRIBE.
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

- Test am Gerät: Klang und Pegel der 25 Filter, WASP 303, Displaylicht
- Weitere Filtertypen direkt auf LPF, HPF und BPF: Korgs Firmware hat vier unbenutzte Filterarten

## Lizenz

AGPL-3.0, Herkunft der Teile in [NOTICE](NOTICE). Kein Produkt von Korg, Nutzung auf eigene Gefahr.

## Mehr von mir

[WASP CHOPPER](https://github.com/polo317-wav/wasp-chopper): Firmware für den M-VAVE FM-1, aktuell Version 1.0 (Beta). [Webseite mit Emulator](https://polo317-wav.github.io/wasp-chopper/emulator/).

Die Webseite nutzt die Schrift VT323 von Peter Hull (SIL OFL 1.1). Die Pixelschrift ist unsere eigene, gebaut aus `firmware/schrift.mjs` mit `tools/webfont.py`. Das Titelbild rechnet `emulator/src/titelbild/titelbild.py` aus dem Repo von [WASP CHOPPER](https://github.com/polo317-wav/wasp-chopper), von dort kommen auch `site/fenster.css`, `site/fenster.js` und die Symbole: Beide Seiten teilen sich das Aussehen.
