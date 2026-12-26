# Räume ohne Tür und ohne Dach

Ergänzt den [Vertrag für Räume](raum.md). Beides steht in `base.json`.

## Wechsel ohne Tür

`passages` in `base.json` verbindet Räume, zwischen denen keine Tür steht: eine Fahrt, ein Zeitsprung, ein Traum.

```json passages
{ "passages": { "vorplatz": { "how": "blende", "ms": 800 }, "traum": { "how": "schnitt" } } }
```

- Der Schlüssel ist der **Raum, in den es geht**, nicht der Hotspot. Der Eintrag gilt für jeden Wechsel dorthin, auch aus Dialogen und Sequenzen (`changeRoom`), aber nur in diese Richtung.
- `blende` geht über Schwarz. `ms` ist die ganze Dauer: die erste Hälfte dunkel, die zweite wieder hell. Der Klang folgt im selben Takt. `schnitt` wechselt in einem Bild und hat kein `ms`: Bild und Klang des alten Raums brechen zusammen ab.
- **Die Tür hat Vorrang:** Verbindet eine Tür beide Räume, geht es immer durch sie, und ein Eintrag wirkt nicht. Soll die Kamera an einer Tür nicht fahren, sondern schneiden, steht das an der Tür selbst: `how` unter [`doors`](raum.md#türen).
- Lädt der neue Raum noch, bleibt der alte im Bild, bis er bereit ist. Erst dann beginnt die Blende oder kommt der Schnitt.
- Bis der neue Raum ganz da ist, nimmt das Spiel keine Befehle an. Ein Klick macht die Blende doppelt so schnell. Die Spielfigur steht danach am `spawn` des Wechsels.
- **Zwei Wechsel hintereinander:** Überspringt jemand eine Szene, die erst nach B und dann nach C führt, kommt B nie ins Bild. Es geht aus dem alten Raum direkt nach C, sobald einer der beiden Wechsel ohne Tür ist, dann mit dessen Blende oder Schnitt. Eine Tür mit `how` zählt hier wie ein Wechsel ohne Tür ([Reihenfolge genau](../raeume.md#an-der-tür)).
- Zu sehen ist immer nur ein Raum. Räume ohne gemeinsame Tür dürfen sich in der Welt also überlappen.

| Regel | Fehlercode |
|---|---|
| Für jeden Raumwechsel gibt es eine Tür oder einen Eintrag. Dialoge und Sequenzen zählen in jedem Raum, der sie startet | `room3d.passage-missing` |
| Der Eintrag nennt einen anderen Raum, den es gibt | `room3d.passage-unknown` |

## Offener Raum

Ein Hof oder Vorplatz hat keine Decke und nicht ringsum Wände. `frame.open` sagt das, `walls` nennt die Wände, die es trotzdem gibt, etwa eine Hausfront:

```json frame
{ "position": [0, 0, 0], "rotationY": 0, "height": 4.5, "outline": [[0, 0], [2400, 0], [2400, 1200], [0, 1200]],
  "open": { "walls": [{ "from": [800, 0], "to": [2400, 0] }] } }
```

- `walls` darf leer sein. Jede Wand liegt auf einer Kante von `outline` (`room3d.open-wall`) und ist `height` hoch. Niedrige Mauern und Zäune sind Assets.
- `outline` bleibt die Fläche des Raums: Dort liegt der graue Boden, und dort enden Klicks. Ein Klick in den Himmel zählt am Rand darunter.
- Wände und Decke betreffen nur die graue Hülle. Gibt es `<raum>-huelle` als Modell, bestimmt das Modell, was steht. `open` braucht der Raum trotzdem, für Klicks und Spiegelungen.
- **Noch nicht da:** Himmel, Sonne mit weitem Schatten, Dunst in der Ferne und Sicht über 60 m. Der Hintergrund ist dunkel wie überall.
