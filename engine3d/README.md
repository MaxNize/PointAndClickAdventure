# Das Kabinett der Kunststücke in 3D

Alle fünf Räume der Demo „Das Kabinett der Kunststücke“ als 3D-Szene, vier Säle an einer runden Halle. Engine und Demo werden unverändert benutzt.

| Befehl | Wirkung |
|---|---|
| `npm install` | Pakete laden (Node ab 22.18) |
| `npm run dev` | Das Spiel auf `http://127.0.0.1:5301/`, anderer Port mit der Umgebungsvariable `PORT` |
| `npm run spiel -- gesamt` | ein anderes Spiel als die Demo starten: `gesamt` (alles am Stück), `hauptspiel` (Prolog), `kapitel1` bis `kapitel3`, siehe [ein Ordner je Spiel](docs/vertrag/README.md#ein-ordner-je-spiel) |
| `npm run auslieferung` | den Prolog so bauen, wie er online steht, nach `dist/pages`. `npm run auslieferung:vorschau` startet ihn danach, siehe [Handbuch](docs/handbuch/02-spielen-und-pruefen.md#die-fertige-seite-ansehen) |
| `npm run spiel:figuren -- hauptspiel <figur …>` | Name, Tempo und Clips von Figuren in den Inhalt eines Spiels kopieren, ohne Figuren: vorhandene nachziehen |
| `npm run figurenraum` | alles bauen, was fehlt, und den Figurenraum öffnen, auch vom Wurzelordner aus. Für Creative: [Figur im Licht des Spiels ansehen](../docs/creative/guides/figur-im-licht-ansehen.md) |
| `npm run assets` | geänderte Assets aus `assets-src` nach `assets-out` bauen, siehe [docs/assets-bauen.md](docs/assets-bauen.md) |
| `npm run figur -- <ordner\|zip> [id …]` | gelieferte Figuren übernehmen, bauen und melden, was sich geändert hat, siehe [docs/figuren-import.md](docs/figuren-import.md) |
| `npm run sheet -- <asset>` | Kontaktblatt eines Assets neben dem Original-SVG, mit `--times` mehrere Augenblicke eines Clips |
| `npm run silhouette -- <figur>` | Umriss einer Figur gegen die drei Ansichten im SVG, siehe [docs/figuren-bauen.md](docs/figuren-bauen.md) |
| `npm run shot` | Bildschirmfotos, siehe [docs/bilder-und-messen.md](docs/bilder-und-messen.md) |
| `npm run series` | Bildfolge auf einem Blatt, um Bewegung zu beurteilen, siehe [docs/partikel-physik-klang.md](docs/partikel-physik-klang.md) |
| `npm run neu -- raum\|figur\|gegenstand <id>` | grauen, spielbaren Platzhalter anlegen, siehe [Gerüst](docs/handbuch/11-geruest.md) |
| `npm run licht` | indirektes Licht der Räume rechnen, nach `npm run assets`, siehe unten |
| `npm run bench` | GPU-Messung der Probeszene, siehe [docs/bilder-und-messen.md](docs/bilder-und-messen.md#leistung-messen) |
| `node tools/bench/hauptpass.mjs` | Teile des Hauptpasses einzeln abschalten, Bild vergleichen oder GPU-Zeit messen, siehe [docs/hauptpass.md](docs/hauptpass.md#was-der-hauptpass-überspringt) |
| `npm run vergleich` | Vorher-nachher-Bilder aller Räume, siehe [docs/bilder-und-messen.md](docs/bilder-und-messen.md#vergleichsbilder) |
| `npm run content3d` | `content3d/` neu ableiten, siehe [docs/inhalt-und-raeume.md](docs/inhalt-und-raeume.md) |
| `npm run e2e` | Kapitel mit echten Mausklicks durchspielen, siehe [docs/spiel.md](docs/spiel.md) |
| `npm run e2e:unterpfad` | den fertigen Build des Prologs unter seinem Unterpfad bis zum Ende spielen. Rot bei jeder fehlenden Datei. Mit `-- --ohne-bau` ohne neuen Build, mit `-- --loeschen vita.glb` als Gegenprobe |
| `npm run e2e:oberflaeche` | Bilder von Titel, Menü, Dialog, Saum, Inventar, Ansehen, Ton, Vergleich, Grafikmenü, Performance-Overlay und Hilfe, dazu Schildchen und Menüs in allen fünf Räumen, prüft Ränder, Schriftgröße, den Weg nur mit Tasten und dass kein Wasser durch Figuren scheint |
| `npm run e2e:figuren` | Lio läuft gerade, um Ecken, hält an und wendet. Rot, wenn ein aufgesetzter Fuß rutscht. `--shots <ordner>` speichert den Gang als Bildstreifen |
| `npm run e2e:schatten` | vergleicht das Bild mit Ruhekarten und mit ganz gezeichneten Schatten: Werkstatt, Presse, Türfahrt, Maschinenraum. `--backend webgl`, dazu die Tiefe jeder Schattenkarte. `--gegenprobe` muss rot werden |
| `npm run e2e:laden` | misst die Zeit bis zum Titel und bis alle Räume bereit sind, dazu den längsten Halt in den 12 s dahinter und wie schnell „Eintreten“ reagiert (beide unter 300 ms, auf ausgelastetem Rechner sind es mehr), dann ein Klick auf eine Tür, deren Saal noch lädt. Rot, wenn er zu früh zu sehen ist oder die Fahrt etwas neu übersetzt |
| `npm run e2e:tasche` | beginnt mit Gegenständen in der Tasche und klickt sofort auf „Eintreten“. Rot, wenn beim Eintreten ein Fach noch ohne Modell ist oder ein neuer Gegenstand länger als 6 s auf seins wartet. Anderes Spiel mit `GAME=kapitel1` und `--items`. Mit `--stand 113` statt `--items` lädt er den Spielstand nach so vielen Schritten des Lösungswegs und klickt auf „Fortsetzen“ |
| `npm run e2e:menue` | wartet im Hauptmenü, bis der nächste Raum gebaut ist und noch übersetzt, klickt „Neues Spiel“ und sieht die ganze Eröffnung an, rund 55 s. Rot, wenn darin noch ein Programm erst beim Zeichnen entsteht, denn jedes hält das Bild an. Rot auch, wenn beim Klick schon ein weiterer Raum bereit ist, dann sähe die Prüfung weniger. Mit `-- --adresse <url>` prüft es eine Seite, die schon läuft |
| `npm run e2e:stand` | speichert, schließt den Tab, öffnet neu und setzt fort, im Testspiel bis zum Ende. Dazu neues Spiel, beschädigte Stände, gesperrter und voller Speicher, Pausenmenü und drei Plätze. Mit `-- --spiel hauptspiel` vergleicht es Figuren, Bild und Helligkeit vor und nach dem Fortsetzen, mit `--fall pausenbilder --bilder <ordner>` dazu zeigt es jede Ansicht des Pausenmenüs |
| `npm run e2e:verlust` | nimmt dem Spiel die Grafikkarte weg, in WebGPU, WebGL2 und im Titel, dazu Figurenraum, Betrachter und Probeszene. Rot, wenn das Fenster mit „Neu laden“ fehlt oder beim Neuladen aufblitzt, oder wenn Bild und Ton weiterlaufen |
| `npm run e2e:effekte` | Bildstimmung: neutral bildgleich, ohne neue Programme, Klick trifft beim Schwanken. `-- --backend webgl` prüft WebGL2 |
| `npm run e2e:nachziehen` | schaltet Licht vor stehender Kamera. Rot, wenn FSR danach länger am alten Bild hängt als das unveränderte Paket oder im Stand nicht schärfer ist. Nur WebGPU |
| `npm run e2e:zeitspiel` | spielt beide [Zeitspiele](docs/spiel.md) der Demo nur mit der Maus, nur mit Tasten und ohne Zeitdruck |
| `npm run e2e:brett` | legt, dreht und bestätigt auf einem [Brett](../docs/architektur/asset-vertrag/brett.md), einmal mit der Maus und einmal nur mit Tasten |
| `npm run e2e:karte` | setzt auf einer [Karte zum Wegplanen](../docs/architektur/asset-vertrag/brett.md#karte-zum-wegplanen) Figuren ein und geht los, mit der Maus und nur mit Tasten |
| `npm run e2e:epilog` | zeigt einen [Epilog](docs/vertrag/schattenbild.md) auf der Bühne: Kamerafahrt, weiterschalten, überspringen |
| `npm run e2e:ziele` | misst in allen Räumen der Demo, mit `-- --spiel hauptspiel` in denen des Hauptspiels, wie groß jedes Klickziel im Bild ist, mit der Spielfigur links, mittig und rechts. Rot, wenn eines nicht zu treffen oder schmaler als 24 Punkte ist |
| `npm run check` | alle Prüfungen: Typen, Lint, Tests, Inhalt des Hauptspiels, `world3d/`, Assets, Figuren, Hauptpass, Klickregeln, Klangpegel. Einzeln: `npm run check -- tsc test`, ohne Browser und Grafikkarte: `npm run check -- --ohne-browser`. Was sich nicht geändert hat, rechnet er lokal nicht neu, siehe [docs/zwischenspeicher.md](docs/zwischenspeicher.md) |

**Alias:** `@engine` zeigt auf `src/engine`, `@content` und `@world` auf Inhalt und 3D-Daten des gewählten Spiels (`tools/lib/games.mjs`, Vorgabe `content3d` und `world3d`), in Vite, TypeScript und Node. In Node: `node --import ./tools/lib/alias.mjs datei.ts`.

**Prüfschritt einhängen:** eine Datei `tools/check/steps/<name>.mjs` anlegen, die `{ name, order, run({ root, strict }) }` exportiert, mit `browser: true`, wenn sie einen Browser braucht. `run` gibt `{ errors, warnings?, info? }` zurück. Vertrag und Beispiele stehen in `tools/check/run.mjs`. Mit `CHECK_STRICT=1` zählen Warnungen als Fehler.

## Dokumentation

Neu hier? [Die 3D-Engine auf einen Blick](docs/handbuch.md) zeigt, wie du das Spiel startest und was die Engine kann. Zum Arbeiten geht es im [Handbuch](docs/handbuch/README.md) weiter.

| Datei | Inhalt |
|---|---|
| [handbuch.md](docs/handbuch.md), [Teil 2](docs/handbuch-teil-2.md) | **Zuerst lesen:** Spiel starten, Funktionen mit Bildern, Aufbau, Grafikstufen, Glossar. Für das ganze Team |
| [handbuch/](docs/handbuch/README.md) | **Anleitungen zum Arbeiten:** Überblick und Begriffe, spielen und prüfen, Vorlagen liefern, einen Raum bauen, Gerüst |
| [vertrag/](docs/vertrag/README.md) | **Regeln für 3D-Inhalt** mit allen Fehlercodes: Raum, Asset, Material, Figur, Licht, Effekte, Kamera |
| [inhalt-und-raeume.md](docs/inhalt-und-raeume.md) | `content3d/` und `world3d/`: was erzeugt wird, was man ändert, wie Räume zusammengesetzt sind |
| [spiel.md](docs/spiel.md) | Aufbau von `src/`: Bühne, Figuren, Oberfläche, Klicktest |
| [assets-bauen.md](docs/assets-bauen.md) | ein Asset bauen, dazu [assets-stoff.md](docs/assets-stoff.md) und [assets-materialien.md](docs/assets-materialien.md) |
| [figuren-bauen.md](docs/figuren-bauen.md) | eine Figur bauen |
| [figurenraum.md](docs/figurenraum.md) | eine Figur im Licht des Spiels ansehen, drehen und ihre Bewegungen prüfen, für Creative |
| [figuren-import.md](docs/figuren-import.md) | eine fertig gelieferte Figur übernehmen |
| [schattenumrisse.md](docs/schattenumrisse.md) | Umrisse für Schattenbilder aus einem Figurenmodell rechnen |
| [figuren-neuer-stil.md](docs/figuren-neuer-stil.md) | eine Figur im neuen Stil bauen: Bausteine, Stofffamilien, Grenzen. Dazu `npm run figurenvorschau` und `npm run figurenbilder` |
| [licht-und-bild.md](docs/licht-und-bild.md) | Lampen und gebackenes Licht |
| [licht-lehrsaal.md](docs/licht-lehrsaal.md) | Licht im Lehrsaal, Läden und Verdunkeln |
| [licht-krankenfluegel.md](docs/licht-krankenfluegel.md) | Licht im Krankenflügel: Tag, eine wandernde Lampe, zugezogene Vorhänge |
| [licht-halle.md](docs/licht-halle.md) | Licht in der Halle: Tag, Abend und Mond, die Statue im Sonnenfleck |
| [licht-kellerfluegel.md](docs/licht-kellerfluegel.md) | Licht im Kellerflügel: ein Raum für alle Kreuzungen, Mond und Fackel |
| [licht-buero.md](docs/licht-buero.md) | Licht im Büro: Sonne über dem Pult, der Strich unter der Tür, Abend als Vorrat |
| [licht-anwesen.md](docs/licht-anwesen.md) | Licht im Salon: Gegenlicht vom Leuchter, blaue Ritzen neben dem Samt, gemalte Fassade |
| [licht-rampe.md](docs/licht-rampe.md) | Licht im Ausgang: eine Fackel, die Blendung, das Bild von draußen |
| [licht-versteck.md](docs/licht-versteck.md) | Licht im Versteck: eine Laterne hinter den Figuren, der Türspalt danach |
| [licht-tore.md](docs/licht-tore.md) | Licht an den Toren: Das Tor geht auf wie der Mond |
| [licht-korridor.md](docs/licht-korridor.md) | Licht im Korridor: Schichten, Aussicht und Buntglas in beiden Farbwelten |
| [licht-bibliothek.md](docs/licht-bibliothek.md) | Licht in der Bibliothek: Abglanz des Buchs, Seite, Gitter zum Magazin |
| [licht-festsaal.md](docs/licht-festsaal.md) | Licht im Festsaal: Namenslampen, Inseln aus Licht, Regen und Sommernacht |
| [licht-professorenzimmer.md](docs/licht-professorenzimmer.md) | Licht im Professorenzimmer, Regeln für alles, was dort dazukommt |
| [licht-platz.md](docs/licht-platz.md) | Licht am Platz am Incendium: Tag, Nacht, Mondfleck, gemaltes Licht |
| [licht-platz-abend.md](docs/licht-platz-abend.md) | Licht am Abendplatz: Gegenlicht, drei Zustände, Ansichten der Gespräche |
| [licht-vorplatz.md](docs/licht-vorplatz.md) | Licht am Vorplatz: Farben von Eröffnung und Abschied |
| [licht-zimmer.md](docs/licht-zimmer.md) | Licht im Zimmer: Schichten, Abend und Aussicht in beiden Farbwelten |
| [licht-saal.md](docs/licht-saal.md) | Licht im Prüfungssaal: Schichten, Himmel und Landschaft in beiden Farbwelten |
| [planetenwerk.md](docs/planetenwerk.md) | Planetenwerk im Lehrsaal: Getriebe, Bewegung, glimmende Kugeln, Schwanken |
| [vorfuehrtisch-und-kessel.md](docs/vorfuehrtisch-und-kessel.md) | Lehrsaal: Vorführtisch, Kessel mit Sud und Blasen, Gefäße der Rätsel K1-R02 und K1-R03 |
| [hoersaal-moebel.md](docs/hoersaal-moebel.md) | Bänke, Kreide und Handschrift, Seile zu den Läden |
| [grafikstufen.md](docs/grafikstufen.md) | Stufen und Güten, Startstufe, Speicher, Grafikmenü |
| [bildkette.md](docs/bildkette.md) | vom Hauptpass zum fertigen Bild, dazu [hauptpass.md](docs/hauptpass.md), [lichtbahnen.md](docs/lichtbahnen.md) und [kantenglaettung.md](docs/kantenglaettung.md) |
| [effekte.md](docs/effekte.md) | Bildstimmung, Verwandlung, Hitzeflimmern, dazu [fluessigkeit.md](docs/fluessigkeit.md) |
| [partikel-physik-klang.md](docs/partikel-physik-klang.md) | Funken, Dampf, Feuerwerk, Physik der Werkstatt, Klänge |
| [kamera.md](docs/kamera.md) | Regie, Dialogkamera, Auffaltung |
| [nahe-ansicht.md](docs/nahe-ansicht.md) | Wie die Folgekamera zeitweise dicht an etwas heranfährt |
| [szene-bauen.md](docs/szene-bauen.md) | eine Szene aus Textdateien bauen, mit Beispiel, auch für Creative |
| [eroeffnung.md](docs/eroeffnung.md) | Eröffnung des Hauptspiels: Fahrt, Titel, Kulisse, Aufnahme |
| [hauptmenue.md](docs/hauptmenue.md) | Hauptmenü von Hauptspiel und Kapitel 1: Ablauf, Licht, Punkte, Ton |
| [ladebildschirm.md](docs/ladebildschirm.md) | Laden von Hauptspiel und Kapitel 1: Ablauf, Bilder aufnehmen, ohne Welt ansehen |
| [raeume.md](docs/raeume.md) | wann Räume laden und gehen, Warten vor der Tür |
| [zwischenspeicher.md](docs/zwischenspeicher.md) | was Bau und Prüfung lokal überspringen, gemeinsamer Vorrat, abschalten |
| [bilder-und-messen.md](docs/bilder-und-messen.md) | Bildschirmfotos, Vergleichsbilder, Leistung messen |

## Gebackenes Licht (`tools/licht`, `src/render/baked`)

`npm run licht` rechnet für jeden Raum der Demo mit `look`, was über Flächen kommt: Grundlicht mit Verdeckung, Abpraller, weiche Schatten. Ohne Browser und Grafik, Werkstatt rund vier Minuten, mit `--entwurf` eine. Ergebnis: `assets-out/licht/<raum>.{json,bin}`, in Git LFS. Nach `npm run assets` und nach Änderungen an Lampen neu laufen lassen.

Ohne Datei gilt das Licht von vorher, `licht=alt` in der Adresse schaltet auch mit Datei dorthin zurück. Aufbau, Lampen, Einregeln und Vergleichsbilder: [docs/licht-und-bild.md](docs/licht-und-bild.md).
