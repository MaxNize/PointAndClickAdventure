# Briefing Raum: buehne „Bühne der Erzählung“

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/buehne/room.svg`. Abgeglichen mit `demo/rooms/buehne/room.json` und `room.svg`. Die [Raumdaten](#raumdaten) unten sind die Referenz für Lage, Logik und Zustände.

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
Geschlossen füllt er die Öffnung, geöffnet ist er zu beiden Seiten gerafft.
Dahinter die Kulisse vor gemaltem Abendhimmel: gemalte Hügel, ein Pappbaum, eine Pappwolke,
Pappsterne und ein Pappmond an sichtbaren Schnüren, Gold #ffcf6b und Mondlicht #fff8e0.
Man sieht, dass alles Pappe ist, und das ist der Witz.
Der Bühnenboden aus Dielen liegt erhöht. Links und rechts führen Seitenstufen hinunter in den Zuschauerraum.
Die Vorderkante der Bühne ist eine hohe Brüstung mit acht kleinen Rampenlichtern unter Blechhauben.
In ihrer Mitte der Souffleurkasten, eine runde Haube, aus der zwei grüne Augen #7dffb0 schauen und blinzeln:
Das ist der Validator, er liest nur mit.
Oben rechts an einer Traverse hängt ein Scheinwerfer, die Linse zeigt auf die linke Bühnenhälfte.
Eingeschaltet wirft er einen warmen, weichen Lichtkegel #ffe2a6 mit niedriger Deckkraft auf die Bühne.
Im Zuschauerraum steht eine Reihe aus zehn Klappstühlen, man sieht ihre Lehnen. Auf einer liegt ein vergessener Zylinder.
Links die Tür zum Foyer als Rundbogen, darüber ein grünes Notausgangsschild. Rechts an der Wand das Museumsschild.
Vorn links und rechts rahmen Logenvorhänge mit Raffkordel das Bild.

Technische Vorgaben Raum buehne (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-buehnenrand,
  layer-mid-stuhlreihe, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Saalwand, hellster Punkt um (960,380).
  Bühnenrückwand x 600–1320, y 180–575 mit Himmelsverlauf, gemalte Hügel am Fuß.
  Pappbaum x 1150–1284, y 372–575, Pappwolke x 640–772, y 368–424, beide feste Grafik.
  Teil kulisse-sterne: acht Pappsterne an Schnüren von der Oberkante y 180, innerhalb x 625–1330, y 180–370.
  Teil kulisse-mond: Pappmond als Sichel um (1230,262), Radius etwa 40, mit Schein, an einer Schnur ab (1230,180).
  Drehpunkt (1230,180), der Mond pendelt an seiner Schnur.
  Bühnenboden: Trapez (440,690) (600,570) (1320,570) (1480,690), Dielen.
  Seitenstufen x 440–560 und x 1360–1480, y 690–800.
  Teil vorhang-zu: geschlossener Vorhang, füllt die Portalöffnung x 520–1400, y 170–604.
  Teil vorhang-offen: derselbe Vorhang gerafft, nur in x 520–668 und x 1252–1400, y 170–600.
  Bei offenem Vorhang bleibt x 668–1252 frei, damit man die Bühne und die Kulisse sieht.
  Portalrahmen x 470–1450, y 120–600 mit Öffnung x 520–1400, y 170–600, Schabracke y 170–222.
  Masken in einem Oval um (960,122). Der Rahmen deckt die Vorhangränder.
  Teil girlande: Wimpelgirlande von (520,150) nach (1400,150), hängt in der Mitte bis etwa y 245 durch.
  Drehpunkt (960,170). Die Rosetten an den Enden, Radius 13, sind feste Grafik.
  Traverse x 1440–1740, y 64–84, Scheinwerfergehäuse genau in x 1500–1600, y 80–200, Linse bei (1528,158).
  Teil spot: Lichtkegel von der Linse (1528,158) auf einen Lichtkreis um (770,500), Radius etwa 150,
  Lichtfleck auf dem Bühnenboden um (780,566), dazu die leuchtende Linse.
  Innerhalb x 620–1562, y 124–660. Deckkraft des Kegels höchstens 40 %.
  Foyertür als Rundbogen genau auf der Form von hotspot-tuer-foyer (x 200–340, Scheitel y 530),
  Öffnung dunkel, Schwelle y 802. Notausgangsschild x 236–304, y 456–484 in #7dffb0.
  Museumsschild genau auf x 1600–1680, y 440–520.
  Zuschauerboden ab y 800, Lichtfleck auf der Bühne.
- layer-mid-buehnenrand (Basislinie 700): Brüstung x 560–1360, Oberkante genau bei y 568,
  Handlauf x 554–1366, y 568–584, Vorderwand bis y 790. Acht Blechhauben auf der Oberkante.
  Teil rampenlicht: acht Lampen in #ffd84a mit Schein unter den Hauben, Mitten bei
  x 620, 700, 780, 860, 1060, 1140, 1220, 1300, y 565. Innerhalb x 574–1346, y 534–586.
  Souffleurkasten: Haube x 880–1040, Scheitel etwa y 561, Fuß y 692, dunkle Öffnung darin.
  Teil souffleur-augen: zwei grüne Augen bei (950,632) und (972,632), je 8 × 10, mit Schein.
  Drehpunkt (961,632), das Teil wird zum Blinzeln senkrecht gestaucht.
  Die Brüstung füllt das Loch (560,690) (890,690) (890,640) (1030,640) (1030,690) (1360,690) (1360,790) (560,790).
- layer-mid-stuhlreihe (Basislinie 960): zehn Stuhllehnen x 552–1366, y 846–955,
  Füße genau auf dem Loch (560,900) (1360,900) (1372,955) (548,955). Zylinder auf einer Lehne um x 1166, y 818–860.
- layer-foreground: Logenvorhänge x 0–190 und x 1730–1920, volle Höhe. Danach die Vignette.
- Begehbare Fläche, freier Boden: (600,570) (1320,570) (1480,690) (1480,800) (1820,800)
  (1900,1060) (20,1060) (100,800) (440,800) (440,690), ohne die zwei Löcher.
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
| Kolben sonst | (1620,900) | Fläche frei, rechter Logenvorhang beginnt erst bei x 1730 |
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
- [ ] Offener Vorhang lässt x 668–1252 frei, geschlossener Vorhang deckt Sterne und Mond ganz.
- [ ] Der Spot trifft Kolben bei (760,670) und ist so durchscheinend, dass sie darin gut lesbar bleibt.
- [ ] Die Girlande wippt um (960,170), ohne dass ein Ende in die Bühnenöffnung fällt. Die Rosetten bleiben stehen.
- [ ] Die Sterne bewegen sich nur senkrecht an ihren Schnüren, der Mond pendelt um seinen Aufhängepunkt.
- [ ] Die Souffleur-Augen blinzeln an Ort und Stelle.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Bühne“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Die aktuelle `demo/rooms/buehne/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/buehne/room.svg`.
