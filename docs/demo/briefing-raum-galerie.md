# Briefing Raum: galerie „Saal der Tiefe“

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/galerie/room.svg`. Abgeglichen mit `demo/rooms/galerie/room.json` und `room.svg`. Die [Raumdaten](#raumdaten) unten sind die Referenz für Lage, Logik und Zustände.

## Rolle in der Demo

- Zeigt Laufen, Wegsuche, Tiefe und Zeichenreihenfolge.
- Die Figur schrumpft auf dem Weg nach hinten von 110 auf 45 Prozent. Die Fluchtperspektive muss das glaubhaft machen.
- Lio sucht sich den Weg im Zickzack um drei Vitrinen und zwei Statuen.
- Hubert fegt quer durch den Saal, verschwindet halb hinter der rechten Statue und ganz hinter dem Vorhang.
- Hier liegt das erste Siegel, im Lichtkegel am Ende des Saals.

## Block „Galerie“

```
Saal der Tiefe: eine lange, feierliche Bildergalerie in starker Zentralperspektive. Still wie eine Bibliothek.
Die Rückwand ist klein und weit weg, Seitenwände, Deckenbalken und Bodenfliesen laufen auf sie zu.
Lichtquelle ist ein Oberlicht in der Decke. Ein warmer Lichtkegel fällt von dort auf den Boden vor der Rückwand,
darin tanzen Staubkörnchen. Im hellsten Fleck liegt ein kleines Kissen: Dort setzt das Spiel später das Siegel ein.
An der Rückwand das Gemälde „Fluchtpunkt“ im Goldrahmen: ein Weg mit Bäumen und drei Wanderern,
die nach hinten immer kleiner werden. Daneben kleine Rahmen: Hubert mit Besen, vier Siegel, eines davon in Gold.
Linke Wand: die Tür zur Rotunde in Perspektive, ein kleines Museumsschild und das Porträt der Gründerin
mit Hochsteckfrisur und Bleistift. Ihre Augen leuchten golden und blinzeln ab und zu.
Rechte Wand: ein Stillleben mit Ölkanne, Apfel und Zahnrad, darunter die Büste von Professor Polygon
auf einer Wandkonsole. Sogar seine Nase hat nur drei Ecken. Er schaut beleidigt, weil niemand ihn fragt.
Drei flache Glasvitrinen stehen im Zickzack im Raum. Glas #bfe9f5 mit 35 % Deckkraft, Kante #d8f6ff.
Vitrine 1 (hinten): ein Riesenstiefel. Vitrine 2: der Kompass der Wegsuche. Vitrine 3 (vorn): ein Lineal.
Zwei Statuen auf Sockeln: links „Der Perspektivist“, der den Saal mit einem leeren Bilderrahmen einrahmt.
Rechts die „Göttin der Geometrie“ mit Zirkel und breitem Mantel, hinter dem sogar Hubert verschwindet.
Vorn rechts hängt ein schwerer Samtvorhang mit Raffhalter ins Bild. Vorn links eine Topfpalme
und eine Absperrung: zwei Pfosten mit Messingknauf, dazwischen eine rote Samtkordel, rechts nur lose eingehängt.

Technische Vorgaben Raum galerie (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-statue-links,
  layer-mid-statue-rechts, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Decke mit Balken, Oberlicht x 870–1050, y 40–120 im Himmelsverlauf.
  Rückwand x 660–1260, y 160–620, hellster Punkt um (960,330).
  Seitenwände links von x 0 bis 660 und rechts von x 1260 bis 1920, zur Rückwand hin heller.
  Gemälde mit Goldrahmen #ffcf6b oder Kupfer #c9824a genau auf x 840–1080, y 300–520.
  Porträt der Gründerin in der linken Wand, Rahmen (380,250) (520,286) (520,460) (380,456).
  Teil augen: zwei goldene Augen #ffcf6b im Porträt bei (443,360) und (459,361), je etwa 6 × 5.
  Drehpunkt (451,360), das Teil wird zum Blinzeln senkrecht gestaucht.
  Foyertür in der linken Wand genau auf der Form (150,1007) (150,690) (330,590) (330,870), Öffnung dunkel.
  Schild in der linken Wand genau auf der Form (440,640) (440,575) (500,555) (500,615).
  Stillleben in der rechten Wand, Rahmen (1540,250) (1400,286) (1400,460) (1540,456).
  Büste auf Wandkonsole genau in x 1434–1504, y 554–736, mit Messingschild unter der Konsole.
  Sie hängt an der Wand, kein Fuß auf dem Boden.
  Boden: Trapez (660,620) (1260,620) (1866,1080) (54,1080), Fliesen laufen auf die Rückwand zu.
  Siegelkissen: flache rote Ellipse etwa 44 × 11 um (960,641).
  Vitrine 1 genau auf dem Loch (990,665) (1130,665) (1138,715) (982,715).
  Vitrine 2 genau auf dem Loch (740,750) (920,750) (928,815) (732,815).
  Vitrine 3 genau auf dem Loch (940,850) (1140,850) (1150,925) (930,925).
  Jede Vitrine ist ein flacher Glaskasten auf niedrigem Sockel und ragt nicht über ihr Loch hinaus,
  auch nicht nach oben. Sonst überdeckt sie Figuren, die dahinter stehen, falsch.
- layer-mid-statue-links (Basislinie 830): Sockel x 540–690, y 790–830 genau auf dem Loch
  (550,790) (680,790) (690,830) (540,830). Statue darauf, Oberkante etwa y 540, höchstens bis x 722.
- layer-mid-statue-rechts (Basislinie 930): Sockel x 1230–1410, y 880–930 genau auf dem Loch
  (1240,880) (1400,880) (1410,930) (1230,930). Statue darauf, Oberkante etwa y 562.
  Die Statue ist von y 690 bis 880 mindestens 120 breit, damit sie eine Figur dahinter sichtbar verdeckt.
  Sie bleibt links von x 1420 und lässt die Büste frei.
- layer-foreground, von hinten nach vorn:
  Teil lichtkegel: Trapez (880,40) (1040,40) (1100,660) (820,660), warmes Licht #ffe2a6,
  oben etwa 35 % Deckkraft, unten weich auslaufend. Er liegt über allem, auch über den Figuren.
  Teil staub: etwa zehn Staubkörnchen #fff8e0, Radius 1,4 bis 2,2, verstreut im Kegel x 898–1042, y 129–601.
  Vorhang rechts: Innenkante zwischen x 1600 und 1660, deckend bis x 1920, von y 0 bis 1080, Raffhalter bei (1740,578).
  Topfpalme links vorn, Topf x 18–112, y 1008–1080.
  Zwei Kordelpfosten x 372–388 und x 632–648, y 968–1080, Fuß verbreitert.
  Teil kordel: Samtkordel von (388,968) nach (632,968), hängt in der Mitte bis y 1000 durch,
  rechts mit einem losen Haken statt fester Öse. Drehpunkt (388,968).
  Messingknäufe #c9824a, Radius 10, bei (380,962) und (640,962). Danach die Vignette.
- Begehbare Fläche, freier Boden: (660,620) (1260,620) (1840,1060) (80,1060), ohne die fünf Löcher.
- Teile, genau diese 4: augen, lichtkegel, staub, kordel.
- Hotspots, wörtlich als letzte Gruppe:
<g id="hotspots">
  <path id="hotspot-tuer-foyer" d="M150,1007 L150,690 L330,590 L330,870 Z" fill="transparent"/>
  <path id="hotspot-schild-tiefe" d="M440,640 L440,575 L500,555 L500,615 Z" fill="transparent"/>
  <rect id="hotspot-gemaelde" x="840" y="300" width="240" height="220" fill="transparent"/>
  <path id="hotspot-vitrine-1" d="M990,665 L1130,665 L1138,715 L982,715 Z" fill="transparent"/>
  <path id="hotspot-vitrine-2" d="M740,750 L920,750 L928,815 L732,815 Z" fill="transparent"/>
  <path id="hotspot-vitrine-3" d="M940,850 L1140,850 L1150,925 L930,925 Z" fill="transparent"/>
  <rect id="hotspot-bueste" x="1434" y="554" width="70" height="182" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Siegel | setzt das Spiel bei (960,640) ein, etwa 38 hoch | mitten im Lichtkegel, nicht übermalen |
| Hubert | Start (1450,990), dann (1290,982), hinter der Statue (1320,860), hinter dem Vorhang (1770,1040) | Zwischensequenz `hubert-rundgang` |
| Kolben | (560,930), vor der linken Statue, hinter der Kordel | Kordel kreuzt ihre Beine, das ist gewollt |
| Lio | tritt bei (380,985) ein, steht an der Büste bei (1395,792) | Absperrung bleibt links von ihm im Vordergrund |
| Tiefe | Skalierung 0,45 bei y 620, 1,1 bei y 1060 | Perspektive muss zu diesem Größensprung passen |

## Raumdaten

Stand der `room.json`. Fläche und Löcher stehen oben im Block. Tiefe far `y 620, scale 0.45`, near `y 1060, scale 1.1`. Spawn `von-foyer` (380,985) right.

| Hotspot | Name | `walkTo`, Blick | Verben, Logik |
|---|---|---|---|
| `hotspot-tuer-foyer` | Zur Rotunde | (300,950) left | `exit` foyer / `von-galerie`, `look`, `open` |
| `hotspot-schild-tiefe` | Museumsschild | (480,850) left | `look` erklärt Tiefenskalierung und Klick ins Leere, `take` |
| `hotspot-gemaelde` | Gemälde „Fluchtpunkt“ | (860,650) back | `look` (Exponat `hotspot.facing`), `take` mit Kolben, `use` |
| `hotspot-vitrine-1` bis `-3` | Riesenstiefel, Kompass, Lineal | (1060,735), (830,835), (1040,945) back | `look`, `open` („Vitrinen sind Löcher“), `take` |
| `hotspot-bueste` | Büste von Professor Polygon | (1395,792) right | `look`, `talk` mit `wait` und Kolben, `use` |

| Teil | Ebene | Sichtbar | Animation |
|---|---|---|---|
| `augen` | `layer-background` | immer | `scaleY` 1 → 0,1 → 1 am Ende von 5 s, `origin` (451,360) |
| `lichtkegel` | `layer-foreground` | immer | `opacity` 0,65 ↔ 1, 6 s, `inOut` |
| `staub` | `layer-foreground` | immer | `y` 0 → 26 und `opacity` 0,35 ↔ 0,9, 8 s, `inOut` |
| `kordel` | `layer-foreground` | immer | `rotate` ±0,8 Grad, 4 s, `origin` (388,968), `linear` |

Platzierungen: `siegel` (960,640), `walkTo` (900,660) seitlich, damit die Figur das Siegel nicht verdeckt, ohne eigene Verben (Nehmen = `pickUp`, setzt `item.galerie.siegel.taken`). `kolben` (560,930) right, `walkTo` (650,950), `talk` mit `if` auf das Siegel. `hubert` (1450,990) left, `walkTo` (1360,1000), `visibleIf` `not hubert.in-werkstatt`. `onEnter` beim ersten Besuch: `setFlag galerie.besucht`, zwei Sätze Kolben, `startCutscene hubert-rundgang`. Die Sequenz setzt am Ende `hubert.in-werkstatt`.

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 4 Teile, 7 Hotspots, 2 Mittelebenen, kein weiteres `data-part`.
- [ ] Hubert bei (1770,1040) ist vom Vorhang ganz verdeckt.
- [ ] Hubert bei (1320,860) ist von der rechten Statue sichtbar teilweise verdeckt.
- [ ] Die Büste ist ganz zu sehen, die rechte Statue ragt nicht in ihre Box.
- [ ] Keine Vitrine ragt über ihr Loch hinaus. Eine Figur direkt hinter einer Vitrine wirkt nicht, als stünde sie davor.
- [ ] Das Siegel bei (960,640) liegt sichtbar im hellsten Teil des Lichtkegels, der Kegel färbt Figuren dort warm ein.
- [ ] Die Augen blinzeln an Ort und Stelle, ohne zu springen.
- [ ] Die Kordel schwingt um den linken Pfosten. Der lose Haken rechts lässt das Schwingen gewollt wirken.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Galerie“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Die aktuelle `demo/rooms/galerie/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/galerie/room.svg`.
