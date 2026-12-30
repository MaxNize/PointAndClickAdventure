# Umrisse für Schattenbilder

`npm run umriss` stellt ein Figurenmodell in eine Haltung und rechnet daraus einen flachen, schwarzen Umriss. So stimmen Haare, Kleidung und Größe mit der Figur im Spiel überein. Das Modell bleibt unberührt.

```
npm run umriss -- [name …] [--lieferung <ordner>] [--liste <datei.json>] [--blatt <datei.png>]
```

| Angabe | Bedeutung |
|---|---|
| `name` | Einträge der Liste, ohne Angabe alle |
| `--lieferung` | Ordner mit gelieferten Figuren (`<kennung>/<kennung>.glb`, ein Zusatz hinter der Kennung ist erlaubt). Nötig, solange im Spiel nur ein Platzhalter steht: Der sähe bei allen gleich aus, deshalb bricht das Werkzeug sonst ab |
| `--liste` | andere Liste statt `assets-src/schatten/haltungen.json` |
| `--blatt` | schreibt dazu ein Bild nur mit den Umrissen. Wer das Spiel kennt, muss jede Person daran erkennen |

Vorher einmal `npm run assets`, denn fertige Figuren liest das Werkzeug aus `assets-out`. Es sagt je Umriss Höhe in Metern und Länge des Pfads, am Ende die fünf ähnlichsten Paare. Ändert sich ein Modell, den Befehl noch einmal laufen lassen, von selbst geschieht das nicht.

## Dateien

`assets-src/schatten/<name>.svg` ist die Quelle jedes Umrisses. Gezeichnete liegen neben gerechneten und brauchen keinen Eintrag in der Liste. Das gilt auch für Gebautes ohne Skelett, etwa das Gefährt: Sein Umriss kommt aus dem Modell, aber nicht aus diesem Werkzeug. In jeder Datei steht genau ein Pfad:

- nur `M`, `L`, `C` und `Z`, absolut, geschrieben wie `M0.1 0C0.12 0.3 0.2 0.5 0.18 0.8L-0.1 1Z`, höchstens 6.000 Zeichen
- Füße bei 0, höchster Punkt bei 1 (auf 3 Tausendstel), x höchstens 1,5 nach jeder Seite. Die Griffe einer Kurve dürfen etwas darüber hinausragen, die Kurve selbst nicht. Bei gerechneten liegt die Hüfte bei x = 0
- mehrere Linien sind erlaubt, eine Linie in einer anderen ist ein Loch (Gerade-ungerade-Regel)
- y zeigt nach oben, `transform="scale(1 -1)"` dreht das Bild nur für die Ansicht um

**Achtung bei der Höhe:** 1 ist der höchste Punkt des Umrisses. Hebt jemand die Hand über den Kopf oder kniet er, muss die Höhe an der Wand dazu passen, sonst ändert die Person ihre Größe. Die Meterzahl des Werkzeugs gibt das Verhältnis.

## Eintragen

`npm run schatten` schreibt die Pfade in alle `szenen.json`. Für einen neuen Umriss dort unter `shapes` `"<name>": ""` anlegen, er heißt wie das SVG. Von Hand ändert man den Pfad nur im SVG: `schatten.test.ts` vergleicht beide.

In `kellerraum` prüft `kapitel3Schattenbilder.test.ts` den Aufbau: Jedes Bild ist anders gebaut als das vorige und bleibt auf der Fläche, jede Figur hat einen Stab. Als Stab zählt jede Kulisse, deren Name mit `stab` beginnt. In `platz-abend` prüft er `schluss-a`: keine Stäbe, alles steht still, die Reihe steht in jedem ihrer Bilder gleich, und niemand darin verdeckt den Nachbarn (höchstens 1 %). In `schluss-b` prüft er alle Bilder: keine Stäbe, und jedes ist anders gebaut. Zu jeder `arbeit-…` gehört ein Bild `umriss-…` mit dem leeren Umriss, das sonst gleich ist, nur das Ding fehlt. Der Bau dahinter wächst von Bild zu Bild, egal wer fehlt. Das Licht wird bis `tisch` wärmer und danach grüner. Die Fläche hängt dort auf 20,45 m, hoch über dem Raum: So füllt sie das Kamerabild, und nichts vom Raum steht davor. Auch das prüft er. Ein neues Bild dazwischen braucht deshalb eine Lichtfarbe zwischen seinen Nachbarn und unter den Arbeiten eine eigene Baustufe.

## Haltung

```json
{ "schemaVersion": 1, "shapes": { "gruss": { "figure": "vita", "clip": "winken", "at": 0.5, "turn": 60 } } }
```

| Feld | Bedeutung |
|---|---|
| `figure` | Kennung wie in `assets-src/` |
| `turn` | Drehung in Grad: 0 von vorn, 90 genau nach rechts, -90 nach links. Am besten lesbar sind 50 bis 90 |
| `clip`, `at` | Augenblick eines Clips als Anteil seiner Länge, 0 bis 1. Ohne Angabe der Anfang von `idle` |
| `hips` | verschiebt die Hüfte in Metern (x, y, z), die Füße bleiben stehen: Knie beugen, vorlehnen |
| `joints` | dreht Gelenke zusätzlich, Grad um x, y und z, etwa `{ "head": [15, 0, 0] }` |
| `hands` | `l` und `r`: Handgelenk an einen Ort (`at`), dazu Richtungen für `fingers`, `palm` und `elbow`. Meter, die Figur steht bei 0 und blickt nach +z, `r` liegt bei +x. Reicht der Arm nicht, bricht das Werkzeug ab |
| `longest` | höchstens so viele Zeichen, 500 bis 6.000. Unter 6.000 schließen sich Ritzen bis 16 mm und Löcher unter 4 cm², danach werden die Kurven gröber. Für Räume mit vielen Umrissen, damit `szenen.json` klein bleibt: 1.500 reichen für eine Person ohne wildes Haar |

Das Werkzeug wendet sie in dieser Reihenfolge an. Rock und Haar hängen dabei wie im Clip, sie schwingen nicht nach. Sitzt jemand, dreht man auch die Gelenke von Rock oder Mantelschoß unter `joints` nach vorn, sonst hängt der Stoff durch den Sitz.

## So entsteht der Umriss

Alle Dreiecke fallen ohne Fluchtpunkt auf eine Fläche. Ritzen bis 4 mm schließen sich, Löcher und lose Flecken unter 1 cm² verschwinden (`mask.ts`). Dann fährt `trace.ts` den Rand ab und legt Kurven hinein, die höchstens 2 Tausendstel der Höhe danebenliegen. Reichen 6.000 Zeichen nicht, werden sie gröber.

**Ähnlichkeit** (`compare.ts`): gemeinsame Fläche durch gesamte Fläche, beide gleich hoch und seitlich so verschoben, dass sie sich am meisten decken. Zehn Personen, die nebeneinander stehen, dürfen sich paarweise höchstens zu 85 % decken (`schatten.test.ts`). Liegt ein Paar darüber, zuerst die Haltung ändern, dann die Drehung.
