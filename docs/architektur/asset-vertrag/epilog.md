# Asset-Vertrag: Epilog

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Ein Epilog ist eine Folge von Schattenbildern mit Text (FA-E-79). Er erzählt am Ende eines Kapitels, wie es ausgegangen ist, oder mitten in einem Gespräch, was früher war.

## Aufbau

`content/epilogs/<id>.json`

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `pictures` | Objekt: Name → Bild | ja | die Bilder |
| `steps` | Liste, 1 bis 60 Schritte | ja | was nacheinander zu sehen ist. Entfallene Schritte zählen bei der Grenze mit |
| `steps[].picture` | Name | ja | ein Bild aus `pictures`. Dasselbe Bild darf mehrmals vorkommen, dann wechselt nur der Text |
| `steps[].text` | Text | ja | höchstens 240 Zeichen |
| `steps[].if` | [Bedingung](aktionen.md#bedingungen) | nein | Ist sie nicht erfüllt, wenn der Schritt an der Reihe ist, entfällt er samt Bild und Text (FA-E-90). Mindestens ein Schritt hat kein `if` |
| `after` | Liste von [Effekten](aktionen.md#effekte) | ja | läuft nach dem letzten Bild. Leer, wenn danach nichts Eigenes geschieht |

Ein Bild hat nur `figures`: 1 bis 12 Figuren von links nach rechts, jede höchstens einmal.

| Feld einer Figur | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `figure` | ID | ja | Name im Bild. Er muss keine Figur aus `characters/` sein |
| `shades` | Liste, 1 bis 6 Einträge | ja | Es gilt der erste Eintrag, dessen `if` erfüllt ist. Gilt keiner, fehlt die Figur im Bild |
| `shades[].if` | [Bedingung](aktionen.md#bedingungen) | nein | Nur der letzte Eintrag darf ohne `if` sein |
| `shades[].as` | `filled`, `outline` oder `golden` | ja | ausgefüllt, nur der Umriss oder golden |
| `shades[].own` | `true` | nein | nur bei `golden`: Die Figur zeigt kurz ihre eigene Farbe |

```json
{
  "schemaVersion": 1,
  "id": "laternenfest",
  "pictures": {
    "reihe": {
      "figures": [
        { "figure": "baecker", "shades": [{ "if": { "flag": "baecker.eingeladen" }, "as": "filled" }, { "as": "outline" }] },
        { "figure": "gaertnerin", "shades": [{ "if": { "flag": "gaertnerin.eingeladen" }, "as": "golden", "own": true }, { "as": "golden" }] }
      ]
    }
  },
  "steps": [
    { "picture": "reihe", "text": "Am Abend brannten alle Laternen." },
    { "if": { "flag": "gaertnerin.eingeladen" }, "picture": "reihe", "text": "Die Gärtnerin brachte Blumen mit." },
    { "if": { "not": { "flag": "gaertnerin.eingeladen" } }, "picture": "reihe", "text": "Die Tische blieben ohne Blumen." },
    { "picture": "reihe", "text": "Wer eingeladen war, blieb bis zum Morgen." }
  ],
  "after": [{ "type": "endGame" }]
}
```

Wie die Schatten aussehen und an welcher Wand sie liegen, steht beim Raum: [Schattenbild an der Wand](../../../engine3d/docs/vertrag/schattenbild.md).

## Zur Laufzeit

- `{ "type": "startEpilog", "epilog": "laternenfest" }` zeigt das erste Bild und hält die Effektliste an, wie ein Gespräch. Jedes Bild steht, bis der Spieler weiterschaltet.
- **Schritte mit `if`** prüft der Kern einmal, wenn sie an der Reihe sind. Gilt die Bedingung nicht, kommt gleich der nächste Schritt, der gilt. Gilt keiner mehr, endet der Epilog wie nach dem letzten Bild. Ein Bild, das schon zu sehen ist, bleibt stehen, auch wenn sich der Spielstand ändert.
- `clock.<id>.runs` einer [Sanduhr](sanduhr.md) gehört nicht in die Bedingung eines Schritts: Läuft sie gerade ab, löscht der Kern das Flag erst nach dem Start des Epilogs, der erste Schritt sieht es noch.
- **Weiterschalten und überspringen** laufen über den Befehl `skip`: mit `line: true` zum nächsten Schritt, der gilt, ohne `line` gleich ans Ende. Einen eigenen Befehl gibt es nicht. Läuft der Epilog in einer Zwischensequenz, überspringt `skip` ohne `line` die ganze Sequenz.
- **Danach läuft `after`**, übersprungen oder nicht, dann der Rest der Liste. Steht dort `endGame`, ist das Spiel zu Ende. Ist `after` leer und kam der Effekt aus einem Gespräch, geht das Gespräch weiter.
- Die Zustände der Figuren gelten für den Spielstand, der gerade ist. Die Spielzeit läuft weiter, eine [Sanduhr](sanduhr.md) steht wie in einem Gespräch.
- **Speichern:** Was offen ist, ist flüchtig. Solange die Bilder laufen, lehnt der Kern `save` und `load` ab (`save.busy`, `load.busy`), wie in jeder Szene. Es gilt der Stand davor. Wer ihn lädt und den Epilog neu auslöst, sieht ihn wieder von vorn. Das Format des Spielstands bleibt gleich.
- Beim Abspielen eines [Lösungswegs](ablauf.md#lösungsweg) endet der Epilog sofort, seine Folgen gelten.
- `state.epilog` nennt den Epilog und die Stelle in `steps` ab 0. Entfallene Schritte zählen dabei mit: Die Stellen können Lücken haben, und die erste kann größer als 0 sein. `readEpilog` (`core/epilogs/epilog.ts`) liefert dazu Text und Schatten. Ereignisse: `epilogStep` bei jedem Bild, `epilogEnded` am Ende, vor `after`.

## Prüfungen

| Code | Wann |
|---|---|
| `epilog.picture-missing` | ein Schritt nennt ein Bild, das nicht in `pictures` steht, auch einer mit `if`. Im Spiel liefe nur der Text weiter |
| `epilog.recursive` | der Epilog startet sich in `after` selbst wieder, direkt, über eine Zwischensequenz oder einen anderen Epilog, auch hinter einem `if`. Ein Gespräch dazwischen ist erlaubt, dort wählt der Spieler |
| `content.ref-missing` | `startEpilog` nennt einen Epilog, den es nicht gibt |
| `content.schema` | eine Figur steht zweimal im Bild, `own` ohne `golden`, ein Eintrag ohne `if` steht nicht am Ende, oder jeder Schritt hat ein `if`: Dann bliebe der Epilog je nach Spielstand leer |
| `effect.epilog-missing` | Laufzeit: `startEpilog` mit einem unbekannten Epilog. Die Liste läuft weiter |

Was in `after` steht, prüfen dieselben Regeln wie an der Stelle des Effekts: ein Gespräch ohne Ausweg, ein Brett oder Zeitspiel mitten in einer Szene, nie gesetzte Flags.
