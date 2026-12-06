# Briefing Raum: buehne „Bühne der Erzählung“

> **Abgleich offen:** Hotspots und Teile stammen aus [raeume.md](raeume.md#buehne-bühne-der-erzählung) und dem Vertrag des Demo-Pakets. Nach der Integration wird diese Liste gegen die fertige `demo/rooms/buehne/room.json` abgeglichen.

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/buehne/room.svg`.

## Rolle in der Demo

- Zeigt Dialog, Zwischensequenz, Sprechtext und Figurenanimation.
- Kolben spielt ein Theaterstück: Der Vorhang geht auf, sie tritt auf die Bühne, verbeugt sich, Lio klatscht.
- Auf der Bühne ist Kolben bis etwa zur Hüfte von der Brüstung verdeckt. Das zeigt die Zeichenreihenfolge auf zwei Höhen.
- Der Scheinwerfer ist ein Schalter, den der Spieler selbst bedient.

## Block „Bühne“

```
Bühne der Erzählung: ein kleines Museumstheater mit Lampenfieber, Samt und Pappe.
Blick aus dem Zuschauerraum auf die Bühne. Lichtquelle ist die Bühnenöffnung selbst,
dort glüht die Saalwand am hellsten.
Ein Portalrahmen mit Kupferkante umschließt die Bühnenöffnung. Darüber eine Wimpelgirlande.
Im Portal ein schwerer Vorhang in dunklem Samt mit goldener Fransenkante #ffcf6b.
Geschlossen füllt er die Öffnung, geöffnet ist er zu beiden Seiten gerafft.
Dahinter die Kulisse: Pappsterne und ein Pappmond an sichtbaren Schnüren, Gold #ffcf6b und Mondlicht #fff8e0,
am Fuß der Rückwand gemalte Hügel. Man sieht, dass alles Pappe ist, und das ist der Witz.
Der Bühnenboden aus Dielen liegt erhöht. Links und rechts führen Seitenstufen hinunter in den Zuschauerraum.
Die Vorderkante der Bühne ist eine Brüstung mit kleinen Rampenlichtern. In ihrer Mitte der Souffleurkasten,
eine runde Haube, aus der zwei kleine leuchtende Punkte schauen: der Souffleur wartet auf sein Stichwort.
Oben rechts an einer Traverse hängt ein Scheinwerfer, die Linse zeigt auf die Bühne.
Eingeschaltet wirft er einen warmen, weichen Lichtkegel #ffe2a6 mit niedriger Deckkraft auf die Bühnenmitte.
Im Zuschauerraum steht eine Reihe aus zehn Klappstühlen, man sieht ihre Lehnen.
Links die Tür zum Foyer als Rundbogen, rechts an der Wand das Museumsschild.
Vorn links und rechts rahmen Logenvorhänge mit Raffkordel das Bild.

Technische Vorgaben Raum buehne (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-buehnenrand,
  layer-mid-stuhlreihe, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Saalwand, hellster Punkt um (960,380).
  Bühnenrückwand x 600–1320, y 160–570.
  Teil kulisse-sterne: Pappsterne und Mond an Schnüren, innerhalb x 600–1320, y 180–480.
  Gemalte Hügel am Fuß der Rückwand bis y 570.
  Bühnenboden: Trapez (440,690) (600,570) (1320,570) (1480,690), Dielen.
  Seitenstufen x 440–560 und x 1360–1480, y 690–800.
  Teil vorhang-zu: geschlossener Vorhang, füllt die Portalöffnung x 520–1400, y 170–600.
  Teil vorhang-offen: derselbe Vorhang gerafft, nur in x 520–640 und x 1280–1400, y 170–600.
  Bei offenem Vorhang bleibt x 640–1280 frei, damit man die Bühne und die Kulisse sieht.
  Portalrahmen x 470–1450, y 120–600 mit Öffnung x 520–1400, y 170–600. Er deckt die Vorhangränder.
  Teil girlande: Wimpelgirlande über dem Portal, innerhalb x 520–1400, y 140–220,
  hängt in der Mitte durch. Drehpunkt (960,170).
  Traverse oben rechts, Scheinwerfergehäuse genau in x 1500–1600, y 80–200, Linse bei (1550,200).
  Teil spot: Lichtkegel von der Linse (1550,200) auf die Bühnenmitte, innerhalb x 640–1560, y 180–690,
  dazu die leuchtende Linse. Deckkraft des Kegels höchstens 40 %.
  Foyertür als Rundbogen genau auf der Form von hotspot-tuer-foyer (x 200–340, Scheitel y 530),
  Öffnung dunkel, Schwelle y 802.
  Museumsschild genau auf x 1600–1680, y 560–640.
  Zuschauerboden ab y 800, Lichtfleck auf der Bühne.
- layer-mid-buehnenrand (Basislinie 700): Brüstung x 560–1360, Oberkante genau bei y 600,
  Vorderwand bis y 790. Rampenlichter auf der Oberkante.
  Souffleurkasten x 880–1040, y 593–692, mittig auf der Oberkante.
  Die Brüstung füllt das Loch (560,690) (890,690) (890,640) (1030,640) (1030,690) (1360,690) (1360,790) (560,790).
- layer-mid-stuhlreihe (Basislinie 960): zehn Stuhllehnen x 552–1366, y 846–955,
  Füße genau auf dem Loch (560,900) (1360,900) (1372,955) (548,955).
- layer-foreground: Logenvorhänge x 0–190 und x 1730–1920, volle Höhe. Danach die Vignette.
- Begehbare Fläche, freier Boden: (600,570) (1320,570) (1480,690) (1480,800) (1820,800)
  (1900,1060) (20,1060) (100,800) (440,800) (440,690), ohne die zwei Löcher.
- Teile, genau diese 5: kulisse-sterne, vorhang-zu, vorhang-offen, girlande, spot.
- Hotspots, wörtlich als letzte Gruppe (die spätere Form liegt oben):
<g id="hotspots">
  <path id="hotspot-tuer-foyer" d="M200,802 L200,560 Q270,500 340,560 L340,802 Z" fill="transparent"/>
  <rect id="hotspot-schild-erzaehlung" x="1600" y="560" width="80" height="80" fill="transparent"/>
  <rect id="hotspot-vorhang" x="520" y="170" width="880" height="430" fill="transparent"/>
  <rect id="hotspot-scheinwerfer" x="1500" y="80" width="100" height="120" fill="transparent"/>
  <rect id="hotspot-souffleurkasten" x="880" y="593" width="160" height="99" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Kolben im Stück | auf der Bühne bei (760,670), Blick nach vorn | hinter der Brüstung (Basislinie 700), unten verdeckt |
| Kolben sonst | (1620,900) | Fläche frei, rechter Logenvorhang beginnt erst bei x 1730 |
| Lio | tritt bei (330,860) ein, öffnet den Vorhang von (960,1010) aus | dort steht er vor der Stuhlreihe |
| Brüstung | Oberkante y 600 | Ab hier ist eine Figur auf der Bühne verdeckt |
| Stuhlreihe | Mittelebene, Basislinie 960 | Wer bei y 880 dahinter geht, ist halb verdeckt |

## Zustände

| Teil | Art | Aus-Zustand |
|---|---|---|
| `vorhang-zu`, `vorhang-offen` | Paar | – |
| `spot` | nur an (Scheinwerfer eingeschaltet) | Gehäuse mit dunkler Linse |
| `kulisse-sterne`, `girlande` | immer sichtbar, animiert | – |

Die Kulisse liegt hinter dem Vorhang. Bei geschlossenem Vorhang ist sie verdeckt, bei offenem zu sehen.

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 5 Teile, 5 Hotspots, 2 Mittelebenen, kein weiteres `data-part`.
- [ ] Kolben bei (760,670) ist unterhalb der Brüstungskante verdeckt, Oberkörper und Kopf sind frei.
- [ ] Offener Vorhang lässt x 640–1280 frei, geschlossener Vorhang deckt die Kulisse ganz.
- [ ] Der Spot trifft die Bühnenmitte und ist so durchscheinend, dass Kolben darin gut lesbar bleibt.
- [ ] Die Girlande wippt um ihre Mitte (960,170), ohne dass ein Ende in die Bühnenöffnung fällt.
- [ ] Die Sterne bewegen sich nur senkrecht an ihren Schnüren.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Bühne“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Gerüst `demo/rooms/buehne/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/buehne/room.svg`.
