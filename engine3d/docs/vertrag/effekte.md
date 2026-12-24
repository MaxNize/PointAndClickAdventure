# Effekte

Effekte löst du in jedem Raum über Daten aus. Ein ganz **neuer** Effekt ist eine Aufgabe für die Engine, nie Teil eines Raums. Alle Werte mit Erklärung: [Effekte](../effekte.md).

## Was es gibt

| Effekt | Datei | Beispiele |
|---|---|---|
| Teilchen und Flammen (`emitters`) | `world3d/<raum>/emitters.json` | `sparks`, `steam`, `embers`, `flame`, `candle`, `dust`, `drip`, `squeak`, `water`, `firework` |
| Heiße Luft (`heat`) | `world3d/<raum>/effekte.json` | Flimmern über einem Kessel |
| Bildstimmung (`mood`) | Stimmungen in `world3d/effekte/stimmungen.json` | Farben verblassen, das Bild schwankt |
| Verwandlung (`changes`) | Stoffe in `world3d/effekte/verwandlungen.json` | ein Putto wird zu Gold |
| Flüssigkeit (`liquids`) | `world3d/<raum>/effekte.json` oder Figur | ein Glas füllt sich und schwappt |

## Teilchen

```json fragment
{ "schemaVersion": 1,
  "emitters": {
    "ventil": { "effect": "steam", "node": "emit:ventil", "rate": 12 },
    "funken": { "effect": "sparks", "node": "emit:amboss", "rate": 0, "phase": "presse", "burst": { "at": 0.28, "count": 40 } } } }
```

- `node` ist ein Knoten `emit:` oder `anchor:` in einem Asset. Sonst: `room3d.invalid` oder `room3d.node-missing`.
- `burst` gibt je Umdrehung der `phase` einen Stoß.
- An und aus geht es mit `{ "do": "emit", "emitter": "ventil" }`. Ohne Antrieb läuft der Effekt immer.
- Effekt, Licht und Klang derselben Sache heißen gleich: `ventil`, `ventil`, `ventil`.

## Stimmung, Verwandlung, Flüssigkeit

```json fragment
{ "schemaVersion": 1,
  "mood": "still",
  "changes": { "statue": { "asset": "statue", "to": "gold", "from": "oben", "sec": 3 } },
  "liquids": { "kolben": { "node": "pivot:kolben", "shape": "schnitt", "fill": 0.2, "slosh": { "hz": 2, "damping": 0.15, "max": 20 } } },
  "signals": {
    "zauber": { "when": { "flag": "keller.verzaubert" }, "drives": [
      { "do": "change", "change": "statue" },
      { "do": "liquid", "liquid": "kolben", "fill": 0.8, "ms": 1500 },
      { "do": "mood", "mood": "werk", "ms": 1200, "forMs": 4000 }
    ] } } }
```

- `mood` ist die Grundstimmung des Raums. Der Antrieb `mood` legt eine andere darüber.
- `forMs` lässt den Effekt von selbst zurückgehen. Er beginnt nur, wenn die Bedingung gerade wahr **wird**, nicht nach dem Laden.
- `changes` nennt genau eins von `asset` und `node`. `from` ist `oben`, `unten` oder eine Liste mit ein bis vier Knoten.
- `liquids`: Bei `schnitt` ist das Netz das ganze Innere des Gefäßes. Bei `kugel` ist es ein Stück einer Kugel um den Knoten. Die Farbe kommt aus einem Material `leuchten-*`.

Eine neue Stimmung ist ein Eintrag, kein Code:

```json stimmungen
{ "schemaVersion": 1, "moods": { "still": { "tint": "#cfdcff", "contrast": 0.96, "saturation": 0.55 } } }
```

## Regeln

| Regel | Fehlercode |
|---|---|
| In `world3d/effekte/` liegen nur `stimmungen.json` und `verwandlungen.json` | `effects.file-unknown` |
| Die Stimmung gibt es | `mood.unknown` |
| Den Stoff gibt es | `change.look-unknown` |
| Was sich verwandelt, gibt es im Raum | `change.node-missing` |
| Der Startpunkt der Verwandlung ist im Raum | `change.origin-missing` |
| Der Knoten der Flüssigkeit ist im Raum | `liquid.node-missing` |
| Mischen (`mix`) braucht eine zweite Farbe (`second`) | `liquid.second-missing` |
| Der Eintrag, den ein Antrieb nennt, steht im Raum | `room3d.ref-missing` |
| `effekte.json` enthält nur, was das gebackene Licht nicht ändert | `room3d.effects-only` |

Die letzte Regel hat einen Grund: `effekte.json` zählt nicht zum [gebackenen Licht](licht.md#gebackenes-licht). Du kannst sie ändern, ohne neu zu backen. Deshalb darf dort nichts stehen, was leuchtet.

Erst im Spiel fällt auf, wenn das Netz für `kugel` nicht rund ist (`liquid.not-round`) oder das Material nicht leuchtet (`liquid.not-glowing`). Sieh dir jede neue Flüssigkeit im Spiel an.

## „Bewegung verringern“

Diese Einstellung gilt für alle Effekte: kein Schwanken, kein Flimmern, eine Verwandlung springt sofort um. Neue Effekte müssen sie auch beachten.
