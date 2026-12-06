# Briefing Raum: galerie „Saal der Tiefe“

> **Abgleich offen:** Hotspots und Teile stammen aus [raeume.md](raeume.md#galerie-saal-der-tiefe) und dem Vertrag des Demo-Pakets. Nach der Integration wird diese Liste gegen die fertige `demo/rooms/galerie/room.json` abgeglichen.

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/galerie/room.svg`.

## Rolle in der Demo

- Zeigt Laufen, Wegsuche, Tiefe und Zeichenreihenfolge.
- Die Figur schrumpft auf dem Weg nach hinten auf die Hälfte. Die Fluchtperspektive muss das glaubhaft machen.
- Lio sucht sich den Weg im Zickzack um drei Vitrinen und zwei Statuen.
- Hubert fegt quer durch den Saal, verschwindet halb hinter der rechten Statue und ganz hinter dem Vorhang.
- Hier liegt das erste Siegel, im Lichtkegel am Ende des Saals.

## Block „Galerie“

```
Saal der Tiefe: eine lange, feierliche Bildergalerie in starker Zentralperspektive. Still wie eine Bibliothek.
Die Rückwand ist klein und weit weg, Seitenwände, Decke und Bodenfugen laufen auf sie zu.
Lichtquelle ist ein Oberlicht in der Decke. Ein warmer Lichtkegel fällt von dort schräg auf den Boden
vor der Rückwand. Genau dort, in seinem hellsten Fleck, liegt später das Siegel (setzt das Spiel ein).
An der Rückwand ein großes Gemälde im Goldrahmen: Es zeigt diesen Saal, darin wieder das Gemälde,
darin wieder den Saal, immer kleiner. Eine Studie in Fluchtpunkt.
An den Seitenwänden weitere Bilder als dunkle Rahmen ohne Leuchtfarbe.
Die Tür zum Foyer sitzt perspektivisch in der linken Wand, daneben ein kleines Museumsschild.
An der rechten Wand eine Marmorbüste auf einem Wandsockel. Sie schaut leicht beleidigt, weil niemand sie fragt.
Drei flache Glasvitrinen stehen im Zickzack im Raum. Glas #bfe9f5 mit 35 % Deckkraft, Kante #d8f6ff.
In Vitrine 1 liegt ein einzelner leuchtender Pixel. In Vitrine 2 ein Modell der begehbaren Fläche:
ein Polygon mit einem Loch. In Vitrine 3 eine Landkarte mit gestrichelter Route.
Zwei Statuen auf Sockeln: links ein Wanderer mit Stab, der entschlossen in die falsche Richtung zeigt.
Rechts eine Figur, die mit einem Zollstock ihre eigene Größe misst.
Vorn rechts hängt ein schwerer Samtvorhang ins Bild. Vorn links steht eine Absperrung:
zwei Pfosten mit Messingknauf, dazwischen eine Samtkordel, links fest, rechts nur lose eingehängt.

Technische Vorgaben Raum galerie (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-statue-links,
  layer-mid-statue-rechts, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Decke von y 0 bis zur Rückwand, Oberlicht x 870–1050, y 40–120 im Himmelsverlauf.
  Rückwand x 660–1260, y 160–620, hellster Punkt um (960,330).
  Seitenwände links von x 0 bis 660 und rechts von x 1260 bis 1920, zur Rückwand hin heller.
  Gemälde mit Goldrahmen #ffcf6b oder Kupfer #c9824a genau auf x 840–1080, y 300–520.
  Foyertür in der linken Wand genau auf der Form (150,1007) (150,690) (330,590) (330,870), Öffnung dunkel.
  Schild in der linken Wand genau auf der Form (440,640) (440,575) (500,555) (500,615).
  Büste auf Wandsockel genau in x 1300–1380, y 520–690.
  Boden: Trapez (660,620) (1260,620) (1866,1080) (54,1080), Fugen laufen auf die Rückwand zu.
  Vitrine 1 genau auf dem Loch (990,665) (1130,665) (1138,715) (982,715).
  Vitrine 2 genau auf dem Loch (740,750) (920,750) (928,815) (732,815).
  Vitrine 3 genau auf dem Loch (940,850) (1140,850) (1150,925) (930,925).
  Jede Vitrine ist ein flacher Glaskasten auf niedrigem Sockel und ragt nicht über ihr Loch hinaus,
  auch nicht nach oben. Sonst überdeckt sie Figuren, die dahinter stehen, falsch.
  Teil lichtkegel, zuletzt in dieser Ebene: Trapez (880,40) (1040,40) (1100,660) (820,660),
  warmes Licht #ffe2a6, Deckkraft oben etwa 35 %, unten weich auslaufend.
- layer-mid-statue-links (Basislinie 830): Sockel x 540–690, y 790–830 genau auf dem Loch
  (550,790) (680,790) (690,830) (540,830). Statue darauf, Oberkante etwa y 540.
- layer-mid-statue-rechts (Basislinie 930): Sockel x 1230–1410, y 880–930 genau auf dem Loch
  (1240,880) (1400,880) (1410,930) (1230,930). Statue darauf, Oberkante etwa y 574.
  Die Statue ist von y 690 bis 880 mindestens 120 breit, damit sie eine Figur dahinter sichtbar verdeckt.
  Oberhalb von y 690 bleibt sie links von x 1300 und lässt die Büste frei.
- layer-foreground, von hinten nach vorn:
  Vorhang rechts: Innenkante zwischen x 1600 und 1660, deckend bis x 1920, von y 0 bis 1080.
  Zwei Kordelpfosten x 372–388 und x 632–648, y 968–1080, Fuß verbreitert.
  Teil kordel: Samtkordel von (388,968) nach (632,968), hängt in der Mitte bis y 1000 durch,
  rechts mit einem losen Haken statt fester Öse. Drehpunkt (388,968).
  Messingknäufe #c9824a, Radius 10, bei (380,962) und (640,962). Danach die Vignette.
- Begehbare Fläche, freier Boden: (660,620) (1260,620) (1840,1060) (80,1060), ohne die fünf Löcher.
- Teile, genau diese 2: lichtkegel, kordel.
- Hotspots, wörtlich als letzte Gruppe:
<g id="hotspots">
  <path id="hotspot-tuer-foyer" d="M150,1007 L150,690 L330,590 L330,870 Z" fill="transparent"/>
  <path id="hotspot-schild-tiefe" d="M440,640 L440,575 L500,555 L500,615 Z" fill="transparent"/>
  <rect id="hotspot-gemaelde" x="840" y="300" width="240" height="220" fill="transparent"/>
  <rect id="hotspot-vitrine-1" x="982" y="665" width="156" height="50" fill="transparent"/>
  <rect id="hotspot-vitrine-2" x="732" y="750" width="196" height="65" fill="transparent"/>
  <rect id="hotspot-vitrine-3" x="930" y="850" width="220" height="75" fill="transparent"/>
  <rect id="hotspot-bueste" x="1300" y="520" width="80" height="170" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Siegel | setzt das Spiel bei (960,640) ein, etwa 38 hoch | mitten im Lichtkegel, nicht übermalen |
| Hubert | Start (1450,990), hinter der Statue (1320,860), hinter dem Vorhang (1770,1040) | Zwischensequenz `hubert-rundgang` |
| Kolben | (560,930), vor der linken Statue, hinter der Kordel | Kordel kreuzt ihre Beine, das ist gewollt |
| Lio | tritt bei (380,985) ein | Absperrung bleibt links davon im Vordergrund |
| Tiefe | Skalierung 0,45 bei y 620, 1,1 bei y 1060 | Perspektive muss zu diesem Größensprung passen |

## Zustände

Keine Paare. `lichtkegel` pulsiert in der Deckkraft, `kordel` schwingt um den linken Pfosten. Beide sind immer sichtbar.

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 2 Teile, 7 Hotspots, 2 Mittelebenen, kein weiteres `data-part`.
- [ ] Hubert bei (1770,1040) ist vom Vorhang ganz verdeckt.
- [ ] Hubert bei (1320,860) ist von der rechten Statue sichtbar teilweise verdeckt.
- [ ] Die Büste ist ganz zu sehen, die rechte Statue ragt nicht in ihre Box.
- [ ] Keine Vitrine ragt über ihr Loch hinaus. Eine Figur direkt hinter einer Vitrine wirkt nicht, als stünde sie davor.
- [ ] Das Siegel bei (960,640) liegt sichtbar im hellsten Teil des Lichtkegels.
- [ ] Die Kordel schwingt um den linken Pfosten. Der lose Haken rechts lässt das Schwingen gewollt wirken.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Galerie“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Gerüst `demo/rooms/galerie/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/galerie/room.svg`.
