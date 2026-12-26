# Asset-Briefing: Gegenstände

> **Abgeglichen:** Arten, Höchstmengen, viewBoxen, Anker und Platzierungen stimmen mit `demo/items/*/item.json`, den SVGs und den `room.json` überein. Formen, Maße und Farben stimmen mit den überarbeiteten `world.svg` und `icon.svg` überein.

Teil des [Asset-Briefings der Demo](briefing-uebersicht.md). Regeln und Fehlercodes: [Asset-Vertrag: Gegenstand](../architektur/asset-vertrag/gegenstand.md).

## Überblick

| Gegenstand | Art | Dateien | im Raum | Rolle |
|---|---|---|---|---|
| `siegel` | Quest, bis 4 | `world.svg`, `icon.svg` | Galerie (960,640) | vier Stück öffnen das Große Tor |
| `oelkanne` | Quest, 1 | `world.svg`, `icon.svg` | Werkstatt (560,935) | ölt das Zahnrad, Hubert will sie zurück |
| `zahnrad` | Quest, bis 3 | `icon.svg` | – | kommt aus dem Spender |
| `zahnrad-geoelt` | Quest, 1 | `icon.svg` | – | entsteht aus Zahnrad und Ölkanne, repariert die Presse |
| `funkenpulver` | Alchemie | `icon.svg` | – | aus dem Fass, macht das Finale zum großen Feuerwerk |
| `splitter` | Splitter, bis 2 | `icon.svg` | – | liegt am Kessel im Maschinenraum, steht in einem eigenen Feld statt im Inventar |

- **Im Raum** zeichnet die Engine `world.svg` am Fußpunkt der Platzierung und verkleinert sie mit der Tiefe. 1 Einheit der viewBox ist 1 Raumeinheit bei Skalierung 1.
- **Im Inventar** zeigt sie `icon.svg` in einem Feld mit Grund `#3b2620`, etwa 60 bis 90 Pixel groß. Die Anzahl ab 2 steht unten rechts im Feld.
- **Questgegenstände** haben eine eigene, unverwechselbare Form, nie ein Glasgefäß. **Alchemiegegenstände** sind Glasgefäße mit leuchtendem Inhalt.
- **Farben:** Grundfarben aus der [Palette](../creative/guides/artstyle.md#palette). Außerhalb der Palette nur hellere und dunklere Stufen dieser Grundfarben zum Schattieren und für Glanz. Die Töne stehen im Block des Gegenstands.

## Siegel-Motiv

Das Siegel erscheint achtmal: `world.svg`, `icon.svg`, vier Mulden der Foyer-Tafel, Schacht und Schautafel im Maschinenraum. Ein kleines Wandbild in der Galerie zeigt es vereinfacht. Überall gilt derselbe Kern:

- runde Wachsscheibe mit 16 Wellenbögen am Rand, Wachs `#ff6a5a`, oben heller, Kante dunkler
- darin ein goldenes Medaillon `#ffcf6b`, Radius etwa halb so groß wie der Wellenrand, umgeben von einem dunkelroten Ring
- auf dem Medaillon ein fünfzackiger Stern in Kupfer `#c9824a`, eine Spitze nach oben, Spitzenradius etwa 0,77 des Medaillons

Zwei schräg nach außen fallende Bandenden mit Schwalbenschwanz-Kerbe haben nur das Icon und die vier Siegel der Foyer-Tafel (dort das Icon auf 0,383 verkleinert, Bänder bis y 295). `world.svg` trägt statt der Bänder eine Halterschale, Schacht und Schautafel im Maschinenraum zeigen die Scheibe ohne Bänder.

## Gemeinsame Blöcke

Block „Gegenstand im Raum“ für jede `world.svg`, nach dem Block des Gegenstands:

```
Technische Vorgaben Gegenstand im Raum (verbindlich):
- Gib genau eine SVG-Datei aus, mit genau der viewBox aus dem Block des Gegenstands.
  1 Einheit der viewBox ist 1 Raumeinheit. Die Engine verkleinert den Gegenstand nach Tiefe.
- Der Gegenstand steht mittig, seine Standfläche liegt auf der Unterkante der viewBox.
- Alles bleibt innerhalb der viewBox, auch der Schein.
- Als letztes Element genau ein Anker mit den Werten aus dem Block:
  <circle data-part="anchor" cx="…" cy="…" r="1" fill="none"/>
- Kein weiteres data-part, kein transform an Gruppen.
- Körper als Silhouette wie Möbel im Raum (#3a242b, Lichtkante #d98a62, Breite 1.6, oben),
  dazu mindestens eine Leuchtfarbe und ein weicher Schein über radialGradient in <defs>. Ausnahmen nennt der Block des Gegenstands.
- Kein Hintergrund, kein Boden.
- Verwende keine <style>-, <text>-, <image>-, <script>- oder <foreignObject>-Elemente.
- Setze Farben nur als Attribute (fill, stroke) oder im style-Attribut des Elements.
- Keine on*-Attribute. href nur auf eine id in derselben Datei (#name).
- IDs nur aus Kleinbuchstaben, Ziffern und Bindestrich, jede ID nur einmal.
```

Block „Inventar-Icon“ für jede `icon.svg`, nach dem Block des Gegenstands:

```
Technische Vorgaben Inventar-Icon (verbindlich):
- Gib genau eine SVG-Datei aus: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">.
  Die viewBox ist exakt diese.
- Gegenstand mittig, etwa 8 Einheiten Rand: alles innerhalb x 8–120, y 8–120.
- Dieselbe Form wie der Gegenstand im Raum, aber farbig und hell genug für den Inventar-Grund #3b2620. Abweichungen nennt der Block des Gegenstands.
- Kein Hintergrund, keine Fläche über die ganze viewBox, keine Zahl. Die Anzahl blendet das Spiel unten rechts ein.
- Bei 60 Pixeln noch lesbar: wenige große Formen, klare Kante.
- Kein data-part, kein transform an Gruppen.
- Verwende keine <style>-, <text>-, <image>-, <script>- oder <foreignObject>-Elemente.
- Setze Farben nur als Attribute (fill, stroke) oder im style-Attribut des Elements.
- Keine on*-Attribute. href nur auf eine id in derselben Datei (#name).
- IDs nur aus Kleinbuchstaben, Ziffern und Bindestrich, jede ID nur einmal.
```

## Siegel

Zielpfade: `demo/items/siegel/world.svg`, `demo/items/siegel/icon.svg`. Zwei Anfragen: Block „Siegel“, dann „Siegel im Raum“ oder „Siegel als Icon“.

```
Das Siegel: ein Siegel aus Wachs und Messing. Vier davon öffnen das Große Tor, sagt man. Man ist meistens Frau Kolben.
Siegel-Motiv: runde Wachsscheibe mit 16 Wellenbögen am Rand, Wachs #ff6a5a, oben heller, Kante dunkler,
darin ein goldenes Medaillon #ffcf6b (Radius etwa halb so groß wie der Wellenrand) in einem dunkelroten Ring,
darauf ein fünfzackiger Stern in Kupfer #c9824a, eine Spitze nach oben.
Schattier- und Glanztöne außerhalb der Palette: Wachs hell #ff8d7e #ff9384 #ff8f80 #ef7a68 #ffd2c8;
Wachs dunkel #e0705e #d8503f #d84a3e #c8443a #b83c33 #b83a32 #a8362e #9e3029 #8e2c26 #7e2420 #6a1e1a; Gold #fff2c4 #d49a3a #a8702e; Kupfer #e6a672 #a3622f #8a5530 #7a4524.
```

```
Siegel im Raum: Das Siegel steht aufrecht in einer Halterschale auf einem kleinen Sockel und glüht golden. Licht von oben.
Es liegt im Lichtkegel der Galerie und erscheint dort nur etwa 38 Einheiten hoch: große Formen, starker Schein, keine feinen Details. Keine Bandenden.
Ausnahme vom Block „Gegenstand im Raum“: Die Scheibe ist farbiges Wachs, nur Schale, Ständer und Sockel sind Silhouette.
viewBox "0 0 80 80". Alle Kreise um (40,36):
- Schein: Kreis Radius 35, #ffcf6b von 95 % auf 0.
- Scheibe: 16 Bögen mit Radius 5,5, Täler auf Radius 25,4, Bogenscheitel auf Radius 28. Wachs als Verlauf #ff8d7e → #ff6a5a → #c8443a, Kante 1,6 breit als Verlauf von #ffe2a6 oben über #e0705e zu #8e2c26 unten.
- Ring #a8362e Radius 16, Breite 1,6. Medaillon #ffcf6b flach, Radius 14,6, Glanzbogen #fff2c4 oben links.
- Stern: Spitzen auf Radius 11,4, innere Ecken auf 4,6, #c9824a, Kontur #8a5530 Breite 1.
- Halterschale #3a242b vor dem unteren Scheibenrand: Ringstück zwischen Radius 24 und 29,6, Enden bei x 21 und 59 (y 55–59), tiefster Punkt y 65,6, Lichtkante #d98a62 Breite 1,2 am inneren Rand.
- Ständer #33202a: Trapez von x 35–45 bei y 62 auf x 33,5–46,5 bei y 70,5.
- Sockel #3a242b: Trapez von x 27–53 bei y 70 auf x 24,5–55,5 bei y 79, Lichtkante oben, Fuge #6a3e42 bei y 75, Kupferplakette #c9824a x 36–44, y 72,2–74,2.
Anker: <circle data-part="anchor" cx="40" cy="79" r="1" fill="none"/>
```

```
Siegel als Icon: dieselbe Scheibe groß und mittig, ohne Halterschale und Sockel, dafür zwei Bandenden. Licht von oben links. Alle Kreise um (64,54):
- Scheibe: 16 Bögen mit Radius 8,1, Täler auf Radius 38,6, Bogenscheitel auf Radius 43. Wachs als Verlauf #ff9384 → #ff6a5a → #d84a3e → #b83a32, Kante 2 breit von #c8443a zu #7e2420. Glanzbogen #ffd2c8 oben links.
- Ringe: fein #c8443a Radius 28,8, Wulst #ff8f80 Radius 26,5 (Breite 3,5), dunkel #9e3029 Radius 23,6.
- Medaillon Radius 22, Verlauf #fff2c4 → #ffcf6b → #d49a3a, Kante #a8702e, feiner Ring #fff2c4 Radius 19,4.
- Stern: Spitzen auf Radius 17, innere Ecken auf 6,9, #c9824a, Facetten hell #e6a672 (oben links) und dunkel #a3622f (unten rechts), Kontur #7a4524.
- Bandenden hinter der Scheibe: oben unter dem Rand bei x 49,5–62,5 und 65,5–78,5 (y 81–87), schräg nach außen bis y 116,6, Kerbe unten, äußere Spitzen bei x 37,5 und 90,5.
  Links heller (#7e2420 → #c8443a → #d8503f), rechts dunkler (#6a1e1a → #a8362e → #b83c33), je ein Glanzstrich.
```

## Ölkanne

Zielpfade: `demo/items/oelkanne/world.svg`, `demo/items/oelkanne/icon.svg`. Zwei Anfragen: Block „Ölkanne“, dann „Ölkanne im Raum“ oder „Ölkanne als Icon“.

```
Huberts Ölkanne: eine Ölkanne mit Schnabel und Vergangenheit. Kupfer, verbeult, geliebt.
Bauchiger Körper, oben schmale Schulter, unten breit und gerundet, eine Beule rechts in der Flanke. Breites Kupferband um den Bauch, flache Fußplatte.
Langer dünner Schnabel von rechts oben am Körper schräg nach rechts oben, mit Kragen am Ansatz, an der Spitze hängt ein goldener Tropfen #ffcf6b.
Bügelgriff links als C-Bogen von der Schulter bis unten. Halsring, darauf ein geriffelter Schraubdeckel mit runder Kuppe und kleinem Knauf.
Unten über dem Fuß eingeritzt „HUBERT. FINGER WEG.“, nur angedeutet als Kratzlinien.
Schattier- und Glanztöne außerhalb der Palette: Kupfer hell #e3a06a #f0b880 #f3c08e #ffd9b0 #ffe6c4 #fff0d8; Kupfer dunkel #b06e3e #a86638 #9a5e34 #8a5530 #7a4726 #6e4224 #5e381e; Eisen #e2e7ed #8a929e #6b727d #555c66; Tropfen #fff6dc #b07a2a; Glanz #ffffff.
```

```
Ölkanne im Raum: dieselbe Form wie das Icon, etwa 0,72-fach, als Silhouette #3a242b, Lichtkante #d98a62 oben,
Kupferband #c9824a und goldener Tropfen mit eigenem Schein. Keine Kratzlinien. viewBox "0 0 90 110". In der Werkstatt erscheint die Kanne etwa 0,88-fach.
- Schein: Ellipse um (46,72), Radien 43 und 37, #e3a06a 75 % → #c9824a → 0.
- Körper x 20,5–69,5 (breiteste Stelle y 92), Schulter x 34,9–55,1 bei y 65,1, Boden x 29–61 bei y 105,4. Beule rechts y 83–88. Nebenkante #b5665a unten links.
- Kupferband #c9824a, gewölbt, y 90–98,6, Oberkante #e3a06a. Fußplatte #33202a x 24,1–65,9, y 104,7–109, Oberkante #b5665a. Standfläche y 109.
- Halsring #33202a x 35,6–54,4, y 60–65,1. Deckel #33202a x 37,8–52,2, Kuppe bei y 46,4, fünf Rillen #6a3e42. Knauf x 42,1–47,9, y 42,8–46,7.
- Griff: Strich Breite 5,2 von (32,70) nach links bis x 14,5 und zurück zu (24,100), Lichtkante darüber.
- Schnabel vom Körper (59–65, y 69–76) bis zur Spitze bei (84,35), Kragen #c9824a am Ansatz. Tropfen #ffcf6b x 81–88,2, y 37,7–47,8, Schein Radius 5.
Anker: <circle data-part="anchor" cx="45" cy="109" r="1" fill="none"/>
```

```
Ölkanne als Icon: Kupfer mit Glanzstreifen, Licht von oben links. Kontur #6e4224 Breite 2.
- Körper als Verlauf #8a5530 → #c9824a → #e3a06a → #c9824a → #7a4726, x 22–90, Schulter bei y 57, Boden y 113. Glanzstreifen #ffe6c4 und #fff0d8 links, Beule rechts bei y 81–89.
- Band #a86638 y 92–103,5 mit vier Nieten #f0b880. Fußplatte #8a5530 x 27–85, y 112–118, Kante #5e381e. Kratzlinien #f3c08e, 50 %, x 38–74, y 105–108,5.
- Halsring #9a5e34 x 43–69, y 50–57. Schraubdeckel in Eisen #b8c0cc (Verlauf #8a929e → #e2e7ed → #b8c0cc → #6b727d), x 46–66, Kuppe bei y 31, Rillen #6b727d, Kante #555c66, Glanz #ffffff. Knauf x 52–60, y 26–31,5.
- Griff: Strich #6e4224 Breite 9, darüber #b06e3e Breite 5,5, Glanz #f0b880, von (38,63) bis x 13,5 und zu (27,104).
- Schnabel als Verlauf #9a5e34 → #e3a06a → #c9824a bis zur Spitze bei (110,15), Glanz #ffd9b0, Kragen #9a5e34. Tropfen #ffcf6b x 106–116, y 19–33, Kante #b07a2a, Glanz #fff6dc.
```

## Zahnrad und geöltes Zahnrad

Zielpfade: `demo/items/zahnrad/icon.svg`, `demo/items/zahnrad-geoelt/icon.svg`. Beide nur als Icon. Zwei Anfragen, für das geölte Zahnrad das fertige Zahnrad-Icon anhängen.

```
Zahnrad: ein Zahnrad aus dem Spender. Trocken wie ein Museumsvortrag am Montagmorgen.
Eisen #b8c0cc, matt, zwölf breite Zähne, Loch in der Mitte, ein feiner Ring auf der Fläche.
Ein winziges Staubwölkchen am Zahn oben rechts, ein paar Staubpunkte auf der Fläche. Kein Glanz.
Mitte (64,62): Zahnspitzen auf Radius 48, Zahnfuß auf 38, ein Zahn genau oben, Loch Radius 13, Ring #7f8792 Radius 27 mit hellem Begleitring #d3d9e0. Eisen als Verlauf #c8cfd8 → #b8c0cc → #959daa, Kontur #5d646e.
Schattier- und Glanztöne außerhalb der Palette: Eisen #c8cfd8 #d3d9e0 #c9cfd7 #959daa #7f8792 #5d646e; Staub #f2ebe0 #ddd2c2 #a89c8c #7d7468.
```

```
Geöltes Zahnrad: dasselbe Zahnrad wie im angehängten Icon, gleicher Umriss, gleiche Zähne, gleiche Lage.
Jetzt glänzt es: poliertes Eisen (Verlauf #f6f8fb → #c3cbd6 → #8790a0 → #c9d0da → #a2abb8), goldbraune Kontur #8a6a32,
ein goldener Ölfilm unten rechts, weiße Glanzbögen oben links, zwei weiße Funkelsterne, ringförmiger goldener Schein #ffcf6b Radius 54 dahinter,
ein Öltropfen #ffcf6b unten rechts mit Öllauf #e8b04a. Kein Staub. Man soll auf einen Blick sehen: das gleiche Ding, nur besser gelaunt.
Schattier- und Glanztöne außerhalb der Palette: Eisen poliert #f6f8fb #c3cbd6 #c9d0da #a2abb8 #8790a0 #7a8392; Öl und Gold #fff2c4 #fff6dc #e8b04a #b07a2a #8a6a32 #6b5a3a; Glanz #ffffff.
```

## Funkenpulver

Zielpfad: `demo/items/funkenpulver/icon.svg`. Nur als Icon.

```
Funkenpulver: ein Glas voll Funkenpulver. Etikett: „Nur fürs große Feuerwerk. Nicht schütteln. Wirklich nicht.“
Alchemiegegenstand, also ein Glasgefäß: Einmachglas mit geriffeltem Kupferdeckel.
Glas #bfe9f5 halbtransparent, Kante #d8f6ff, Glanzstriche #ffffff. Darin Pulver von #ffd84a oben bis #ff8a2a unten, das glüht:
heller Kern #fff6c0, wellige Oberfläche, Glitzer #fff8e0, oranger Schein #ff9a4f um das Glas. Ein helles Etikett mit kleiner Flamme #ff8a2a und zwei angedeuteten Zeilen als Pfad.
Über dem Deckel springen Funken heraus: zwei Sternfunken #ffd84a mit Kante #ff8a2a, zwei Punkte, kurze Funkenspuren #ff9a4f.
- Glas x 31–97, y 50–118, Hals x 42–86, y 43–50. Deckel x 39–89, y 27–42, Verlauf #e3a06a → #c9824a → #8a5530. Etikett x 42–86, y 86–105, Verlauf #d9c8a8 → #f6ecd8 → #cbb894, Kante #a88a5c, Zeilen #a8653a.
Schattier- und Glanztöne außerhalb der Palette: Glut #fff6c0 #fff3a8; Kupferdeckel #f6d0a6 #e3a06a #8a5530 #6e4224; Etikett #d9c8a8 #cbb894 #a88a5c #a8653a; Glanz #ffffff.
```

## Abnahme-Checkliste

- [ ] `npm run validate:demo` (oder `node tools/content/validate.mjs demo`): 0 Fehler, auch kein `item.anchor-missing`, `item.icon-missing`, `svg.viewbox`.
- [ ] `siegel/world.svg` mit viewBox `0 0 80 80` und Anker (40,79), `oelkanne/world.svg` mit `0 0 90 110` und Anker (45,109).
- [ ] Alle Icons mit viewBox `0 0 128 128`, ohne Hintergrund, Inhalt innerhalb 8–120.
- [ ] Im Spiel: Siegel in der Galerie steht auf dem Boden und ist im Lichtkegel klar zu finden.
- [ ] Im Spiel: Ölkanne in der Werkstatt steht mit dem Boden auf dem Boden, nicht darüber oder darin.
- [ ] Im Inventar: jedes Icon auf `#3b2620` gut lesbar, die Anzahl unten rechts verdeckt nichts Wichtiges.
- [ ] Zahnrad und geöltes Zahnrad haben denselben Umriss.
- [ ] Siegel-Icon, Siegel im Raum, Siegel in den Foyer-Mulden, im Schacht und auf der Schautafel zeigen dasselbe Motiv. Bandenden nur im Icon und in den Foyer-Mulden.
- [ ] Farben außerhalb der Palette nur aus der Liste im Block des Gegenstands.

## So übergibst du das an Claude Design

1. Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil) kopieren.
2. Block des Gegenstands von oben darunter kopieren, bei Siegel und Ölkanne dazu den Block „im Raum“ oder „als Icon“.
3. Für `world.svg` den Block „Gegenstand im Raum“, für `icon.svg` den Block „Inventar-Icon“ darunter kopieren.
4. Die aktuelle Datei vom Zielpfad als Lageplan anhängen.
5. Ergebnis zurück an den Zielpfad, `item.json` bleibt.

Eine Datei je Anfrage, sieben Anfragen. Reihenfolge: Siegel im Raum, Siegel-Icon, Ölkanne im Raum, Ölkanne-Icon, Zahnrad, geöltes Zahnrad, Funkenpulver.
