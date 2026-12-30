# Asset-Vertrag: Schrittrunde

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Die Effekte `startTask`, `stepRound` und `resetRound` stehen auch in der Liste der [Effekte](aktionen.md#effekte).

## Aufbau

`content/rounds/<id>.json` (FA-E-71, FA-E-72). In einer Schrittrunde bewegen sich Figuren nur, wenn der Spieler etwas tut. Eine Runde spielt in genau einem Raum. `rule` wählt die Regel:

- **`walk`, Rundgang:** Eine Figur geht einen festen Weg ab. Offene Aufgaben auf dem Weg halten sie auf. Am Ende zählt, ob sie rechtzeitig da war.
- **`post`, Wächter:** Bis zu vier Figuren stehen an ihrem Posten. Für eine offene Aufgabe geht der nächste freie hin und kehrt danach heim. Wer am Posten steht, entdeckt die Spielfigur in seinem Kreis.

| Feld | Regel | Typ | Pflicht | Bedeutung |
|---|---|---|---|---|
| `schemaVersion`, `id` | beide | – | ja | – |
| `room` | beide | Raum-ID | ja | Hier spielt die Runde |
| `figure` | `walk` | Figur-ID | ja | – |
| `path` | `walk` | 1 bis 24 Punkte mit `id`, `x`, `y`, `facing`, freiwillig `walkTo` | ja | Der letzte Punkt ist das Ziel |
| `figures` | `post` | 1 bis 4 Einträge mit `figure` und `zone` (`x`, `y`, `radius`) | ja | `zone` ist ein Kreis um einen freien Mittelpunkt, der Rand gehört dazu. Bei gleich weitem Weg geht, wer zuerst steht |
| `tasks` | beide | Objekt `Aufgabe → { steps, done? }`, dazu bei `walk` der Punkt `at`, bei `post` `x`, `y`, `facing`, freiwillig `walkTo` | ja, auch leer | `steps`: 1 bis 12 Schritte Arbeit, der Weg dorthin zählt extra. `done`: Effekte nach der Arbeit |
| `bell` | `walk` | `after` (1 bis 24), freiwillig `effects` | ja | Pünktlich ist eine Ankunft bis einschließlich Schritt `after`. Ist die Figur dann noch nicht da, laufen `effects` |
| `onTime`, `late` | `walk` | Effekte | ja, auch leer | nach der Ankunft, genau eins von beiden |
| `spotted` | `post` | Effekte | ja, auch leer | Ein Wächter hat die Spielfigur entdeckt |

```json
{
  "schemaVersion": 1,
  "id": "abendgang",
  "room": "testraum",
  "rule": "walk",
  "figure": "figur-b",
  "path": [
    { "id": "p1", "x": 500, "y": 800, "facing": "right" },
    { "id": "p2", "x": 700, "y": 800, "facing": "right" },
    { "id": "p3", "x": 900, "y": 800, "facing": "front" }
  ],
  "tasks": { "lampe": { "at": "p2", "steps": 2 } },
  "bell": { "after": 4 },
  "onTime": [{ "type": "setFlag", "flag": "abendgang.puenktlich" }],
  "late": [{ "type": "say", "speaker": "figur-b", "text": "Schon so spät." }]
}
```

```json
{
  "schemaVersion": 1,
  "id": "wache",
  "room": "testraum",
  "rule": "post",
  "figures": [{ "figure": "figur-b", "zone": { "x": 900, "y": 800, "radius": 120 } }],
  "tasks": { "lampe": { "x": 500, "y": 800, "facing": "left", "steps": 1 } },
  "spotted": [{ "type": "resetRound", "round": "wache" }, { "type": "changeRoom", "room": "testraum", "spawn": "start" }]
}
```

**Der Ausgangsplatz** ist der normale Eintrag der Figur in `characters` von `room.json`. Dort steht sie vor dem ersten Schritt, bei `post` ist er der Posten. Die Plätze an den Punkten ergänzt das Laden ([Raum](raum.md#roomjson)): gleiche `verbs`, gleiches `give`, und der `walkTo`-Punkt liegt so weit entfernt wie am Ausgangsplatz. Passt das an einem Punkt nicht, nennt er sein eigenes `walkTo`.

**Eine Runde gilt für alle Einträge der Figur in diesem Raum,** auch für solche, die ihr `visibleIf` erst zu einer anderen Zeit sichtbar macht. Ohne `resetRound` stünde die Figur auch dann noch dort, wo die Runde sie gelassen hat. Deshalb gehört `resetRound` ans Ende: sobald die Runde vorbei ist und bevor ein anderer Eintrag der Figur gilt. Auch ein `rest` an einem dieser Einträge ist nicht erlaubt.

## Ein Schritt

**Was zählt, sagt der Autor:** Er stellt `{ "type": "stepRound", "round": "abendgang" }` ans Ende einer zählenden Handlung. Erst wirkt sie, dann kommt der Schritt. Laufen und Ansehen zählen nie von selbst. `startTask` öffnet eine Aufgabe und bewegt niemanden.

In einem Schritt tut jede Figur genau eins, alle zugleich: Sie arbeitet an der offenen Aufgabe, an der sie steht, oder sie geht weiter. Danach fallen die Flags, dann laufen `done`, `bell.effects` und `onTime` oder `late`, in dieser Reihenfolge.

**Rundgang:** Ohne Aufgaben dauert er so viele Schritte, wie der Weg Punkte hat. Jede Aufgabe vor der Figur oder dort, wo sie steht, kommt mit ihren `steps` dazu. Ist die Figur schon vorbei, hält die Aufgabe sie nicht auf. Jede zählt bis `resetRound` nur einmal. Nach der Ankunft tut `stepRound` nichts mehr.

**Wächter:** Bei `steps: 1` ist der Posten zwei Schritte lang leer: hingehen, arbeiten, heimgehen. „Nächster“ meint den Fußweg vom Posten, nicht die Luftlinie. Ist keiner frei, wartet die Aufgabe offen. Aufgaben lassen sich beliebig oft öffnen.

**Entdecken:** Ein Kreis wirkt, solange sein Wächter am Posten steht und dort zu sehen ist. Es zählt der ganze gelaufene Weg, auch quer durch den Kreis, und auch ein Wächter, der heimkehrt, während sie darin steht. In Gesprächen und Zwischensequenzen wird niemand entdeckt. Läuft gerade etwas anderes, wartet `spotted` darauf. Dann bleibt die Spielfigur stehen, und ihre vorgemerkte Handlung entfällt. Das geschieht einmal bis `resetRound`: So lange macht `seen` alle Wächter der Runde blind, nicht nur den, der sie entdeckt hat. Soll man sich umsehen können, ohne in einen Kreis zu laufen, bekommen die Ziele des Raums [`lookFromAfar`](raum.md#roomjson). Die Plätze an den Aufgaben erben es vom Ausgangsplatz (FA-E-89).

**Was dabei nicht zählt:** Startet eine Handlung ein Gespräch oder eine Zwischensequenz, während die Spielfigur läuft, prüft in dieser Zeit niemand die Kreise. Was sie dabei durchquert, zählt auch danach nicht, nur wo sie am Ende steht. Dasselbe gilt für das Überspringen einer Zwischensequenz.

**„Zurück zum Anfang“** heißt in `spotted`: `resetRound`, dann `changeRoom` in denselben Raum. Ohne den Raumwechsel stünde sie noch im Kreis und wäre sofort wieder entdeckt.

## Zur Laufzeit

- **Der Stand sind Flags,** die nur der Kern setzt. Bedingungen lesen sie wie jedes andere Flag. Das Format des Spielstands bleibt gleich, und nach dem Laden stehen alle Figuren, wo sie standen.

| Flag, davor `round.<runde>.` | Regel | Bedeutung |
|---|---|---|
| `at.<figur>.<punkt oder aufgabe>` | beide | Die Figur steht dort. Ohne ein solches Flag steht sie am Ausgangsplatz |
| `task.<aufgabe>`, `work.<aufgabe>.<n>` | beide | Aufgabe offen, `n` Schritte Arbeit getan |
| `done.<aufgabe>`, `step.<n>` | `walk` | Aufgabe erledigt, `n` Schritte vorbei, gezählt bis `bell.after` |
| `bell`, `over`, `late` | `walk` | Die Glocke schlug, die Figur ist angekommen, sie kam zu spät |
| `seen` | `post` | Die Spielfigur ist entdeckt |

- `stepRound` hält die Effektliste an, bis alle Figuren da sind. Steht die Spielfigur in einem anderen Raum, geht niemand sichtbar, Flags und Folgen kommen wie sonst.
- Findet eine Figur ihren Weg nicht, meldet der Kern `path.*`. Die Flags fallen trotzdem, sie steht dann am neuen Platz.
- `resetRound` löscht alle Flags der Runde, auch solche aus älterem Inhalt.
- **Nach einer Veröffentlichung:** Entfällt ein Punkt oder eine Aufgabe, steht eine Figur von dort wieder am Ausgangsplatz. Bekommt die Runde eine neue `id`, beginnt sie auch in alten Spielständen von vorn. Kennungen von Runden, Figuren, Punkten und Aufgaben stecken in den Flags: Benenne sie und die Flags selbst danach nicht mehr um, ein alter Spielstand fände seinen Stand sonst nicht wieder.
- **Ändert sich `bell.after`:** Schlug die Glocke in einem alten Spielstand schon, bleibt die Figur zu spät und die Glocke schlägt nicht noch einmal. Liegt `after` jetzt früher, schlägt sie im nächsten Schritt, spätestens mit der verspäteten Ankunft.

## Prüfungen

| Code | Wann |
|---|---|
| `content.ref-missing` | Runde, Raum oder Figur gibt es nicht, oder die Figur hat in diesem Raum keinen Eintrag |
| `round.task-unknown` | `startTask` nennt eine Aufgabe, die die Runde nicht hat |
| `round.task-misplaced` | Eine Aufgabe liegt an einem unbekannten Punkt oder am Ziel, oder ein Punkt kommt mehrmals vor |
| `round.task-id-numeric` | Die Kennung einer Aufgabe besteht nur aus Ziffern. JSON ordnet solche Schlüssel um |
| `round.unreachable` | Kein Fußweg vom Ausgangsplatz über alle Punkte, oder von einem Posten zu einer Aufgabe |
| `round.figure-invalid` | Die Figur hat am Ausgangsplatz ein `rest`, steht mehrmals in `figures` oder gehört in diesem Raum schon zu einer Runde oder einem [Handlungszähler](handlungszaehler.md) |
| `round.spawn-in-zone` | Ein Spawn des Raums liegt in einer `zone` |
| `round.reset-stays` | `spotted` setzt die eigene Runde zurück, ohne den Raum zu wechseln |
| `round.look-steps` | `stepRound` steht unter `look` |

**`round.reset-stays`** folgt auch Zwischensequenzen, Gesprächen und Zählern, die `spotted` startet. Der Raumwechsel darf also dort stehen. Ob zwei `if` zusammengehören, weiß die Prüfung nicht: `resetRound` und `changeRoom` gehören in denselben Zweig, oder `changeRoom` steht hinter beiden.

**Grenze:** Bei [Gesprächen ohne Ausweg](aktionen.md#dialog) zählen `startTask` und `resetRound` mit, `stepRound` ändert dort nichts. Was ein Schritt ergibt, hängt davon ab, wo die Figuren stehen.

## Fehler zur Laufzeit

| Code | Wann |
|---|---|
| `effect.round-missing` | Effekt mit einer Runde, die es nicht gibt |
| `round.task-unknown` | `startTask` mit einer unbekannten Aufgabe |
