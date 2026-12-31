# Schattenbild an der Wand

Ein [Epilog](../../../docs/architektur/asset-vertrag/epilog.md) erzählt mit Schattenbildern. Der Kern sagt, welche Figuren zu sehen sind und in welchem Zustand. Mit einem Eintrag unter `epilogs` in `world3d/<raum>/szenen.json` erscheinen sie als Schattenspiel an einer Wand dieses Raums (FA-E-79). Ohne Eintrag läuft dort nur der Text. Die Datei zählt nicht zum gebackenen Licht.

**Stand:** Ohne `light` zeigt ein Eintrag flache Figuren auf einem hellen Fleck. Mit `light` wird daraus Schattentheater: ein Lichtkegel auf der Wand, scharfe Figuren, weiche Kulissen dahinter, Gold, das aufsteigt. Alle Felder dazu sind freiwillig.

## Beispiel

```json szenen
{
  "schemaVersion": 1,
  "epilogs": {
    "laternenfest": {
      "position": [4.8, 2.6, 0.03],
      "size": [4, 2.2],
      "camera": "wand-nah",
      "shapes": {
        "mensch": [[0, 1], [0.09, 0.93], [0.04, 0.84], [0.17, 0.78], [0.2, 0.45], [0.12, 0.45], [0.13, 0], [-0.13, 0], [-0.12, 0.45], [-0.2, 0.45], [-0.17, 0.78], [-0.04, 0.84], [-0.09, 0.93]],
        "baecker-traegt": "M-0.13 0L0.13 0L0.12 0.45L0.36 0.55L0.36 0.62L0.17 0.78C0.12 1.05 -0.12 1.05 -0.17 0.78L-0.2 0.45Z",
        "bogen": "M-0.4 0L-0.4 0.6C-0.4 1.13 0.4 1.13 0.4 0.6L0.4 0L0.3 0L0.3 0.6C0.3 0.98 -0.3 0.98 -0.3 0.6L-0.3 0Z"
      },
      "figures": {
        "baecker": { "shape": "mensch", "height": 1.5, "color": "#a8452f" },
        "gaertnerin": { "shape": "mensch", "height": 1.4, "color": "#2f8f83" }
      },
      "light": { "color": "#ffb066", "at": [0.2, 0.05], "size": [1.7, 1] },
      "pictures": {
        "reihe": {
          "set": [{ "shape": "bogen", "at": [-1.1, 0], "height": 1.7, "soft": 0.05 }],
          "figures": { "baecker": { "shape": "baecker-traegt", "at": [-0.6, 0] } }
        }
      }
    }
  }
}
```

Der Name ist die `id` des Epilogs. Maße in Metern des Raums.

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `position` | ja | Mitte der Fläche, 2 bis 3 cm vor der Wand |
| `rotationY` | nein | Drehung in Grad um die Senkrechte. Bei 0 zeigt die Fläche nach vorn (+z) |
| `size` | ja | Breite und Höhe |
| `camera` | ja | Ansicht aus `cameras`, in der die Fläche ganz im Bild ist. Unten braucht der Text Platz |
| `shapes.<name>` | ja | Umriss in Teilen der Figurenhöhe: x um die Mitte (-1,5 bis 1,5), y vom Boden (0) bis zum Scheitel (1). Entweder 3 bis 60 Punkte `[x, y]`, die Linie läuft weich durch und schließt sich, oder ein [Pfad](#pfade). Mehrere Figuren dürfen denselben nehmen |
| `figures.<figur>` | ja | jede Figur des Epilogs: `shape`, `height` (Höhe an der Wand) und `color` (eigene Farbe, für `own`) |
| `light` | nein | [Lichtkegel](#licht) |
| `pictures.<bild>` | nein | [Aufbau eines Bilds](#bilder), nur zusammen mit `light` |

`figures` nennt alle Figuren aller Bilder, auch die in Schritten mit `if`. Was dort steht, gilt überall, wo `pictures` nichts anderes sagt.

Die Figuren stehen in der Reihenfolge des Bilds von links nach rechts, jede bekommt gleich viel Platz. Ihre Standlinie liegt bei 12 % der Höhe der Fläche.

### Pfade

Ein Pfad ist geschrieben wie das `d` einer SVG, aber in genau einer Schreibweise, etwa `M-0.2 0L0.2 0C0.2 0.5 0.1 1 0 1Z`:

- Nur `M`, `L`, `C` und `Z`, groß geschrieben (absolut), y zeigt nach oben. Höchstens 6.000 Zeichen.
- Jede Linie beginnt mit `M`, hat danach mindestens ein `L` oder `C` und endet mit `Z`.
- Der Buchstabe steht vor jedem Punkt (`M`, `L`) und vor jeder Kurve (`C`, drei Punkte), auch wenn er sich wiederholt.
- Zwischen zwei Zahlen steht genau ein Leerzeichen, sonst nirgends eines: `M0 0`, nicht `M0,0` oder `M 0 0`.
- Zahlen haben eine Ziffer vor dem Punkt, kein Plus und kein `e`: `0.5` und `-0.5`, nicht `.5`, `-.5` oder `5.`.

Mehrere Linien sind erlaubt, eine Linie in einer anderen ist ein Loch (Gerade-ungerade-Regel). Die Griffe einer Kurve dürfen den Bereich verlassen, die Kurve nicht. Ohne `light` sieht ein Pfad aus wie eine Punktliste.

Quelle ist `assets-src/schatten/<name>.svg` ([Umrisse](../schattenumrisse.md)). In `shapes` steht derselbe Name, `npm run schatten` trägt den Pfad ein.

### Licht

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `color` | ja | Farbe des Lichts |
| `at` | ja | Mitte des Kegels `[x, y]` in Metern, beides **ab der Mitte der Fläche** |
| `size` | ja | Halbachsen in Metern. Bis etwa dorthin ist es hell, der Rand läuft ein Viertel weiter aus |
| `ground` | nein | `true`: eigener Putz statt der Wand des Raums, er deckt das ganze Kamerabild |
| `still` | nein | `true`: kein Atmen, kein Schwanken, und ein neues Bild steht gleich am Ort. Überblenden und steigendes Gold bleiben |

Ohne `ground` hellt der Kegel die echte Wand auf, daneben wird sie dunkler, Korn und Fugen bleiben zu sehen. Das reicht in beiden Fällen bis zum Rand des Kamerabilds, auch in 21:9.

### Bilder

| Feld in `pictures.<bild>` | Bedeutung |
|---|---|
| `set` | Kulisse, höchstens 12 Teile: `shape`, `at`, `height`, dazu `soft` (sonst 0,04) und `flip`. Sie liegt hinter den Figuren |
| `figures.<figur>` | nur in diesem Bild anders: `shape`, `height`, `at`, `soft` (sonst 0,005), `flip` |
| `light` | andere Farbe des Lichts |

- **`at` ist `[x, y]` in Metern:** x ab der Mitte der Fläche, y ab der Standlinie, nach oben. Nur bei `light` zählt y ab der Mitte.
- **`soft`** ist die Breite des Rands in Metern, höchstens 0,3: dicht an der Wand scharf, weiter weg weich. `flip` spiegelt links und rechts.
- Überdecken sich zwei Figuren, liegt die spätere vorn.

## Im Spiel

- **Kamera:** Aus dem freien Spiel fährt sie ruhig zur Ansicht und am Ende zurück. Aus einem Gespräch oder einer Szene schneidet sie, ebenso bei „Bewegung verringern“. Startet ein Epilog gleich den nächsten an einer anderen Wand, fährt sie dorthin weiter, und ist sie noch unterwegs, schneidet sie. Eine gerade Zufahrt wirkt am ruhigsten, deshalb liegt die Ansicht am besten vor der des Raums.
- **Bilder:** Das Licht auf der Wand geht weich an. Von Bild zu Bild wird überblendet, zwei gleiche Bilder hintereinander bleiben stehen. Goldene Figuren mit `own` zeigen nach gut einer Sekunde kurz ihre eigene Farbe. Schneidet die Kamera zurück, ist das Licht sofort aus, fährt sie, läuft es weich aus. Ist es aus, gibt die Wand ihre Zeichenflächen frei.
- **Vorab gezeichnet:** Steht ein Bild, entsteht das nächste unsichtbar in kleinen Stücken und liegt vor dem Wechsel auf der Grafikeinheit. Beim ersten Bild und nach schnellem Weiterschalten wartet die Wand wenige Bilder lang, bis es fertig ist: So lange bleibt das Licht aus oder das alte Bild stehen.
- **Mit `light`:** Ein neues Bild kommt 5 % größer an und in 1,4 s zur Ruhe, was gleich bleibt, steht still. Gold steigt in 3,5 s von unten auf, wenn die Figur im Bild davor noch nicht golden war, danach folgt die eigene Farbe. Schaltet jemand vorher weiter, behält das alte Bild beim Überblenden seinen Stand.
- **Ruhe:** Das Licht atmet um höchstens 4 % und 10 % je Sekunde. Figuren und Kulisse schwanken gegeneinander, höchstens 6 mm nach jeder Seite und langsamer als 1 cm je Sekunde. Zeigt ein Bild einen leeren Umriss (`outline`), stehen seine Figuren. Bei „Bewegung verringern“ bleibt nur das Überblenden.
- **Bedienung:** Klick, Leertaste, Eingabe oder der Knopf „Weiter“ zeigen das nächste Bild. Gedrückt halten überspringt den Rest, wie in jeder Szene.
- Endet das Spiel mit `endGame` in `after`, bleibt das letzte Bild an der Wand stehen.

## Regeln

| Regel | Code |
|---|---|
| Den Epilog und die Ansicht gibt es, `figures` nennt genau die Figuren seiner Bilder, jeder `shape` steht unter `shapes`, keine Figur ist so hoch wie die Fläche | `room3d.epilog-look` |
| `pictures` steht nur zusammen mit `light` und nennt Bilder des Epilogs, darin nur Figuren dieses Bilds. In diesen Bildern steht alles ganz auf der Fläche | `room3d.epilog-look` |
| Ein Pfad hält die Schreibweise, die Länge und den Bereich ein. Mit `light` oder einem Pfad wird jeder Umriss benutzt | `room3d.epilog-look` |
| `epilogs` steht nur in `szenen.json` | `room3d.scenes-only` |
