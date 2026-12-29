# Asset-Vertrag: Epilog

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Ein Epilog ist eine Folge von Schattenbildern mit Text (FA-E-79). Er erzählt am Ende eines Kapitels, wie es ausgegangen ist, oder mitten in einem Gespräch, was früher war.

## Aufbau

`content/epilogs/<id>.json`

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `pictures` | Objekt: Name → Bild | ja | die Bilder |
| `steps` | Liste, 1 bis 30 Schritte | ja | was nacheinander zu sehen ist: `picture` (Name eines Bilds) und `text` (höchstens 240 Zeichen). Dasselbe Bild darf mehrmals vorkommen, dann wechselt nur der Text |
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
    { "picture": "reihe", "text": "Wer eingeladen war, blieb bis zum Morgen." }
  ],
  "after": [{ "type": "endGame" }]
}
```

Wie die Schatten aussehen, steht nicht hier, sondern in den Daten der Darstellung.
