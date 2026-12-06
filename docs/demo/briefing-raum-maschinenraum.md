# Briefing Raum: maschinenraum „Maschinenraum der Logik“

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/maschinenraum/room.svg`. Abgeglichen mit `demo/rooms/maschinenraum/room.json` und `room.svg`. Die [Raumdaten](#raumdaten) unten sind die Referenz für Lage, Logik und Zustände.

## Rolle in der Demo

- Zeigt Flags, Bedingungen, `if`/`else`, Wartezeiten und Raumteile.
- Ein Logikrätsel: Drei Hebel A, B, C, drei Lampen UND, ODER, NICHT. Die Lösung ist A UND B, aber NICHT C.
- Die Lampen zeigen live, welche Bedingung gerade erfüllt ist. Sie sind der Hinweis.
- Läuft die Maschine, drehen sich die Zahnräder, der Kessel faucht und dampft, und der Schacht springt auf.

## Block „Maschinenraum“

```
Maschinenraum der Logik: heiß, laut und streng logisch. Das Herz des Museums, eigentlich nur für Personal.
Rückwand aus genieteten Stahlplatten, oben ein Träger mit Rohrleitung und Manometer.
Lichtquelle ist eine Deckenlampe über dem Pult mit Lichtkegel, dazu glüht links im Kessel das Feuer #ff9a4f.
Links der große Kessel mit Kuppel, Manometer, Feuerloch und Abzugsrohren nach oben, auf der Schulter eine Warnlampe.
Im Stillstand glimmt die Glut, läuft die Maschine, schlagen Flammen hoch, die Warnlampe blinkt rot #ff6a5a
und Dampfwolken #fff8e0 mit 20 bis 30 % Deckkraft steigen über die Kuppel. Im Stillstand ist kein Dampf zu sehen.
Ein Rohr mit Ventilrad führt vom Kessel zum Zahnradwerk: zwei ineinandergreifende Zahnräder auf einem Ständer
mit Verbindungsarm. Sie stehen still und drehen sich, sobald die Maschine läuft.
Darunter das Steuerpult. Oben eine Lampentafel mit drei runden Lampen in Messingfassung,
über jeder ihr Zeichen als Pfad: ∧ für UND, ∨ für ODER, ¬ für NICHT. Aus sind die Gläser dunkel.
An leuchtet UND grün #7dffb0, ODER blau #5ac8ff, NICHT violett #c77bff, jeweils mit weichem Schein.
Darunter drei Hebel mit rotem Knauf in Schlitzen, darunter die Buchstaben A, B, C als Pfade in Gold.
Rechts neben dem Pult der Hauptschalter: ein Kasten mit großem Hebel und rotem Griff, oben eine Kontrolllampe.
Darüber hängt an Ketten eine Schautafel mit der Lösung: „A ∧ B ∧ ¬ C“ als Pfade, darunter drei kleine Hebelbilder
(oben, oben, unten) und ein Zahnrad, ein Pfeil und ein Siegel.
Darunter ein Wandschacht mit geschlossener Klappe und einem eingeprägten Stern. Wenn die Maschine gelaufen ist,
klappt die Klappe nach unten auf, dahinter eine dunkle Öffnung. Darin liegt, sanft schwebend, das Siegel:
rote Wachsscheibe mit welligem Rand, darin ein goldenes Medaillon #ffcf6b mit fünfzackigem Stern in Kupfer #c9824a.
Ganz rechts eine schwere Stahltür zum Foyer, daneben das Museumsschild.
Vorn links und rechts liegt Gitterrost über einem Kabelschacht.

Technische Vorgaben Raum maschinenraum (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-rohre, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Nietenwand bis y 780 (Muster, 35 %), Träger y 80–106, Wandstützen x 860–882 und x 1500–1522.
  Rohrleitung unter dem Träger bei y 170, Manometer bei (1160,222). Deckenlampe bei (1010,252), Lichtkegel bis zum Boden.
  Stahltür genau auf der Form von hotspot-tuer-foyer (x 1640–1800, y 500–782), Öffnung dunkel.
  Museumsschild genau auf x 1530–1600, y 430–510.
  Zahnradwerk: Ständer x 656–784, y 420–782, Arm von (720,420) nach (790,290).
  Teile zahnrad-gross-steht und zahnrad-gross: dasselbe Zahnrad, Mitte genau (720,420), Radius 106. Drehpunkt (720,420).
  Teile zahnrad-klein-steht und zahnrad-klein: dasselbe Zahnrad, Mitte genau (790,290), Radius 56,
  Zähne greifen ins große. Drehpunkt (790,290).
  Schautafel genau in x 1290–1490, y 290–470, Ketten bis zum Träger.
  Lampentafel x 884–1136, y 398–522. Drei Fassungen Radius 28 mit dunklem Glas Radius 21,
  Mitten (930,470), (1010,470), (1090,470), Zeichen darüber bei y 414–432.
  Teil lampe-und: leuchtendes Glas Radius 21 auf (930,470), grünes Zeichen, Schein bis Radius 78.
  Teil lampe-oder: dasselbe auf (1010,470) in Blau. Teil lampe-nicht: dasselbe auf (1090,470) in Violett.
  Pult x 868–1152, y 586–782. Hebelschlitze x 910–950, 990–1030, 1070–1110, je y 602–720,
  Buchstabenschilder darunter y 733–761. Achsen (930,661), (1010,661), (1090,661).
  Teile hebel-a-oben und hebel-a-unten: Hebel A an der Achse (930,661), Knauf oben bei (938,616)
  bzw. unten bei (938,706). Ebenso Teile hebel-b-oben und hebel-b-unten an (1010,661),
  Teile hebel-c-oben und hebel-c-unten an (1090,661).
  Hauptschalter: Kasten genau in x 1182–1258, y 572–718, Kontrolllampe dunkel bei (1220,560).
  Teil schalter-aus: Hebel nach unten, Griff x 1194–1246, y 686–702.
  Teil schalter-an: Hebel nach oben, Griff x 1194–1246, y 600–616, dazu grüner Schein um die Lampe (1220,560).
  Schacht genau in x 1320–1440, y 560–720, geschlossene Klappe mit Stern als feste Grafik.
  Teil schacht-offen: dunkle Öffnung x 1332–1428, y 572–708 und die aufgeklappte Klappe x 1314–1446, y 708–774.
  Teil siegel-im-schacht: Siegel nach dem Siegel-Motiv in der Öffnung, etwa x 1359–1401, y 644–688,
  mit goldenem Schein um (1380,668).
  Boden ab y 780 mit Plattenfugen, Lichtfleck vor dem Pult, Glutschein vor dem Kessel.
- layer-mid-rohre (Basislinie 800), von hinten nach vorn:
  Teile dampf-1, dampf-2, dampf-3: je eine Dampfwolke um (300,582), (410,582), (520,582), je etwa 100 × 90.
  Sie liegen hinter dem Kessel und sind in Ruhe verdeckt. Die Animation hebt sie über die Kuppel.
  Kessel x 250–570, Kuppel ab y 380, Fuß y 850 genau auf dem Loch (240,792) (580,792) (600,850) (220,850).
  Manometer am Kessel bei (410,625). Feuerloch x 330–490, y 690–850.
  Teil glut: Glut im Feuerloch, x 340–480, y 758–850. Teil glut-stark: hohe Flammen, x 352–470, y 744–850,
  Fuß auf (410,850), Drehpunkt (410,850).
  Abzugsrohre vom Kessel nach oben bei x 330–370 und x 450–620. Senkrechte Rohre bei x 100, 760 und 1880 bis y 798.
  Warnlampe auf der Kesselschulter: Fassung Radius 16 auf (520,420) mit dunklem Glas, feste Grafik.
  Teil warnlampe: roter Schein bis Radius 62 und helles Glas Radius 11 auf (520,420).
  Rohr vom Kessel zum Zahnradwerk bei y 620 mit Ventilrad (660,620).
- layer-foreground: Gitterrost x 0–236 und x 1684–1920, y 894–1080, Kante y 894. Danach die Vignette.
- Begehbare Fläche, freier Boden: (100,780) (1820,780) (1900,1060) (20,1060), ohne das Loch des Kessels.
- Teile, genau diese 23: zahnrad-gross-steht, zahnrad-gross, zahnrad-klein-steht, zahnrad-klein,
  lampe-und, lampe-oder, lampe-nicht, hebel-a-oben, hebel-a-unten, hebel-b-oben, hebel-b-unten,
  hebel-c-oben, hebel-c-unten, schalter-aus, schalter-an, schacht-offen, siegel-im-schacht,
  dampf-1, dampf-2, dampf-3, glut, glut-stark, warnlampe.
- Hotspots, wörtlich als letzte Gruppe:
<g id="hotspots">
  <path id="hotspot-tuer-foyer" d="M1640,782 L1640,500 L1800,500 L1800,782 Z" fill="transparent"/>
  <rect id="hotspot-schild-logik" x="1530" y="430" width="70" height="80" fill="transparent"/>
  <path id="hotspot-kessel" d="M250,850 L250,520 Q250,380 410,380 Q570,380 570,520 L570,850 Z" fill="transparent"/>
  <rect id="hotspot-lampen" x="884" y="398" width="252" height="124" fill="transparent"/>
  <rect id="hotspot-hebel-a" x="905" y="600" width="50" height="130" fill="transparent"/>
  <rect id="hotspot-hebel-b" x="985" y="600" width="50" height="130" fill="transparent"/>
  <rect id="hotspot-hebel-c" x="1065" y="600" width="50" height="130" fill="transparent"/>
  <rect id="hotspot-schalter" x="1180" y="552" width="80" height="168" fill="transparent"/>
  <rect id="hotspot-schautafel" x="1290" y="290" width="200" height="180" fill="transparent"/>
  <rect id="hotspot-schacht" x="1320" y="560" width="120" height="216" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Lio an den Hebeln | (930,830), (1010,830), (1090,830), Blick zum Pult | er verdeckt seinen Hebel, die Lampentafel bleibt über seinem Kopf sichtbar |
| Lio am Schalter, Schacht, Kessel | (1150,835) Blick rechts, (1380,850), (410,885) | Schalter und Schacht liegen über ihm im Blick |
| Kolben | (1520,930) | Fläche frei |
| Kessel | Mittelebene, Basislinie 800, Fuß im Loch | Wer bei y 790 links vorbeigeht, verschwindet dahinter |

## Raumdaten

Stand der `room.json`. Fläche und Loch stehen oben im Block. Tiefe far `y 780, scale 0.68`, near `y 1060, scale 1.0`. Spawn `von-foyer` (1680,850) left. Die Flags heißen `maschinenraum.hebel-a`, `-b`, `-c`, `maschinenraum.laeuft`, `maschinenraum.gelaufen`.

| Hotspot | Name | `walkTo`, Blick | Verben, Logik |
|---|---|---|---|
| `hotspot-tuer-foyer` | Zur Rotunde | (1720,810) back | `exit` foyer / `von-maschinenraum`, `look` |
| `hotspot-schild-logik` | Museumsschild | (1565,820) back | `look` |
| `hotspot-hebel-a` bis `-c` | Hebel A, B, C | (930,830), (1010,830), (1090,830) back | `use`: Flag umschalten, läuft die Maschine, `clearFlag maschinenraum.laeuft` |
| `hotspot-lampen` | Logiklampen | (1010,830) back | `look` mit `if all[a, b, not c]` |
| `hotspot-schalter` | Hauptschalter | (1150,835) right | `use`: bei `all[a, b, not c]` Countdown mit `wait`, `setFlag laeuft`, beim ersten Mal `setFlag gelaufen`, sonst ein Hinweis je dunkler Lampe |
| `hotspot-schautafel` | Schautafel | (1390,830) back | `look`: „A UND B, aber NICHT C“ |
| `hotspot-schacht` | Schacht | (1380,850) back | `visibleIf all[gelaufen, not siegel.maschinenraum]`, `take`: `addItem siegel`, `setFlag siegel.maschinenraum` |
| `hotspot-kessel` | Kessel | (410,885) back | `look` mit `if laeuft`, `use`, `talk` |

| Teil | Ebene | Sichtbar | Animation |
|---|---|---|---|
| `zahnrad-gross-steht`, `zahnrad-klein-steht` | `layer-background` | `not laeuft` | – |
| `zahnrad-gross`, `zahnrad-klein` | `layer-background` | `laeuft` | `rotate`, 12 s, `origin` = Mitte, `linear` |
| `lampe-und` | `layer-background` | `all[hebel-a, hebel-b]` | `opacity`, 2 s |
| `lampe-oder` | `layer-background` | `any[hebel-b, hebel-c]` | `opacity`, 2 s, `delay` 0,3 |
| `lampe-nicht` | `layer-background` | `not hebel-c` | `opacity`, 2 s, `delay` 0,6 |
| `hebel-*-oben`, `hebel-*-unten` | `layer-background` | Hebel-Flag gesetzt / nicht gesetzt | – |
| `schalter-aus`, `schalter-an` | `layer-background` | `not laeuft` / `laeuft` | – |
| `schacht-offen` | `layer-background` | `gelaufen` | – |
| `siegel-im-schacht` | `layer-background` | `all[gelaufen, not siegel.maschinenraum]` | `y`, 2,4 s |
| `dampf-1` bis `-3` | `layer-mid-rohre` | `laeuft` | `y`, `opacity`, `scale`, 1,8 s, `delay` 0 / 0,4 / 0,8, `origin` (x,580) |
| `glut` | `layer-mid-rohre` | immer | `opacity`, 0,6 s |
| `glut-stark` | `layer-mid-rohre` | `laeuft` | `scaleX`/`scaleY`, 0,35 s, `origin` (410,850) |
| `warnlampe` | `layer-mid-rohre` | `laeuft` | `opacity`, 0,9 s |

Platzierung: `kolben` (1520,930) left, `walkTo` (1420,940), `talk` je nach Stand. `onEnter`: Begrüßung beim ersten Besuch (`maschinenraum.besucht`).

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 23 Teile, 10 Hotspots, 1 Mittelebene, kein weiteres `data-part`.
- [ ] Jeder Hebel liegt in seiner Hotspot-Box, oben und unten an derselben Achse.
- [ ] Die Lampen sind aus deutlich dunkel und an auf einen Blick unterscheidbar (Farbe und Zeichen).
- [ ] Stehende und laufende Zahnräder sind deckungsgleich. Die laufenden drehen sich um ihre Mitte und greifen ineinander.
- [ ] Im Stillstand ist kein Dampf zu sehen, beim Laufen steigt er über die Kuppel.
- [ ] Glut glimmt immer, die Flammen wachsen beim Laufen aus dem Feuerloch, ohne zu wandern.
- [ ] Geschlossene Klappe, offene Klappe und Siegel passen in die Schachtbox.
- [ ] Das Siegel im Schacht gleicht dem Siegel-Icon.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Maschinenraum“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Die aktuelle `demo/rooms/maschinenraum/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/maschinenraum/room.svg`.
