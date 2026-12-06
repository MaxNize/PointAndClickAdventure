# Briefing Raum: maschinenraum „Maschinenraum der Logik“

> **Abgleich offen:** Hotspots und Teile stammen aus [raeume.md](raeume.md#maschinenraum-maschinenraum-der-logik) und dem Vertrag des Demo-Pakets. Nach der Integration wird diese Liste gegen die fertige `demo/rooms/maschinenraum/room.json` abgeglichen. Offen: was im Stillstand an der Stelle der Zahnräder zu sehen ist.

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/maschinenraum/room.svg`.

## Rolle in der Demo

- Zeigt Flags, Bedingungen, `if`/`else`, Wartezeiten und Raumteile.
- Ein Logikrätsel: Drei Hebel A, B, C, drei Lampen UND, ODER, NICHT. Die Lösung ist A UND B, aber NICHT C.
- Die Lampen zeigen live, welche Bedingung gerade erfüllt ist. Sie sind der Hinweis.
- Läuft die Maschine, drehen sich Zahnräder, und im Schacht erscheint das Siegel.

## Block „Maschinenraum“

```
Maschinenraum der Logik: heiß, laut und streng logisch. Das Herz des Museums, eigentlich nur für Personal.
Rückwand aus genieteten Stahlplatten, oben ein Träger. Lichtquelle ist der Wandschein in der Mitte,
dazu glüht links im Kessel das Feuer #ff9a4f.
Links der große Kessel mit Feuerloch, Abzugsrohren nach oben und einer Warnlampe auf der Schulter #ff6a5a.
Darüber steigen Dampfwolken auf, hell #fff8e0 mit 20 bis 30 % Deckkraft.
In der Mitte zwei ineinandergreifende Zahnräder an der Wand. Sie drehen sich, sobald die Maschine läuft.
Darunter das Steuerpult mit drei Hebeln A, B, C. Die Buchstaben sind Pfade in Kupfer #c9824a.
Über dem Pult drei runde Lampen mit Messingfassung. Unter jeder Lampe ihr Zeichen als Pfad:
das Gatter-Symbol für UND, für ODER und für NICHT. Aus sind die Gläser dunkel.
An leuchtet UND grün #7dffb0, ODER blau #5ac8ff, NICHT violett #c77bff, jeweils mit weichem Schein.
Rechts neben dem Pult ein großer Hebelschalter mit rotem Griff: der Hauptschalter.
Rechts darüber eine Schautafel mit dem Schaltbild der Lösung: A und B gehen in ein UND-Gatter,
C geht durch ein NICHT-Gatter dazu, der Ausgang führt zu einer Lampe. Linien in Kupfer.
Darunter ein Ausgabeschacht mit Klappe und dunkler Öffnung. Wenn die Maschine gelaufen ist,
liegt dort das Siegel. Siegel-Motiv: rote Wachsscheibe (#ff6a5a, Schatten dunkler) mit welligem Rand,
darin ein goldenes Medaillon #ffcf6b mit fünfzackigem Stern in Kupfer #c9824a.
Ganz rechts eine schwere Stahltür zum Foyer, daneben das Museumsschild.
Vorn links und rechts liegt Gitterrost über einem Kabelschacht.

Technische Vorgaben Raum maschinenraum (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-rohre, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Nietenwand bis y 780 (Muster, 35 %), Träger y 80–106, hellster Punkt um (1000,420).
  Achsen mit Halterung bei (720,420) und (790,290).
  Teil zahnrad-gross: Zahnrad, Mitte genau (720,420), Radius 100. Drehpunkt (720,420).
  Teil zahnrad-klein: Zahnrad, Mitte genau (790,290), Radius 48, Zähne greifen ins große. Drehpunkt (790,290).
  Steuerpult genau in x 880–1140, y 520–760.
  Drei Lampenfassungen mit dunklem Glas, Radius 22, Mitten (930,470), (1010,470), (1090,470).
  Teil lampe-und: leuchtendes Glas auf (930,470), Radius 22, mit Schein.
  Teil lampe-oder: leuchtendes Glas auf (1010,470). Teil lampe-nicht: leuchtendes Glas auf (1090,470).
  Hebelschlitze im Pult, Hebelboxen x 905–955, x 985–1035, x 1065–1115, je y 600–720.
  Teile hebel-a-oben und hebel-a-unten: Hebel A in seiner Box, Drehachse in der Boxmitte (930,660),
  Griff oben bei y 600–630 bzw. unten bei y 690–720.
  Ebenso hebel-b-oben, hebel-b-unten mit Achse (1010,660) und hebel-c-oben, hebel-c-unten mit Achse (1090,660).
  Hauptschalter genau in x 1180–1260, y 560–720.
  Schautafel genau in x 1290–1490, y 290–470.
  Schacht genau in x 1320–1440, y 560–720, dunkle Öffnung x 1350–1410, y 640–700.
  Teil siegel-im-schacht: Siegel nach dem Siegel-Motiv in der Öffnung, innerhalb x 1350–1410, y 640–700.
  Museumsschild genau auf x 1530–1600, y 430–510.
  Stahltür genau auf der Form von hotspot-tuer-foyer (x 1640–1800, y 500–782), Öffnung dunkel.
  Boden ab y 780 mit Plattenfugen, Lichtfleck vor dem Pult.
- layer-mid-rohre (Basislinie 800), von hinten nach vorn:
  Kessel x 250–570, y 380–850 mit Feuerloch und Glut,
  Fuß genau auf dem Loch (240,792) (580,792) (600,850) (220,850).
  Abzugsrohre vom Kessel nach oben bei x 330–370 und x 450–620. Senkrechte Rohre bei x 100, 760 und 1880 bis y 798.
  Teil warnlampe: Warnlampe auf der Kesselschulter, Mitte (520,420), Radius 16, mit Schein.
  Teile dampf-1, dampf-2, dampf-3: je eine Dampfwolke über dem Kessel bei x 300, 410 und 520,
  innerhalb y 240–380. Sie liegen vor den Abzugsrohren.
- layer-foreground: Gitterrost x 0–236 und x 1684–1920, y 894–1080, Kante y 894. Danach die Vignette.
- Begehbare Fläche, freier Boden: (100,780) (1820,780) (1900,1060) (20,1060), ohne das Loch des Kessels.
- Teile, genau diese 16: zahnrad-gross, zahnrad-klein, lampe-und, lampe-oder, lampe-nicht,
  hebel-a-oben, hebel-a-unten, hebel-b-oben, hebel-b-unten, hebel-c-oben, hebel-c-unten,
  siegel-im-schacht, warnlampe, dampf-1, dampf-2, dampf-3.
- Hotspots, wörtlich als letzte Gruppe:
<g id="hotspots">
  <path id="hotspot-tuer-foyer" d="M1640,782 L1640,500 L1800,500 L1800,782 Z" fill="transparent"/>
  <rect id="hotspot-schild-logik" x="1530" y="430" width="70" height="80" fill="transparent"/>
  <rect id="hotspot-hebel-a" x="905" y="600" width="50" height="120" fill="transparent"/>
  <rect id="hotspot-hebel-b" x="985" y="600" width="50" height="120" fill="transparent"/>
  <rect id="hotspot-hebel-c" x="1065" y="600" width="50" height="120" fill="transparent"/>
  <rect id="hotspot-schalter" x="1180" y="560" width="80" height="160" fill="transparent"/>
  <rect id="hotspot-schautafel" x="1290" y="290" width="200" height="180" fill="transparent"/>
  <rect id="hotspot-schacht" x="1320" y="560" width="120" height="160" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Lio an den Hebeln | (930,830), (1010,830), (1090,830), Blick zum Pult, Kopf bei etwa y 515 | er verdeckt seinen Hebel, die Lampen bei y 470 bleiben über seinem Kopf sichtbar |
| Lio am Schacht | (1380,850) | Siegel im Schacht liegt über ihm im Blick |
| Kolben | (1450,920) | Fläche frei |
| Kessel | Mittelebene, Basislinie 800, Fuß im Loch | Wer bei y 790 links vorbeigeht, verschwindet dahinter |

## Zustände

| Teil | Art | Aus-Zustand |
|---|---|---|
| `hebel-a-oben`, `hebel-a-unten` (ebenso b, c) | Paar | – |
| `lampe-und`, `lampe-oder`, `lampe-nicht` | nur an | Fassung mit dunklem Glas |
| `zahnrad-gross`, `zahnrad-klein` | nur an (Maschine läuft), drehen sich | offen, siehe Abgleich-Hinweis |
| `siegel-im-schacht` | nur an | leere dunkle Öffnung |
| `warnlampe`, `dampf-1` bis `dampf-3` | Sichtbarkeit laut `room.json`, animiert | nichts |

Welcher Hebelzustand welches Flag zeigt, legt die `room.json` fest. Beide Hebel jedes Paars nutzen dieselbe Achse.

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 16 Teile, 8 Hotspots, 1 Mittelebene, kein weiteres `data-part`.
- [ ] Jeder Hebel liegt in seiner Hotspot-Box, oben und unten an derselben Achse.
- [ ] Die Lampen sind aus deutlich dunkel und an auf einen Blick unterscheidbar (Farbe und Gatter-Symbol).
- [ ] Die Zahnräder drehen sich um ihre Mitte und greifen sichtbar ineinander.
- [ ] Warnlampe und Dampf liegen in `layer-mid-rohre` vor dem Kessel und den Rohren, nicht dahinter.
- [ ] Das Siegel im Schacht gleicht dem Siegel-Icon.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Maschinenraum“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Gerüst `demo/rooms/maschinenraum/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/maschinenraum/room.svg`.
