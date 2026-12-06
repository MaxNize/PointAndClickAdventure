# Briefing Raum: werkstatt „Werkstatt der Dinge“

> **Abgleich offen:** Hotspots und Teile stammen aus [raeume.md](raeume.md#werkstatt-werkstatt-der-dinge) und dem Vertrag des Demo-Pakets. Nach der Integration wird diese Liste gegen die fertige `demo/rooms/werkstatt/room.json` abgeglichen.

Teil des [Briefings für Claude Design](briefing-uebersicht.md), gemeinsame Regeln in [Räume](briefing-raeume.md). Zielpfad: `demo/rooms/werkstatt/room.svg`.

## Rolle in der Demo

- Zeigt Gegenstände, Inventar, Anwenden, Geben und Kombinieren.
- Der Spender gibt Zahnräder aus, das Fass Funkenpulver, die Siegelpresse braucht ein geöltes Zahnrad.
- Die Presse ist das Rätsel des Raums: erst kaputt und quietschend, nach der Reparatur stampft sie und sprüht Funken.
- Hubert zieht hierher um und sucht seine Ölkanne (setzt das Spiel als Gegenstand ein).

## Block „Werkstatt“

```
Werkstatt der Dinge: eine gemütliche, ölige Museumswerkstatt voller Kram. Hier wird repariert, was ausgestellt wird.
Rückwand aus Ziegeln, oben ein Deckenbalken. Lichtquelle ist ein großes Bogenfenster mit Sprossen in der Mitte,
davor eine Fensterbank. Abendlicht fällt warm auf die Werkbank darunter.
Links an der Wand der Zahnradspender: ein Kaugummiautomat für Zahnräder, Glaskugel voller Zahnräder in Eisen #b8c0cc,
Kurbel aus Messing, Ausgabeschacht unten. Ein Schildchen deutet „max. 3“ an, als Pfad.
Davor auf dem Boden ein Fass Funkenpulver: Deckel einen Spalt offen, darin glüht orangefarbenes Pulver #ff9a4f.
Auf dem Fass ein Warnzeichen mit Funken als Pfad.
Darüber dreht sich ein großes Zahnrad an der Wand, nur zur Zierde, aber sehr stolz darauf.
Rechts die Siegelpresse: eine gusseiserne Spindelpresse mit Handrad, Stempel und Amboss, größer als ein Mensch.
Solange sie kaputt ist, hängt der Stempel schief und verkantet, Quietschlinien zucken um den Kopf.
Repariert steht der Stempel gerade und stampft. Am Amboss sprühen Funken in #ffd84a und #ff8a2a.
In der Mitte die lange Werkbank mit Schraubstock, Hammer und Zange als Silhouetten.
Rechts hinten die Tür zum Foyer als Rundbogen. Mittig über der Werkbank das Museumsschild.
Vorn links eine Holzkiste, vorn rechts hängt eine Kette mit Haken von der Decke.
Kleine Regale an der Wand mit Dosen und Gläsern, ohne Leuchtfarbe.

Technische Vorgaben Raum werkstatt (verbindlich):
- Oberste Gruppen in dieser Reihenfolge: layer-background, layer-mid-werkbank, layer-foreground, hotspots.
- layer-background, von hinten nach vorn:
  Ziegelwand bis y 760, Deckenbalken y 60–92.
  Bogenfenster x 760–1160, y 110–330 im Himmelsverlauf, hellster Punkt der Wand um (960,260).
  Fensterbank x 740–1180, y 330–348.
  Museumsschild genau auf x 900–1020, y 370–430.
  Teil zahnrad-wand: Zahnrad mit Achse genau in der Mitte (510,250), Radius 80. Drehpunkt (510,250).
  Spender an der Wand genau in x 180–320, y 430–650.
  Fass genau in x 360–480, y 610–760, steht auf der Wandkante y 760.
  Siegelpresse genau in x 1260–1480, y 360–760, Fuß auf y 760.
  Teil presse-steht: Stempel verkantet, innerhalb x 1310–1430, y 420–600.
  Teil presse-laeuft: derselbe Stempel gerade, innerhalb x 1310–1430, y 420–600.
  Die Animation schiebt presse-laeuft senkrecht. Was dabei stillsteht, gehört nicht ins Teil.
  Teil quietsch-linien: Quietschlinien links und rechts vom Pressenkopf, x 1240–1500, y 380–460,
  spiegelgleich um (1370,420). Drehpunkt (1370,420).
  Teil funken: Funken am Amboss, x 1300–1440, y 560–640.
  Foyertür als Rundbogen genau auf der Form von hotspot-tuer-foyer (x 1590–1750, Scheitel y 470),
  Öffnung dunkel, Schwelle y 762.
  Boden ab y 760 mit Dielen, Lichtfleck vor der Werkbank.
- layer-mid-werkbank (Basislinie 860): Werkbank x 690–1230, Platte y 640–702.
  Hintere Beine enden bei y 800, vordere bei y 860, alle genau auf dem Loch
  (700,800) (1220,800) (1230,860) (690,860).
- layer-foreground: Kette mit Haken x 1798–1834, y 0–330. Kiste x 0–170, y 960–1080. Danach die Vignette.
- Begehbare Fläche, freier Boden: (120,760) (1800,760) (1900,1060) (20,1060), ohne das Loch der Werkbank.
- Teile, genau diese 5: zahnrad-wand, presse-steht, presse-laeuft, quietsch-linien, funken.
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
| Ölkanne | setzt das Spiel bei (560,935) ein | Boden dort frei halten |
| Hubert | (1480,920), vor der Presse | Fläche frei, Presse bleibt hinter ihm sichtbar |
| Kolben | (330,890), vor dem Spender | Fläche frei |
| Lio | tritt bei (1640,830) ein, steht an Spender (250,800), Fass (420,800), Presse (1370,800) | vor der Wand, nicht hinter der Werkbank |
| Werkbank | Mittelebene, Basislinie 860 | Wer bei y 780 dahinter läuft, ist bis zur Hüfte verdeckt |

## Zustände

| Teil | Art | Aus-Zustand |
|---|---|---|
| `presse-steht`, `presse-laeuft` | Paar | – |
| `quietsch-linien` | nur an (solange die Presse kaputt ist) | nichts |
| `funken` | Sichtbarkeit laut `room.json`, Deckkraft animiert | nichts |
| `zahnrad-wand` | immer sichtbar, dreht sich | – |

## Abnahme-Checkliste

- [ ] Checkliste aus [Räume](briefing-raeume.md#abnahme-checkliste) bestanden.
- [ ] 5 Teile, 5 Hotspots, 1 Mittelebene, kein weiteres `data-part`.
- [ ] `presse-steht` und `presse-laeuft` sitzen an derselben Stelle am Pressenrahmen, der Rahmen selbst ist kein Teil.
- [ ] Das Wandzahnrad dreht sich um seine Achse, ohne zu eiern.
- [ ] Die Quietschlinien wackeln spiegelgleich um den Pressenkopf.
- [ ] Spender, Fass und Presse tragen Leuchtfarbe und sind ohne Hotspot-Anzeige als klickbar zu erkennen.
- [ ] Eine Figur hinter der Werkbank (y 780) ist bis zur Platte verdeckt, davor (y 900) ganz sichtbar.

## So übergibst du das an Claude Design

Block „Stil“ aus der [Übersicht](briefing-uebersicht.md#block-stil), dann Block „Werkstatt“ von oben, dann [Block „Raum, gemeinsam“](briefing-raeume.md#block-raum-gemeinsam). Gerüst `demo/rooms/werkstatt/room.svg` als Lageplan anhängen. Ergebnis zurück nach `demo/rooms/werkstatt/room.svg`.
