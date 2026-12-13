# Briefing Raum: maschinenraum „Maschinenraum der Logik“

Teil des [Asset-Briefings der Demo](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/maschinenraum/room.svg`. Abgeglichen mit `demo/rooms/maschinenraum/room.json` und `room.svg`. Die [Raumdaten](#raumdaten) unten sind die Referenz für Lage, Logik und Zustände.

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
Links der große Kessel mit Kuppel, Sicherheitsventil, Dampfpfeife, Typenschild, Manometer, Feuerloch mit offener Tür
und zwei Abzugsrohren nach oben, auf der Schulter eine Warnlampe mit Schutzgitter.
Im Stillstand glimmt die Glut, läuft die Maschine, schlagen Flammen hoch und werfen warmen Schein, die Warnlampe
blinkt rot #ff6a5a, und weiche Dampfwolken #fff8e0 (innen etwa 50 % Deckkraft, nach außen auslaufend) steigen
über die Kuppel. Im Stillstand ist kein Dampf zu sehen.
Ein Rohr mit Ventilrad führt vom Kessel zum Zahnradwerk: zwei ineinandergreifende Zahnräder auf einem Ständer
mit Verbindungsarm. Sie stehen still und drehen sich, sobald die Maschine läuft.
Rechts daneben, unter der Deckenlampe, das Steuerpult. Oben eine Lampentafel mit drei runden Lampen in Messingfassung,
über jeder ihr Zeichen als Pfad: ∧ für UND, ∨ für ODER, ¬ für NICHT, unter jeder ein Kontrollstreifen.
Aus sind Gläser und Streifen dunkel. An leuchten sie: UND grün #7dffb0, ODER blau #5ac8ff, NICHT violett #c77bff,
jeweils mit weichem Schein. Darunter drei Hebel mit rotem Knauf in Schlitzen, darunter die Buchstaben A, B, C als Pfade in Gold.
Rechts neben dem Pult der Hauptschalter: ein Kasten mit Blitzzeichen, großem Hebel und rotem Griff, oben eine Kontrolllampe.
Kabel führen vom Pult zum Schalter, von der Decke zum Schalter und vom Schalter zum Schacht.
Rechts daneben hängt an Ketten eine Schautafel mit der Lösung: „A ∧ B ∧ ¬ C“ als Pfade, darunter drei kleine
Hebelbilder (oben, oben, unten) und ein Zahnrad, ein Pfeil und ein Siegel.
Darunter ein Wandschacht mit geschlossener Klappe, eingeprägtem Stern und Griff. Wenn die Maschine gelaufen ist,
klappt die Klappe nach unten auf, dahinter eine dunkle Öffnung. Darin liegt, sanft schwebend, das Siegel im Motiv
des Siegel-Icons: rote Wachsscheibe mit 16 Wellenbögen am Rand, Prägeringe, goldenes Medaillon, facettierter Kupferstern.
Ganz rechts eine schwere Stahltür mit Bullauge zur Rotunde, daneben das Museumsschild, darunter am Haken ein Gehörschutz.
Vorn links und rechts liegt bündig im Boden ein Gitterrost über einem Kabelschacht.

Technische Vorgaben Raum maschinenraum (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-rohre, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Nietenwand bis y 780 (Muster, 35 %), Feuerschein an der Wand um (410,780), Sockelleiste y 762–780.
  Träger y 80–106, Wandstützen x 860–882 und x 1500–1522.
  Rohrleitung unter dem Träger bei y 170, Manometer Radius 27 auf (1160,222).
  Deckenlampe: Schirm x 972–1048, y 212–250, Birne (1010,254), Lichtkegel von y 250 bis zum Boden (x 860–1160 bei y 780).
  Stahltür genau auf der Form von hotspot-tuer-foyer (x 1640–1800, y 500–782): Rahmen mit Nieten,
  geschlossenes Türblatt x 1658–1782, y 518–782, zwei Bänder, Bullauge Radius 21 auf (1720,604)
  mit warmem Glas Radius 15, Griff von (1764,676) nach unten.
  Museumsschild genau auf x 1530–1600, y 430–510, darunter Gehörschutz x 1550–1598, y 514–568.
  Zahnradwerk: Ständer x 656–784, y 440–782, Arm von (720,420) nach (790,290), Radschatten an der Wand.
  Teile zahnrad-gross-steht und zahnrad-gross: dasselbe Zahnrad, Mitte genau (720,420), Radius 106. Drehpunkt (720,420).
  Teile zahnrad-klein-steht und zahnrad-klein: dasselbe Zahnrad, Mitte genau (790,290), Radius 56,5,
  Zähne greifen ins große. Drehpunkt (790,290).
  Schautafel genau in x 1290–1490, y 290–470, Ketten bis zum Träger.
  Lampentafel x 884–1136, y 398–522 auf zwei Stützen. Drei Fassungen Radius 28 mit dunklem Glas Radius 21,
  Mitten (930,470), (1010,470), (1090,470), Zeichen darüber bei y 414–432.
  Kontrollstreifen dunkel unter jeder Lampe: x 915–945, 995–1025, 1075–1105, je y 503–510.
  Teil lampe-und: leuchtendes Glas Radius 21 auf (930,470), grünes Zeichen, grüner Streifen, Schein bis Radius 78.
  Teil lampe-oder: dasselbe auf (1010,470) in Blau. Teil lampe-nicht: dasselbe auf (1090,470) in Violett.
  Pult x 868–1152, y 586–782. Hebelschlitze x 910–950, 990–1030, 1070–1110, je y 602–720,
  Buchstabenschilder darunter y 733–761. Achsen (930,661), (1010,661), (1090,661).
  Teile hebel-a-oben und hebel-a-unten: Hebel A an der Achse (930,661), Knauf Radius 13 oben bei (938,616)
  bzw. unten bei (938,706). Ebenso Teile hebel-b-oben und hebel-b-unten an (1010,661),
  Teile hebel-c-oben und hebel-c-unten an (1090,661).
  Kabel: Pult zum Schalter (1152,700) bis (1186,690), Zuleitung x 1204 von y 186 bis 574,
  Schalter zum Schacht waagerecht y 640 von x 1258 bis 1320 mit Schellen bei x 1270 und 1300.
  Hauptschalter: Kasten genau in x 1182–1258, y 572–718, Kontrolllampe dunkel Radius 8 bei (1220,560).
  Teil schalter-aus: Hebel nach unten, Griff x 1194–1246, y 686–702.
  Teil schalter-an: Hebel nach oben, Griff x 1194–1246, y 600–616, dazu grüner Schein Radius 48 um die Lampe (1220,560).
  Schacht genau in x 1320–1440, y 560–720, als feste Grafik geschlossene Klappe x 1332–1428, y 572–708
  mit Stern im Ring Radius 19 auf (1380,628) und Griff x 1366–1394, y 684–692.
  Teil schacht-offen: dunkle Öffnung x 1332–1428, y 572–708 und die aufgeklappte Klappe x 1314–1446, y 708–774.
  Teil siegel-im-schacht: Siegel nach icon.svg, Maßstab etwa 0,49, ohne Bandenden, Mitte (1380,666), x 1359–1401, y 645–687.
  Wachs mit 16 Wellenbögen (Radius 4), Verlauf #ff9384 → #ff6a5a → #d84a3e → #b83a32, Kante #c8443a → #7e2420,
  Glanzbogen #ffd2c8 oben links. Ringe Radius 14,1 #c8443a, 13 #ff8f80, 11,5 #9e3029. Medaillon Radius 10,8,
  Verlauf #fff2c4 → #ffcf6b → #d49a3a, Kante #a8702e, Glanzring 9,5 #fff2c4. Stern #c9824a bis Radius 8,3,
  Facetten #e6a672 und #a3622f, Kontur #7a4524. Goldener Schein Radius 46 um (1380,668), Bodenschein 40 × 5 bei y 703.
  Scharniere der Klappe x 1342–1356 und x 1404–1418, y 704–712, liegen vor den Schacht-Teilen.
  Boden ab y 780 mit Plattenfugen, Kabelschacht dunkel unter den Gitterrosten, Lichtfleck vor dem Pult,
  Glutschein und Feuerbahn vor dem Kessel.
- layer-mid-rohre (Basislinie 800), von hinten nach vorn:
  Teile dampf-1, dampf-2, dampf-3: je eine Dampfwolke um (300,584), (410,584), (520,584), je etwa 86 × 80
  (dampf-1 x 258–344, y 544–623). Sie liegen hinter dem Kessel und sind in Ruhe verdeckt. Die Animation hebt sie über die Kuppel.
  Kessel x 250–570, Kuppel ab y 380, Fuß y 850 genau auf dem Loch (240,792) (580,792) (600,850) (220,850).
  Bänder y 516–530 und y 694–706, Typenschild auf (410,462), Dampfpfeife bei x 410 bis y 334, Sicherheitsventil bei x 300.
  Manometer Radius 31 am Kessel bei (410,625). Feuerloch x 330–490, Scheitel y 713, bis y 850, offene Tür x 286–328.
  Teil glut: Glut im Feuerloch, x 340–480, y 758–850. Teil glut-stark: hohe Flammen, x 352–470, y 744–850,
  Fuß auf (410,850), Drehpunkt (410,850), dazu Flammenschein Radius 260 um (410,850).
  Abzugsrohre, Breite 34: links von (370,392) hoch bis y 200, waagerecht bis x 330, dann bis y 0;
  rechts von (450,392) hoch bis y 140, waagerecht bis x 620, dann bis y 0.
  Warnlampe auf der Kesselschulter: Fassung Radius 16 auf (520,420) mit dunklem Glas, feste Grafik.
  Teil warnlampe: roter Schein bis Radius 62 und helles Glas Radius 11 auf (520,420). Das Schutzgitter liegt davor.
  Rohr vom Kessel zum Zahnradwerk bei y 620 bis x 760, dort hinab bis y 798, Ventilrad Radius 22 auf (660,620).
  Senkrechte Wandrohre bei x 100 und x 1880 von y 0 bis 798.
- layer-foreground: Gitterrost bündig im Boden über dem Kabelschacht, ohne eigene Höhe, Oberkante y 894 mit Lichtkante.
  Links Trapez (0,894) (236,894) (132,1080) (0,1080), rechts gespiegelt (1684,894) (1920,894) (1920,1080) (1788,1080).
  Danach die Vignette.
- Begehbare Fläche, freier Boden: (100,780) (1820,780) (1900,1060) (20,1060), ohne das Loch des Kessels.
- Teile, genau diese 23: zahnrad-gross-steht, zahnrad-gross, zahnrad-klein-steht, zahnrad-klein,
  lampe-und, lampe-oder, lampe-nicht, hebel-a-oben, hebel-a-unten, hebel-b-oben, hebel-b-unten,
  hebel-c-oben, hebel-c-unten, schalter-aus, schalter-an, schacht-offen, siegel-im-schacht,
  dampf-1, dampf-2, dampf-3, glut, glut-stark, warnlampe.
- Zulässige Schattier- und Glanztöne außerhalb der Palette: Siegel-Motiv #ff9384 #d84a3e #b83a32 #c8443a #7e2420
  #ff8f80 #9e3029 #ffd2c8 #fff2c4 #d49a3a #a8702e #e6a672 #a3622f #7a4524, Hebel- und Schaltergriff #ff9a8c #a8352c,
  Kontur #8e2c26, Glanz #ffd0c4, Lampenkerne #ffffff #d6ffe6 #d2f0ff #ecd6ff, Warnlampe aus #5a2a2a, an #ffb4a8,
  Kesselverlauf #42282f, Vignette #000000 (außen 25 %).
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
- [ ] Das Siegel im Schacht gleicht dem Siegel-Icon (16 Wellenbögen, Ringe, facettierter Stern), ohne Bandenden.
- [ ] Kontrollstreifen leuchten mit ihrer Lampe, der Gitterrost liegt bündig im Boden.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Maschinenraum“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Die aktuelle `demo/rooms/maschinenraum/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/maschinenraum/room.svg`.
