# Briefing Raum: buehne „Bühne der Erzählung“

Teil des [Asset-Briefings der Demo](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/buehne/room.svg`. Abgeglichen mit `demo/rooms/buehne/room.json` und `room.svg`. Die [Raumdaten](#raumdaten) unten sind die Referenz für Lage, Logik und Zustände.

## Rolle in der Demo

- Zeigt Dialog, Zwischensequenz, Sprechtext und Figurenanimation.
- Kolben spielt ein Theaterstück: Der Vorhang geht auf, sie tritt auf die Bühne, verbeugt sich, Lio klatscht.
- Auf der Bühne ist Kolben bis etwa zur Hüfte von der Brüstung verdeckt. Das zeigt die Zeichenreihenfolge auf zwei Höhen.
- Vorhang und Scheinwerfer sind Schalter, die der Spieler selbst bedient.

## Block „Bühne“

```
Bühne der Erzählung: ein kleines Museumstheater mit Lampenfieber, Samt und Pappe.
Blick aus dem Zuschauerraum auf die Bühne. Lichtquelle ist die Bühnenöffnung selbst,
dort glüht die Saalwand am hellsten.
Ein Portalrahmen mit Kupferkante und Schabracke umschließt die Bühnenöffnung. Oben in der Mitte
zwei Theatermasken, eine golden, eine kupfern. Darunter hängt eine Wimpelgirlande zwischen zwei Rosetten.
Im Portal ein schwerer Vorhang in dunklem Samt mit goldener Fransenkante #ffcf6b.
Geschlossen füllt er die Öffnung, geöffnet ist er zu beiden Seiten schmal gerafft:
oben schmale Bahnen, an der Raffkordel mit Quaste eingeschnürt, unten wieder etwas breiter.
Dahinter die Kulisse vor gemaltem Abendhimmel: gemalte Hügel mit einer kleinen Pappburg, ein Pappbaum,
eine Pappwolke, Pappsterne und ein Pappmond an sichtbaren Schnüren, Gold #ffcf6b und Mondlicht #fff8e0.
Man sieht, dass alles Pappe ist, und das ist der Witz.
Der Bühnenboden aus Dielen liegt erhöht. Links und rechts führen Seitenstufen hinunter in den Zuschauerraum.
Die Vorderkante der Bühne ist eine hohe Brüstung mit acht kleinen Rampenlichtern unter Blechhauben.
In ihrer Mitte der Souffleurkasten, eine runde Haube. Darin liegt ein aufgeschlagenes Textbuch,
darüber schauen zwei grüne Augen #7dffb0 und blinzeln: Das ist der Validator, er liest nur mit.
Oben rechts an einer Traverse hängt ein Scheinwerfer, die Linse zeigt auf die linke Bühnenhälfte.
Eingeschaltet wirft er einen hellen, weichen Lichtkegel mit niedriger Deckkraft. Wo er auftrifft, liegt
ein warmer Lichtkreis mit klarer, etwas hellerer Kante (#ffe2a6 über #ffcf6b und #f29a5e zum Rand #ffcf6b).
Auf dem geschlossenen Vorhang wirkt er wie der Auftreffpunkt des Kegels, bei offenem Vorhang als warmer Hof hinter Kolben.
Im Zuschauerraum steht eine Reihe aus zehn Klappstühlen von hinten: runde Lehne mit Lichtkante, Querstrebe, schmale Beine.
Auf einer Lehne liegt ein vergessener Zylinder.
Links die Tür zum Foyer als Rundbogen. Darüber ein Notausgangsschild als grünes Feld #7dffb0 mit dunklem
Laufmännchen und Pfeil, darüber an der Wand ein Plakat: eine Maske in geschweiften Klammern,
„Ein Stück in zwei Dateiformaten“. Rechts an der Wand das Museumsschild.
Vorn links und rechts rahmen Logenvorhänge das Bild, oben breit, an der Raffkordel mit Quaste eingeschnürt.

Technische Vorgaben Raum buehne (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-buehnenrand,
  layer-mid-stuhlreihe, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Saalwand, hellster Punkt um (960,380).
  Bühnenrückwand x 600–1320, y 180–575 mit Himmelsverlauf, drei gemalte Hügelreihen ab y 451.
  Pappburg #9a4e44 auf der hinteren Hügelreihe x 1024–1086, y 428–468, Fähnchen #c9824a bis y 416,
  Fenster #ffcf6b bei (1056,445). Pappbaum x 1150–1284, y 372–575 mit Stütze nach (1290,575).
  Pappwolke #d98a62 x 640–772, y 374–424 an zwei Schnüren bei x 676 und 736. Burg, Baum, Wolke sind feste Grafik.
  Teil kulisse-sterne: acht Pappsterne an Schnüren von der Oberkante y 180, Schnüre bei x 708, 790, 860, 930,
  1000, 1072, 1134, 1172, der letzte Stern links neben dem Mond. Mit Schein innerhalb x 681–1195, y 180–366.
  Teil kulisse-mond: Pappmond als Sichel um (1230,262), Radius etwa 40, mit Schein, an einer Schnur ab (1230,180).
  Drehpunkt (1230,180), der Mond pendelt an seiner Schnur.
  Bühnenboden: Trapez (440,690) (600,570) (1320,570) (1480,690), Dielen.
  Seitenstufen x 440–560 und x 1360–1480, y 690–800.
  Teil vorhang-zu: geschlossener Vorhang, füllt die Portalöffnung x 520–1400, y 170–604.
  Teil vorhang-offen: derselbe Vorhang gerafft, nur in x 520–652 und x 1272–1400, y 170–600.
  Oben bis x 652 bzw. ab x 1272, an der Raffkordel (y 408 bzw. 402) eingeschnürt auf x 600 bzw. 1322,
  unten bis etwa x 645 bzw. ab 1275. Quasten bei (606,410) und (1314,404).
  Bei offenem Vorhang bleibt x 652–1272 frei, damit man die Bühne und die Kulisse sieht.
  Portalrahmen x 470–1450, y 120–600 mit Öffnung x 520–1400, y 170–600, Schabracke y 170–222.
  Masken in einem Oval um (960,122). Der Rahmen deckt die Vorhangränder.
  Teil girlande: Wimpelgirlande von (520,150) nach (1400,150), Schnur in der Mitte bis y 215, Wimpel bis y 245.
  Drehpunkt (960,170). Die Rosetten an den Enden, Radius 13, sind feste Grafik.
  Traverse x 1440–1740, y 64–84, Scheinwerfergehäuse schräg zur Bühne gedreht, genau in x 1500–1600, y 80–200,
  Linse bei (1528,158), Kabel im Bogen zur Traverse bei x 1684.
  Teil spot: drei Lichtkegel übereinander von der Linse (1528,158) zum Lichtkreis, das ergibt die weiche Kante,
  Verlauf #fff8e0 15 % → #ffe2a6 10 % → 0. Deckkraft der Kegel zusammen höchstens 40 %.
  Lichtkreis als Ellipse um (770,500), rx 150, ry 156, Verlauf buehne-lichtkreis: Mitte #ffe2a6 34 %,
  über #ffcf6b 27 % und #f29a5e 28 % zum helleren Rand #ffcf6b 34 % bei 89 % Radius, dann schneller Abfall auf 0.
  Deckkraft des Lichtkreises höchstens 34 %. Lichtfleck auf dem Bühnenboden um (780,566), rx 160, ry 16,
  Staubkörnchen #fff8e0 im Kegel, leuchtende Linse mit Schein Radius 34. Innerhalb x 620–1562, y 124–656.
  Foyertür als Rundbogen genau auf der Form von hotspot-tuer-foyer (x 200–340, Scheitel y 530),
  Öffnung dunkel, Schwelle y 802. Notausgangsschild als grünes Feld x 236–304, y 456–484, #7dffb0,
  Ecken gerundet, helle Kante, Laufmännchen und Pfeil nach rechts in #2a181d, Schein Radius 56 um (270,470).
  Plakat x 226–314, y 246–358: Rahmen #33202a, Feld #6a3e42, Maske und geschweifte Klammern in #e8a16a.
  Museumsschild genau auf x 1600–1680, y 440–520.
  Zuschauerboden ab y 800, Lichtfleck auf der Bühne.
- layer-mid-buehnenrand (Basislinie 700): Brüstung x 560–1360, Oberkante genau bei y 568,
  Handlauf x 554–1366, y 568–584, Knäufe #c9824a bei (559,576) und (1361,576), Vorderwand bis y 790.
  Acht Blechhauben auf der Oberkante.
  Teil rampenlicht: acht Lampen in #ffd84a mit Schein unter den Hauben, Mitten bei
  x 620, 700, 780, 860, 1060, 1140, 1220, 1300, y 565. Innerhalb x 574–1346, y 534–586.
  Souffleurkasten: Haube x 880–1040, Scheitel etwa y 561, Fuß y 692, dunkle Öffnung x 906–1014, Scheitel y 586.
  Darin ein aufgeschlagenes Textbuch x 928–992, y 670–690, #6a3e42 mit Kante #b5665a, grün angeleuchtet.
  Teil souffleur-augen: zwei grüne Augen bei (950,632) und (972,632), je 8 × 10, mit Schein.
  Drehpunkt (961,632), das Teil wird zum Blinzeln senkrecht gestaucht.
  Die Brüstung füllt das Loch (560,690) (890,690) (890,640) (1030,640) (1030,690) (1360,690) (1360,790) (560,790).
- layer-mid-stuhlreihe (Basislinie 960): zehn Klappstühle x 556–1362, y 848–955, je 68 breit im Abstand 82,
  Lehne #2e1c22 mit Lichtkante, Querstrebe y 927–932, Beine bis y 955.
  Füße genau auf dem Loch (560,900) (1360,900) (1372,955) (548,955).
  Zylinder leicht gekippt auf der Lehne des achten Stuhls, x 1136–1196, y 818–860, Hutband #c9824a.
- layer-foreground: Logenvorhänge in voller Höhe, oben x 0–190 und x 1730–1920, an der Raffkordel
  (y 540 bzw. 532) eingeschnürt auf x 118 bzw. 1803, unten bis x 156 bzw. ab x 1764.
  Raffkordel #c9824a mit Quaste bei (126,544) und (1794,536). Danach die Vignette.
- Begehbare Fläche, freier Boden: (600,570) (1320,570) (1480,690) (1480,800) (1820,800)
  (1900,1060) (20,1060) (100,800) (440,800) (440,690), ohne die zwei Löcher.
- Zulässige Schattier- und Glanztöne außerhalb der Palette: Samt #5a2530 und #8e2c26 (Vorhangfalten,
  Schabracke), dunkles Kupfer #8a5530 (Linien an Quasten und Rosetten), Glanzkante #d6ffe6
  am Notausgangsschild, Vignette #000000 (außen 25 %).
- Teile, genau diese 8: kulisse-sterne, kulisse-mond, vorhang-zu, vorhang-offen, girlande, spot,
  rampenlicht, souffleur-augen.
- Hotspots, wörtlich als letzte Gruppe (die spätere Form liegt oben):
<g id="hotspots">
  <path id="hotspot-tuer-foyer" d="M200,802 L200,560 Q270,500 340,560 L340,802 Z" fill="transparent"/>
  <rect id="hotspot-schild-erzaehlung" x="1600" y="440" width="80" height="80" fill="transparent"/>
  <rect id="hotspot-vorhang" x="520" y="170" width="880" height="430" fill="transparent"/>
  <rect id="hotspot-scheinwerfer" x="1500" y="80" width="100" height="120" fill="transparent"/>
  <path id="hotspot-souffleurkasten" d="M880,692 L880,590 Q960,532 1040,590 L1040,692 Z" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Kolben im Stück | auf der Bühne bei (760,670), Blick nach vorn, im Spot | hinter der Brüstung (Basislinie 700), unten verdeckt |
| Kolben sonst | (1620,900) | Fläche frei, rechter Logenvorhang beginnt auf Höhe y 900 erst bei x 1765 |
| Lio | tritt bei (330,860) ein, öffnet den Vorhang von (960,1010) aus | dort steht er vor der Stuhlreihe |
| Brüstung | Oberkante y 568 | Ab hier ist eine Figur auf der Bühne verdeckt |
| Stuhlreihe | Mittelebene, Basislinie 960 | Wer bei y 880 dahinter geht, ist halb verdeckt |

## Raumdaten

Stand der `room.json`. Fläche und Löcher stehen oben im Block. Tiefe far `y 560, scale 0.55`, near `y 1060, scale 1.0`. Spawn `von-foyer` (330,860) right.

| Hotspot | Name | `walkTo`, Blick | Verben, Logik |
|---|---|---|---|
| `hotspot-tuer-foyer` | Zur Rotunde | (270,830) back | `exit` foyer / `von-buehne`, `look` |
| `hotspot-schild-erzaehlung` | Museumsschild | (1640,840) back | `look` |
| `hotspot-vorhang` | Bühnenvorhang | (960,1010) back | `look`, `open` (setzt `buehne.vorhang-offen`), `use` als Schalter mit `setFlag`/`clearFlag` |
| `hotspot-scheinwerfer` | Scheinwerfer | (1500,850) back | `look`, `use` als Schalter für `buehne.scheinwerfer-an` |
| `hotspot-souffleurkasten` | Souffleurkasten | (960,820) back | `look`, `talk` (Lio und Kolben über den Validator) |

| Teil | Ebene | Sichtbar | Animation |
|---|---|---|---|
| `kulisse-sterne` | `layer-background` | immer (hinter dem Vorhang) | `y`, 3,2 s, `delay` 0,4, `inOut` |
| `kulisse-mond` | `layer-background` | immer (hinter dem Vorhang) | `rotate`, 4,4 s, `delay` 1,1, `origin` (1230,180), `inOut` |
| `vorhang-zu` | `layer-background` | `not buehne.vorhang-offen` | – |
| `vorhang-offen` | `layer-background` | `buehne.vorhang-offen` | – |
| `girlande` | `layer-background` | immer | `rotate`, 4 s, `origin` (960,170), `inOut` |
| `spot` | `layer-background` | `buehne.scheinwerfer-an` | `opacity`, 2,4 s, `inOut` |
| `rampenlicht` | `layer-mid-buehnenrand` | immer | `opacity`, 1,9 s, `inOut` |
| `souffleur-augen` | `layer-mid-buehnenrand` | immer | `scaleY` (Blinzeln), 5 s, `origin` (961,632) |

Platzierung: `kolben` (1620,900) left, `walkTo` (1520,910), `talk` → Dialog `kolben-buehne`, `give.funkenpulver`: „Fürs Finale aufheben“. Der Dialog startet die Sequenz `theaterstueck` (sie ruft `applaus` auf) und gibt danach das Siegel (`addItem siegel`, `setFlag siegel.buehne`). `onEnter`: Begrüßung beim ersten Besuch (`buehne.besucht`). Theaterstück: Kolben läuft nach (760,670), Blick front, schaltet den Spot ein, falls er aus ist, danach zurück nach (1620,900).

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 8 Teile, 5 Hotspots, 2 Mittelebenen, kein weiteres `data-part`.
- [ ] Kolben bei (760,670) ist unterhalb der Brüstungskante verdeckt, Oberkörper und Kopf sind frei.
- [ ] Offener Vorhang lässt x 652–1272 frei, geschlossener Vorhang deckt Sterne und Mond ganz.
- [ ] Der Spot trifft Kolben bei (760,670) und ist so durchscheinend, dass sie darin gut lesbar bleibt.
- [ ] Die Girlande wippt um (960,170), ohne dass ein Ende in die Bühnenöffnung fällt. Die Rosetten bleiben stehen.
- [ ] Die Sterne bewegen sich nur senkrecht an ihren Schnüren, der Mond pendelt um seinen Aufhängepunkt.
- [ ] Die Souffleur-Augen blinzeln an Ort und Stelle.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Bühne“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Die aktuelle `demo/rooms/buehne/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/buehne/room.svg`.
