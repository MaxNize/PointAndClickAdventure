# Schattenbild an der Wand

Ein [Epilog](../../../docs/architektur/asset-vertrag/epilog.md) erzählt mit Schattenbildern. Der Kern sagt, welche Figuren zu sehen sind und in welchem Zustand. Mit einem Eintrag unter `epilogs` in `world3d/<raum>/szenen.json` erscheinen sie als Schattenspiel an einer Wand dieses Raums (FA-E-79). Ohne Eintrag läuft dort nur der Text. Die Datei zählt nicht zum gebackenen Licht.

**Stand:** graue Fassung. Fläche, flache Figuren und Überblenden stehen, das endgültige Aussehen kommt später.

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
        "mensch": [[0, 1], [0.09, 0.93], [0.04, 0.84], [0.17, 0.78], [0.2, 0.45], [0.12, 0.45], [0.13, 0], [-0.13, 0], [-0.12, 0.45], [-0.2, 0.45], [-0.17, 0.78], [-0.04, 0.84], [-0.09, 0.93]]
      },
      "figures": {
        "baecker": { "shape": "mensch", "height": 1.5, "color": "#a8452f" },
        "gaertnerin": { "shape": "mensch", "height": 1.4, "color": "#2f8f83" }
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
| `shapes.<name>` | ja | Umriss, 3 bis 60 Punkte `[x, y]` in Teilen der Figurenhöhe: x um die Mitte, y vom Boden (0) bis zum Scheitel (1). Die Linie läuft weich durch und schließt sich. Mehrere Figuren dürfen denselben nehmen |
| `figures.<figur>` | ja | jede Figur des Epilogs: `shape`, `height` (Höhe an der Wand) und `color` (eigene Farbe, für `own`) |

`figures` nennt alle Figuren aller Bilder, auch die in Schritten mit `if`. Eine Figur sieht im ganzen Epilog gleich aus. Soll sie in einem Bild anders aussehen, bekommt sie dort einen eigenen Namen.

Die Figuren stehen in der Reihenfolge des Bilds von links nach rechts, jede bekommt gleich viel Platz.

## Im Spiel

- **Kamera:** Aus dem freien Spiel fährt sie ruhig zur Ansicht und am Ende zurück. Aus einem Gespräch oder einer Szene schneidet sie, ebenso bei „Bewegung verringern“. Startet ein Epilog gleich den nächsten an einer anderen Wand, fährt sie dorthin weiter, und ist sie noch unterwegs, schneidet sie. Eine gerade Zufahrt wirkt am ruhigsten, deshalb liegt die Ansicht am besten vor der des Raums.
- **Bilder:** Das Licht auf der Wand geht weich an. Von Bild zu Bild wird überblendet, zwei gleiche Bilder hintereinander bleiben stehen. Goldene Figuren mit `own` zeigen nach gut einer Sekunde kurz ihre eigene Farbe.
- **Bedienung:** Klick, Leertaste, Eingabe oder der Knopf „Weiter“ zeigen das nächste Bild. Gedrückt halten überspringt den Rest, wie in jeder Szene.
- Endet das Spiel mit `endGame` in `after`, bleibt das letzte Bild an der Wand stehen.

## Regeln

| Regel | Code |
|---|---|
| Den Epilog und die Ansicht gibt es, `figures` nennt genau die Figuren seiner Bilder, jeder `shape` steht unter `shapes`, keine Figur ist so hoch wie die Fläche | `room3d.epilog-look` |
| `epilogs` steht nur in `szenen.json` | `room3d.scenes-only` |
