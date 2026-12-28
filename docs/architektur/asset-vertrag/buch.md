# Asset-Vertrag: Lesbares Buch

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Der Effekt `openBook` steht auch in der Liste der [Effekte](aktionen.md#effekte). Das Rezeptbuch ist etwas anderes, seine Seiten entstehen aus den [Rezepten](gegenstand.md#rezept).

## Aufbau

`content/books/<id>.json` (FA-E-78). Ein Buch ist eine Liste von Seiten mit Text. Der Spieler schlägt es im Raum oder aus dem Inventar auf und blättert.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `title` | Text, höchstens 36 Zeichen | ja | steht über jeder Seite |
| `start` | Text | ja | hier schlägt das Buch auf: das `label` einer Seite |
| `pages` | Liste, 1 bis 40 Seiten | ja | Seiten in der Reihenfolge, in der man blättert |

| Feld einer Seite | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `label` | Text, höchstens 6 Zeichen | ja | gedruckte Seitenzahl, jede nur einmal |
| `text` | Text, höchstens 600 Zeichen | ja | Absätze trennt `\n`. Mehr passt nicht auf die Seite |
| `note` | Text, höchstens 60 Zeichen | nein | Randbemerkung |

```json
{
  "schemaVersion": 1,
  "id": "wetterbuch",
  "title": "Das kleine Wetterbuch",
  "start": "7",
  "pages": [
    { "label": "6", "text": "Morgens Nebel, mittags Sonne." },
    { "label": "7", "text": "Regen kommt meistens von oben.\nWer nach oben schaut, wird zuerst nass.", "note": "Stimmt!" },
    { "label": "10", "text": "Über Schnee steht hier nichts." }
  ]
}
```

- **Lücken sind erlaubt.** Fehlt eine Seite im Buch, springt die Seitenzahl einfach.
- **Doppelseite:** Es liegen immer zwei Seiten auf, die erste der Liste links, die zweite rechts, die dritte wieder links. Im schmalen Fenster ist es eine. Welche nebeneinander liegen, bestimmt also die Reihenfolge der Liste, nicht die Seitenzahl.

## Aufschlagen

| Wo | So |
|---|---|
| im Raum | Effekt `{ "type": "openBook", "book": "wetterbuch" }`, zum Beispiel an einem Regal unter `verbs.use` |
| aus dem Inventar | Feld `book` in der `item.json` des Gegenstands. Sein Menü zeigt dann „Lesen“ |

Beide Wege nennen dieselbe Datei, der Text kann nicht abweichen.

## Zur Laufzeit

- `openBook` hält die Effektliste an, bis das Buch zu ist, wie ein Gespräch. Aus einer Antwort heraus geht es auch, die Antworten sind solange verdeckt.
- **Die Zeit im Spiel läuft weiter.** Das gilt in 2D und 3D. Das Rezeptbuch hält sie nur in der 3D-Fassung an.
- In der 3D-Fassung erscheint ein Buch nach einem Raumwechsel erst, wenn die Fahrt durch die Tür vorbei ist, wie die Antworten eines Gesprächs.
- Befehle: `read(item)` öffnet das Buch aus dem Inventar, `turnPage(by)` blättert mit `1` oder `-1` eine Seite, `closeBook()` schließt es. Vor der ersten und nach der letzten Seite passiert beim Blättern nichts. `turnPage` und `closeBook` nimmt der Kern auch an, während ein Skript läuft.
- **Der Kern schließt es selbst,** wenn der Spieler eine Zwischensequenz überspringt, und beim Abspielen eines [Lösungswegs](ablauf.md#lösungsweg): Dort liest niemand, der nächste Schritt soll folgen.
- Offenes Buch und Seite sind flüchtig. Solange es offen ist, wird nicht gespeichert, nach dem Laden ist es zu. Das Format des Spielstands bleibt gleich.
- `state.book` nennt das offene Buch und die Stelle in `pages` ab 0. Dazu kommen die Ereignisse `bookOpened`, `pageTurned` und `bookClosed`.

## Prüfungen

| Code | Wann |
|---|---|
| `content.ref-missing` | `openBook` oder `book` am Gegenstand nennt ein Buch, das es nicht gibt |
| `book.start-missing` | `start` ist keine Seite des Buchs |
| `book.page-duplicate` | eine Seitenzahl kommt mehrmals vor |
| `effect.book-missing` | Laufzeit: `openBook` mit einem unbekannten Buch |
| `item.book-missing` | Laufzeit: `read` mit einem Gegenstand ohne `book` |
| `command.book-closed` | Laufzeit: `turnPage` oder `closeBook` ohne offenes Buch |
