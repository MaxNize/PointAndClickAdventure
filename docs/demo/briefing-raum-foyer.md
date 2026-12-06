# Briefing Raum: foyer „Die Rotunde“

> **Abgleich offen:** Hotspots und Teile stammen aus [raeume.md](raeume.md#foyer-die-rotunde) und dem Vertrag des Demo-Pakets. Nach der Integration wird diese Liste gegen die fertige `demo/rooms/foyer/room.json` abgeglichen. Offen: Wer am Tor steht (960,775), steht hinter Brunnensäule und Putto (Basislinie 900) und ist bis etwa y 620 verdeckt, auch Kolben und Lio im Finale.

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/foyer/room.svg`.

## Rolle in der Demo

- Verteiler zu den vier Sälen. Hier beginnen Intro und Finale.
- Zeigt Ausgänge, eine gesperrte Tür, einen Zustandswechsel am Tor und viele kleine Raumanimationen.
- Die Siegeltafel ist der Fortschrittsbalken des Spiels: Jedes gefundene Siegel erscheint in seiner Mulde.
- Das Feuerwerk ist die Pointe des Finales.

## Block „Foyer“

```
Die Rotunde: Eingangshalle eines kleinen, stolzen Museums. Festlich, erwartungsvoll, leicht verstaubt.
Blick frontal auf die runde Rückwand, darüber der Ansatz einer Kuppel.
In der Mitte das Große Tor, ein hoher Rundbogen mit schweren Flügeln und Messingbeschlägen.
Hinter dem Tor liegt die Lichtquelle des Raums: Durch die Fugen dringt goldenes Licht,
die Wand glüht um das Tor am hellsten und wird zu den Rändern dunkel.
Über dem Tor die Siegeltafel mit vier runden, leeren Mulden. Sie wirkt wie ein Versprechen.
Links und rechts je zwei Rundbogentüren zu den Sälen, über jeder ein Bildzeichen in Kupfer:
Bilderrahmen (Galerie), Zahnrad (Werkstatt), Theatermaske (Bühne), Blitz (Maschinenraum).
Die Maschinenraumtür trägt zusätzlich ein kleines Schild mit erhobener Hand: nur für Personal.
Zwei Wandfackeln flankieren das Tor. Vom Kuppelscheitel hängt ein Kronleuchter, eine Kerze fehlt.
Durch die Kuppel fallen zwei schräge Lichtbahnen, in denen Staub tanzt.
Vor dem Tor ein Brunnen: flaches Becken, Mittelsäule, darauf ein steinerner Putto,
der mit einer Lupe zum Tor späht und ein winziges Klemmbrett unter dem Arm trägt.
Aus dem Becken steigen drei Wasserbögen. Wasser in #5ac8ff, halbtransparent.
Zwei schlanke Säulen tragen die Kuppel. Vorn links und rechts enden die Geländer einer Treppe.
Der Boden ist ein Mosaik aus Ringen, die zum Brunnen führen.
Siegel-Motiv: rote Wachsscheibe (#ff6a5a, Schatten dunkler) mit welligem Rand,
darin ein goldenes Medaillon #ffcf6b mit fünfzackigem Stern in Kupfer #c9824a.
Feuerwerk: Funkensterne in Gold, Grün, Blau und Violett aus der Leuchtpalette, mit weichem Schein.

Technische Vorgaben Raum foyer (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-saeule-links,
  layer-mid-saeule-rechts, layer-mid-brunnen, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Wand und Kuppel. Hellster Punkt der Wand um (960,430).
  Teil staub-1: Lichtbahn x 600–880, y 120–700, halbtransparent.
  Teil staub-2: Lichtbahn x 1040–1320, y 120–700, halbtransparent.
  Teil kronleuchter: x 860–1060, y 20–170, hängt an einer Kette vom Punkt (960,0). Drehpunkt (960,0).
  Vier Türen als Rundbögen genau auf den Formen ihrer Hotspots, Öffnung dunkel #2a181d, Schwelle y 742.
  Bildzeichen mittig über jeder Tür, y 440–474.
  Torrahmen genau auf der Form von hotspot-tor (x 800–1120, Bogenscheitel y 380).
  Teil tor-zu: geschlossene Torflügel, füllen die Öffnung M828,742 L828,482 Q960,334 1092,482 L1092,742 Z.
  Teil tor-offen: dieselbe Öffnung, Flügel nach innen geschwenkt, dahinter goldenes Licht #ffe2a6 → #f29a5e.
  Siegeltafel x 866–1054, y 236–306, Ecken gerundet, mit vier leeren dunklen Mulden,
  Radius 18, Mitten (896,271), (939,271), (982,271), (1025,271).
  Teile siegel-galerie, siegel-werkstatt, siegel-buehne, siegel-maschinenraum, von links nach rechts:
  je ein Siegel nach dem Siegel-Motiv, Radius höchstens 18, genau auf seiner Mulde.
  Fackelhalter x 766–796 und x 1124–1154, Oberkante y 440, Unterkante y 452.
  Teil flamme-links: Flamme #ffd84a innen, #ff8a2a außen, Fuß auf (781,440), etwa 60 hoch. Drehpunkt (781,440).
  Teil flamme-rechts: ebenso, Fuß auf (1139,440). Drehpunkt (1139,440).
  Museumsschild x 1478–1548, y 560–640 rechts neben der Maschinenraumtür.
  Boden ab y 740 bis zum unteren Bildrand, Mosaikringe um (960,885), Lichtfleck vor dem Tor.
  Teile feuerwerk-1 bis feuerwerk-4, zuletzt in dieser Ebene: je ein Funkenstern, Radius 90,
  Mitten (640,300), (1280,300), (820,140), (1100,140). Drehpunkt jeweils die Mitte. Volle Größe zeichnen.
- layer-mid-saeule-links (Basislinie 820): Säule x 444–560, y 122–828.
  Sockel genau auf dem Loch (450,795) (550,795) (556,830) (444,830).
- layer-mid-saeule-rechts (Basislinie 820): Säule x 1360–1480, y 122–828.
  Sockel genau auf dem Loch (1370,795) (1470,795) (1476,830) (1364,830).
- layer-mid-brunnen (Basislinie 900), von hinten nach vorn:
  Mittelsäule mit Putto x 890–1030, y 620–860.
  Becken x 780–1140, y 848–934, Fuß genau auf dem Loch (820,840) (1100,840) (1140,930) (780,930).
  Wasserfläche als flache Ellipse um (960,872).
  Teil wasser: drei Wasserbögen x 900–1020, y 700–872, Fuß auf der Wasserfläche. Drehpunkt (960,872).
- layer-foreground: Geländerenden x 0–124 und x 1796–1920, y 852–1080. Danach die Vignette.
- Begehbare Fläche, freier Boden: (140,740) (1780,740) (1880,1060) (40,1060), ohne die drei Löcher.
- Teile, genau diese 16: staub-1, staub-2, kronleuchter, tor-zu, tor-offen, siegel-galerie,
  siegel-werkstatt, siegel-buehne, siegel-maschinenraum, flamme-links, flamme-rechts,
  feuerwerk-1, feuerwerk-2, feuerwerk-3, feuerwerk-4, wasser.
- Hotspots, wörtlich als letzte Gruppe (die spätere Form liegt oben):
<g id="hotspots">
  <path id="hotspot-tuer-galerie" d="M206,742 L206,520 Q290,436 374,520 L374,742 Z" fill="transparent"/>
  <path id="hotspot-tuer-werkstatt" d="M586,742 L586,520 Q670,436 754,520 L754,742 Z" fill="transparent"/>
  <path id="hotspot-tuer-buehne" d="M1166,742 L1166,520 Q1250,436 1334,520 L1334,742 Z" fill="transparent"/>
  <path id="hotspot-tuer-maschinenraum" d="M1546,742 L1546,520 Q1630,436 1714,520 L1714,742 Z" fill="transparent"/>
  <rect id="hotspot-schild-foyer" x="1478" y="560" width="70" height="80" fill="transparent"/>
  <rect id="hotspot-siegeltafel" x="866" y="236" width="188" height="70" fill="transparent"/>
  <path id="hotspot-tor" d="M800,742 L800,470 Q960,290 1120,470 L1120,742 Z" fill="transparent"/>
  <path id="hotspot-brunnen" d="M890,620 L1030,620 L1030,848 L1140,862 L1140,934 L780,934 L780,862 L890,848 Z" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Türen | auf den vier Tür-Hotspots, Schwelle y 742 | Spieler klickt die Tür, Lio geht zur Schwelle (290/670/1250/1630, 775) |
| Tor | Rahmen x 800–1120, Flügel x 828–1092, y 408–742 | `hotspot-tor`, Kolben stellt sich im Finale davor (960,775) |
| Säulen | Mittelebenen, Basislinie 820, Sockel in den Löchern | Figuren an den Türen (y 775–805) laufen dahinter |
| Brunnen | Mittelebene, Basislinie 900, Becken im Loch | Lio startet davor (960,1000), Kolben läuft im Intro daneben (1090,975) |
| Kolben | steht bei (1170,780) | Fläche dort frei halten |

`hotspot-brunnen` umfährt Säule und Becken und liegt nach `hotspot-tor`. So gewinnt der Brunnen dort, wo er vor dem Tor steht, und das Tor bleibt links und rechts davon klickbar.

## Zustände

| Teil | Art | Aus-Zustand |
|---|---|---|
| `tor-zu`, `tor-offen` | Paar | – |
| `siegel-galerie`, `siegel-werkstatt`, `siegel-buehne`, `siegel-maschinenraum` | nur an | leere dunkle Mulde |
| `feuerwerk-1` | nur an (kleines und großes Feuerwerk) | nichts |
| `feuerwerk-2` bis `feuerwerk-4` | nur an (großes Feuerwerk) | nichts |
| `kronleuchter`, `wasser`, `staub-1`, `staub-2`, `flamme-links`, `flamme-rechts` | immer sichtbar, animiert | – |

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 16 Teile, 8 Hotspots, 3 Mittelebenen, kein weiteres `data-part`.
- [ ] Siegel in den Mulden gleichen dem Siegel-Icon (Form und Farben).
- [ ] Kronleuchter pendelt an der Kette um (960,0), nicht um seine Mitte.
- [ ] Wasser wächst aus der Wasserfläche nach oben, Flammen flackern über ihrem Halter.
- [ ] Mit allen Siegeln und offenem Tor: Licht hinter dem Tor ist der hellste Punkt im Bild.
- [ ] Lio am Tor (960,775): Verdeckung durch den Brunnen geprüft, offener Punkt aus dem Abgleich-Hinweis geklärt.
- [ ] Lio geht bei y 800 an einer Säule vorbei: Die Säule verdeckt ihn. Bei y 850 geht er davor.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Foyer“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Gerüst `demo/rooms/foyer/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/foyer/room.svg`.
