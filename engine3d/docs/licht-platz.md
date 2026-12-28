# Licht am Platz am Incendium

Ergänzt [Licht und Bild](licht-und-bild.md) um den Platz aus Kapitel 1. **Der Stein macht seinen eigenen Abend:** Draußen ist heller, silberner Tag, aber der Stein steht vor der Sonne. Vor ihm ist es immer dämmrig und kalt, nur seine Risse glühen, und durch die Bögen des Rings leuchtet der Himmel.

## Modelle

Maße, Joche, Sonne und Mond stehen in `assets-src/platz-huelle/plan.ts`, alle anderen Modelle lesen sie dort.

| Asset | Inhalt | Licht |
|---|---|---|
| `platz-huelle` | Boden, Klickkörper, Orte für Feuer und Atem | gebacken |
| `platz-bruestung`, `platz-wachen` | Brüstung, Wachen, Feuerschalen | gebacken, die zwei fernen Wachen gemalt |
| `platz-ring`, `platz-mulde` | Mauer aus einzelnen Quadern, Mulde mit Schollen | gemalt, je eine Fassung für Tag und Nacht |
| `platz-himmel` | Himmel als Rund und hinter jedem offenen Bogen der Flügel | gemalt, Tag und Nacht |
| `platz-stein` | der Stein mit seinen Rissen | gemalt, **eine** Fassung für beide Zeiten |
| `platz-mondbogen` | Mauerstück mit zerbrochenem Bogen, nur für den Schatten | keins |

- **Warum Ring, Mulde und Stein gemalt sind:** `npm run licht` legt Messpunkte im Abstand von 0,5 m über alles, was gebackenes Licht bekommt. Mit dem Stein wären das rund 1,7 Millionen, mit dem Ring 600.000. Ohne beide sind es 62.000, und der Entwurf dauert eine halbe Minute. **Gib dem Ring oder dem Stein deshalb nie ein Material, das Raumlicht annimmt.**
- **Das Gemalte ist trotzdem gerechnet:** `platz-ring/daylight.ts` verfolgt beim Bau des Modells je Ecke 30 Strahlen und sammelt, was sie sieht: Himmel, Stein, Mauer, dazu Sonne, Feuer und Glut mit Schatten. Farben und Stärken stehen dort in `AIR`. Wer dort etwas ändert, baut nur das Modell neu.
- **Himmel hinter den Bögen:** Hinter den Flügeln läge im Durchblick der Stein. Eigene Himmelsflächen dicht hinter der Öffnung machen den Tag sichtbar. Mauer und Himmel lesen dieselben Maße (`platz-ring/opening.ts`).
- **Unten geschlossene Mauer im Rücken der Klasse:** Hinter Gesichtern bleibt es dunkel, sonst sieht man beim Gebet den Atem nicht. Tageslicht zeigt dort nur die kleine Pforte am Ende des Tors.

## Lampen

Geschaltet wird in `tageszeit.json`, die Farbwelt ist `albedo`. Die Lampen stehen in Endfarbe, ohne Rolle.

| Lampe | Schicht | Aufgabe |
|---|---|---|
| `himmel` | `tag` | kühles Licht über den linken Flügel, Hauptlicht mit Schatten |
| `bogen-*`, `tagluft` | `tag` | Himmel durch die Bögen, Aufhellung |
| `torlicht` | `tag` | Tageslicht auf dem Boden im Tor. Es endet bei z 15, dort beginnt der Schatten |
| `nachtluft` | `nacht` | blaues Grundlicht, damit nichts ins Schwarze fällt |
| `mond` | `mond` | löst `himmel` ab (`seat`) und scheint durch `platz-mondbogen` |
| `glut`, `feuer-*`, `schein-*` | keine | warmer Schein, am Tag und in der Nacht gleich |

- **Der Schatten auf der Mauer endet rund 6 m über dem Boden** (`SUN` in `plan.ts`). Tiefer läge eine helle Fläche hinter den Köpfen.
- **Der Mondfleck:** Lampe, Bogen und Standort der Figur hängen zusammen. Wer eins davon verschiebt, prüft mit `src/world/platzLicht.test.ts`, ob sie noch ganz im Licht steht, ihr Schatten vor der Brüstung endet und die Kamera außerhalb des Strahls bleibt.
- **Glut und Stein ändern sich mit der Tageszeit nicht.**
- **Die Stimmung `platz-nacht` tönt nicht,** das Blau kommt aus `nachtluft`.
