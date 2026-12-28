# Briefing Raum: werkstatt „Werkstatt der Dinge“

Teil des [Asset-Briefings der Demo](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/werkstatt/room.svg`. Abgeglichen mit `demo/rooms/werkstatt/room.json` und `room.svg`. Die [Raumdaten](#raumdaten) unten sind die Referenz für Lage, Logik und Zustände.

## Rolle in der Demo

- Zeigt Gegenstände, Inventar, Anwenden, Geben und Kombinieren.
- Der Spender gibt Zahnräder aus (höchstens drei), das Fass Funkenpulver (unbegrenzt), die Siegelpresse braucht ein geöltes Zahnrad.
- Die Presse ist das Rätsel des Raums: erst kaputt und quietschend, nach der Reparatur stampft sie und sprüht Funken.
- Hubert zieht hierher um und sucht seine Ölkanne (setzt das Spiel als Gegenstand ein).

## Block „Werkstatt“

```
Werkstatt der Dinge: eine gemütliche, ölige Museumswerkstatt voller Kram. Hier wird repariert, was ausgestellt wird.
Rückwand aus Ziegeln mit Wandpfeilern, oben ein Deckenbalken und eine Rohrleitung, die in die Presse mündet,
am Fallrohr ein Manometer. Lichtquelle ist ein großes Bogenfenster mit Sprossen in der Mitte, dahinter die Stadt
im Gegenlicht, davor eine Fensterbank mit Kram. Abendlicht fällt in Bahnen warm auf die Werkbank darunter.
Links und rechts vom Fenster kleine Regale mit Dosen, links darüber der Bauplan des Uhrwerkvogels, rechts oben
eine Werkstattuhr. Ganz links ein hohes Regal im Dunkeln, rechts neben der Tür gestapelte Kisten.
Links an der Wand der Zahnradspender: ein Kaugummiautomat für Zahnräder, Glaskugel voller goldener Zahnräder,
Kurbel aus Messing rechts, Ausgabeschacht unten. Auf seinem Schildchen ein Zahnrad und drei Punkte, als Pfad.
Ein Riemen läuft vom großen Wandzahnrad darüber zum Spender. Das Wandzahnrad dreht sich und ist sehr stolz darauf.
Davor auf dem Boden ein Fass Funkenpulver: Deckel einen Spalt offen, darin glüht orangefarbenes Pulver #ff9a4f,
ein paar Funken springen heraus. Auf dem Fass eine Warnraute mit Flamme. Daneben eine Kiste mit Zahnrädern.
Rechts die Siegelpresse: eine gusseiserne Spindelpresse mit Stempel und Amboss, größer als ein Mensch,
das Handrad liegt vorn auf dem Querhaupt. Die Spindel läuft in einer festen Spindelmutter unter dem Querhaupt,
von dort führt eine Welle zum Getriebe am rechten Holm mit einem Lager für ein Zahnrad.
Solange die Presse kaputt ist, hängt der Stempel schief mit einem Schildchen (Schraubenschlüssel) daneben,
das Lager ist leer, Quietschlinien zucken um den Kopf.
Repariert steht der Stempel gerade und stampft, im Lager glänzt das geölte Zahnrad.
Am Amboss sprühen Funken in #ffd84a und #ff8a2a.
Über der Werkbank eine Werkzeugwand. Rechts davon ein Schattenbrett mit Umrissen in Kupfer:
Ein Umriss ist leer, er hat die Form der Ölkanne: Bauch auf Fußleiste, Hals mit Knauf, Tülle schräg nach
rechts oben, Henkel links. Darüber ein leerer Haken. Zwischen Presse und Tür steht Huberts Spind.
In der Mitte die lange Werkbank mit Schublade, Schraubstock, Hammer, Zahnradhaufen, Schraubenglas und einem
halbfertigen Uhrwerkvogel, darunter ein Zwischenboden mit Kram.
Rechts hinten die Tür zum Foyer als Rundbogen, darüber ein Wegweiser mit Kuppel. Mittig über der Werkbank das
Museumsschild. Vorn links eine Holzkiste mit Zahnrad und Blechdose, vorn rechts hängt eine Kette mit Haken.
Auf dem Boden zwei Ölflecken: einer vor der Presse, einer dort, wo die Ölkanne steht.

Technische Vorgaben Raum werkstatt (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-werkbank, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Ziegelwand bis y 760, Deckenbalken y 60–92, Wandpfeiler x 140–160 und x 1560–1580.
  Rohrleitung unter der Decke bei y 104–118, sie knickt rund bei x 1356–1370 nach unten bis zum Flansch
  auf dem Querhaupt (y 352). Manometer am Fallrohr, Mitte (1392,248), Radius 14.
  Bogenfenster x 760–1160, Scheitel y 140, unten y 330, im Himmelsverlauf mit Stadt im Gegenlicht und
  Sonne (1010,280). Ziegelbogen darüber x 734–1186 bis y 118. Hellster Punkt der Wand um (960,260).
  Fensterbank x 740–1180, y 330–348.
  Regal links x 600–740, y 382–450, darüber Bauplan x 624–734, y 196–284.
  Regal rechts x 1172–1212, y 392–440, endet vor den Quietschlinien. Uhr (1264,214), Radius 25.
  Hohes Regal ganz links x 20–130, y 300–760. Kisten rechts x 1772–1886, y 628–760.
  Museumsschild genau auf x 900–1020, y 370–430.
  Werkzeugwand x 716–994, y 456–616. Schattenbrett x 1002–1200, y 462–606, drei Umrisse mit Werkzeug,
  der leere Ölkannen-Umriss etwa x 1044–1106, y 500–562: Form wie demo/items/oelkanne/world.svg ohne
  Tropfen und Band, Kupferkante #c9824a außen, Fläche #4a2c33. Leerer Haken darüber bei (1076,495).
  Foyertür als Rundbogen genau auf der Form von hotspot-tuer-foyer (x 1590–1750, Scheitel y 470),
  Öffnung dunkel, Schwelle y 762, Wegweiser x 1652–1688, y 438–460. Spind x 1494–1552, y 540–760.
  Boden ab y 760 mit Dielen, Lichtfleck vor der Werkbank, Ölflecken um (590,944) und (1380,790).
  Teil zahnrad-wand: Zahnrad mit Achse genau in der Mitte (510,250), Radius 80. Drehpunkt (510,250).
  Riemen, Riemenscheibe, Lagerbock (x 444–576, bis y 356) und Ehrenrosette (548,362) sind feste Grafik,
  nicht Teil des Zahnrads. Der Riemen läuft zur Riemenscheibe des Spenders bei (250,440).
  Spender an der Wand genau in x 180–320, y 430–650, Glaskugel (250,500) Radius 46, Kurbel bis x 325.
  Fass genau in x 360–480, y 610–760, steht auf der Wandkante y 760.
  Kiste x 494–574, y 698–760, Zahnräder darauf bis y 671.
  Siegelpresse genau in x 1260–1480, y 360–760, Fuß auf y 760. Querhaupt x 1262–1478, y 362–410,
  Holme x 1276–1302 und 1438–1464, y 416–688, Amboss x 1310–1430, y 646–694.
  Handrad auf dem Querhaupt, Mitte (1370,387), Radius 20, feste Grafik innerhalb hotspot-siegelpresse.
  Welle bei y 458 vom Getriebe zur Spindel, vor den Teilen gezeichnet. Spindelmutter x 1352–1388,
  y 408–477, mit Lager (1390,458): feste Grafik in layer-background, nach den Teilen gezeichnet, nicht im Teil.
  Getriebe am rechten Holm: Gehäuse Radius 32 mit sechs Schrauben, Zahnrad in Gold,
  Mitte (1452,486), Radius 24, feste Grafik.
  Teil presse-steht: Stempel verkantet (6 Grad gekippt um (1370,410)), innerhalb x 1324–1438,
  y 402–582, mit Schildchen x 1324–1353, y 468–503. Dazu das leere Lager: dunkle Scheibe Radius 26
  auf (1452,486) mit gestricheltem Zahnrad-Umriss, die das Getriebe-Zahnrad verdeckt.
  Teil presse-laeuft: derselbe Stempel gerade, innerhalb x 1318–1422, y 404–578.
  Die Animation schiebt presse-laeuft senkrecht. Was dabei stillsteht, gehört nicht ins Teil.
  Teil funken: Funkenschein und Funken am Amboss, x 1300–1440, y 586–664.
  Teil quietsch-linien: Quietschlinien links und rechts vom Pressenkopf, x 1228–1512, y 382–438,
  spiegelgleich zur Senkrechten x 1370. Drehpunkt (1370,420).
- layer-mid-werkbank (Basislinie 860): Werkbank x 690–1230, Platte y 640–702.
  Hintere Beine x 712–732 und 1188–1208, y 700–800, vordere x 692–718 und 1202–1228 bis y 860,
  alle auf dem Loch (700,800) (1220,800) (1230,860) (690,860).
  Zwischenboden y 782–816 mit Kram ab y 762. Werkzeug und Uhrwerkvogel stehen auf der Platte.
- layer-foreground: Kette mit Haken x 1798–1836, y 0–334. Kiste x 0–170, y 960–1080,
  darauf ein Zahnrad und eine Blechdose bis y 920. Danach die Vignette.
- Farben nur aus der Artstyle-Palette. Einzige Fremdfarbe: #000000 in der Vignette (bis 25 %).
  Schattier- und Glanztöne sind Palettenfarben mit Deckkraft: Schatten #140e10, Glanz und Staub #fff8e0, #ffe2a6.
- Begehbare Fläche, freier Boden: (120,760) (1800,760) (1900,1060) (20,1060), ohne das Loch der Werkbank.
- Teile, genau diese 5: zahnrad-wand, presse-steht, presse-laeuft, funken, quietsch-linien.
- Hotspots, wörtlich als letzte Gruppe:
<g id="hotspots">
  <path id="hotspot-tuer-foyer" d="M1590,762 L1590,500 Q1670,440 1750,500 L1750,762 Z" fill="transparent"/>
  <rect id="hotspot-schild-dinge" x="900" y="370" width="120" height="60" fill="transparent"/>
  <rect id="hotspot-spender" x="180" y="430" width="140" height="220" fill="transparent"/>
  <rect id="hotspot-fass" x="360" y="610" width="120" height="150" fill="transparent"/>
  <rect id="hotspot-siegelpresse" x="1260" y="360" width="220" height="400" fill="transparent"/>
</g>
```

## Lage auf einen Blick

| Was | Wo | Warum |
|---|---|---|
| Ölkanne | setzt das Spiel bei (560,935) ein | Boden dort frei halten, Ölfleck darunter |
| Hubert | (1540,930), rechts vor der Presse | Fläche frei, Presse bleibt hinter ihm sichtbar |
| Kolben | (330,890), vor dem Spender | Fläche frei |
| Lio | tritt bei (1640,830) ein, steht links neben dem Spender (150,800) und links neben der Presse (1240,800), beide Male mit Blick nach rechts, vor dem Fass (420,800) mit Blick nach hinten | vor der Wand, nicht hinter der Werkbank; neben dem Spender verdeckt er ihn nicht |
| Werkbank | Mittelebene, Basislinie 860 | Wer bei y 780 dahinter läuft, ist bis zur Hüfte verdeckt |

## Raumdaten

Stand der `room.json`. Fläche und Loch stehen oben im Block. Tiefe far `y 760, scale 0.7`, near `y 1060, scale 1.0`. Spawn `von-foyer` (1640,830) left.

| Hotspot | Name | `walkTo`, Blick | Verben, Logik |
|---|---|---|---|
| `hotspot-tuer-foyer` | Zur Rotunde | (1670,790) back | `exit` foyer / `von-werkstatt`, `look` |
| `hotspot-schild-dinge` | Museumsschild | (960,890) back | `look`, `use` dreht eine kleine Sanduhr um (10 s) oder hält sie an |
| `hotspot-spender` | Zahnrad-Spender | (150,800) right, links daneben, damit Lio ihn nicht verdeckt | `use`: `addItem zahnrad`, ab dem vierten meldet die Engine `inventory.quest-limit`. `useItem` zahnrad, zahnrad-geoelt |
| `hotspot-fass` | Funkenpulver-Fass | (420,800) back | `take`: `addItem funkenpulver` (unbegrenzt), `use`, `talk` |
| `hotspot-siegelpresse` | Siegelpresse | (1240,800) right | `look`, `use` mit `if` auf `werkstatt.presse-repariert`, `open`. `useItem.zahnrad-geoelt`: `removeItem`, `setFlag werkstatt.presse-repariert`, `wait 1200`, `addItem siegel`, `setFlag siegel.werkstatt`. `useItem` zahnrad, oelkanne, siegel: Hinweise |

| Teil | Ebene | Sichtbar | Animation |
|---|---|---|---|
| `zahnrad-wand` | `layer-background` | immer | `rotate`, 12 s, `origin` (510,250), `linear` |
| `presse-steht` | `layer-background` | `not werkstatt.presse-repariert` | – |
| `quietsch-linien` | `layer-background` | `not werkstatt.presse-repariert` | `scaleX`, 1,4 s, `origin` (1370,420) |
| `presse-laeuft` | `layer-background` | `werkstatt.presse-repariert` | `y`, 1,6 s, `in`/`out` |
| `funken` | `layer-background` | `werkstatt.presse-repariert` | `opacity`, 1,6 s, `out` |

Platzierungen: `oelkanne` (560,935), `walkTo` (480,945), `visibleIf` `hubert.in-werkstatt`, eigene Verben `look`, `take` (`pickUp` plus Satz), `talk`, `use`. `kolben` (330,890) right, `walkTo` (420,900), `talk` gibt Hinweise je nach Stand. `hubert` (1540,930) left, `walkTo` (1440,940), `visibleIf` `hubert.in-werkstatt`, `talk` → Dialog `hubert-werkstatt`, `give.oelkanne`: nur mit geöltem Zahnrad oder reparierter Presse `removeItem oelkanne`, `setFlag hubert.erlaubnis`, sonst ein Hinweis. `onEnter`: Begrüßung beim ersten Besuch (`werkstatt.besucht`), solange Hubert noch in der Galerie ist, ein Hinweis von Kolben.

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 5 Teile, 5 Hotspots, 1 Mittelebene, kein weiteres `data-part`.
- [ ] `presse-steht` und `presse-laeuft` sitzen an derselben Stelle am Pressenrahmen, der Rahmen selbst ist kein Teil.
- [ ] Mit `presse-steht` ist das Lager leer, ohne ist das goldene Getriebe-Zahnrad zu sehen.
- [ ] Das Wandzahnrad dreht sich um seine Achse, ohne zu eiern.
- [ ] Die Quietschlinien wackeln spiegelgleich um den Pressenkopf.
- [ ] Spender, Fass und Presse tragen Leuchtfarbe und sind ohne Hotspot-Anzeige als klickbar zu erkennen.
- [ ] Eine Figur hinter der Werkbank (y 780) ist bis zur Platte verdeckt, davor (y 900) ganz sichtbar.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Werkstatt“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Die aktuelle `demo/rooms/werkstatt/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/werkstatt/room.svg`.
