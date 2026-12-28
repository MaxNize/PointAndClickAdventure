# Asset-Vertrag: Handlungszähler

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Die Effekte `advance` und `resetCounter` stehen auch in der Liste der [Effekte](aktionen.md#effekte).

## Zähler

`content/counters/<id>.json` (FA-E-69). Ein Handlungszähler rückt mit jeder zählenden Handlung eine Station weiter. Auf Wunsch geht dabei eine Figur mit, etwa eine Aufsicht auf ihrem Rundgang. An der letzten Station geschieht etwas.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `stations` | ganze Zahl 1 bis 24 | ja | Zahl der Stationen |
| `figure` | Figur-ID | nein | Sie geht zu ihrem nächsten Platz, wenn sie im aktuellen Raum steht. Ohne `figure` wird nur gezählt |
| `arrived` | Effektliste | ja | läuft an der letzten Station, genau einmal |

```json
{
  "schemaVersion": 1,
  "id": "rundgang",
  "stations": 3,
  "figure": "figur-b",
  "arrived": [{ "type": "say", "speaker": "figur-b", "text": "Rundgang beendet." }]
}
```

**Was zählt, sagt der Autor:** Er stellt `{ "type": "advance", "counter": "rundgang" }` ans Ende der Effektliste einer Handlung. So wirkt erst die Handlung, dann rückt die Figur weiter. Alles ohne `advance` ist frei, auch Ansehen.

**Der Stand sind Flags,** die der Kern selbst setzt: `counter.rundgang.1`, `counter.rundgang.2` und so weiter. Sie sammeln sich an, `counter.rundgang.2` heißt also „mindestens zwei zählende Handlungen“. Bedingungen lesen sie wie jedes andere Flag, und sie stehen im Spielstand.

**Stationen einer Figur** sind [mehrere Plätze](raum.md) im Raum, vom letzten zum ersten. Es gilt der erste, dessen Bedingung erfüllt ist:

```text
"characters": [
  { "character": "figur-b", "x": 900, "y": 900, "visibleIf": { "flag": "counter.rundgang.2" }, … },
  { "character": "figur-b", "x": 700, "y": 900, "visibleIf": { "flag": "counter.rundgang.1" }, … },
  { "character": "figur-b", "x": 500, "y": 900, … }
]
```

- **`advance`** lässt die Figur zuerst zu dem Platz gehen, der mit der nächsten Station gilt, und setzt danach das Flag. So springt sie nicht. Steht sie nicht im Raum, sitzt sie auf einem Ruheplatz oder ändert sich ihr Platz nicht, wird nur das Flag gesetzt. An der letzten Station läuft danach `arrived` an derselben Stelle der Liste. Jedes weitere `advance` tut nichts.
- **`resetCounter`** löscht alle Flags des Zählers, die Figur steht sofort wieder an ihrem ersten Platz. „Die Szene beginnt neu“ heißt in `arrived`: `resetCounter`, eigene Flags löschen, dann `changeRoom` in denselben Raum.
- **Über mehrere Räume** zählt derselbe Zähler weiter. Weil sich die Flags ansammeln, gilt ein alter Platz auch später noch. Verlässt die Figur einen Raum an Station 2, braucht ihr letzter Platz dort deshalb zusätzlich `{ "not": { "flag": "counter.rundgang.2" } }`.
- **Kein Platz für die nächste Station im selben Raum:** Die Figur verschwindet vor den Augen des Spielers. Gib ihr dort einen letzten Platz am Rand oder an der Tür, oder lass sie in einer Zwischensequenz abgehen.
- **Nach einer Veröffentlichung** bekommt der Zähler eine neue Kennung (`id` und Dateiname), wenn du `stations` änderst oder `arrived` um ein Flag ergänzt, das die Geschichte braucht. Er beginnt dann auch in alten Spielständen von vorn. Mit der alten Kennung gilt für Stände, die dort schon angekommen sind:
  - Mehr Stationen: `arrived` läuft an der neuen letzten Station ein zweites Mal.
  - Weniger Stationen: Wer die neue letzte Station schon erreicht hat, löst `arrived` gar nicht mehr aus.
  - Neues Flag in `arrived`: Es fehlt in diesen Ständen für immer.
- Einen Zähler, den es nicht gibt, meldet der Kern als `effect.counter-missing`, die Liste läuft weiter.

| Prüfung | Fehlercode |
|---|---|
| Zähler, Figur und alle Ziele in `arrived` gibt es | `content.ref-missing` |
| Jede gelesene Station gibt es, und irgendwo steht `advance` für den Zähler | `content.flag-never-set` |
| Nur die Engine setzt und löscht Flags, die mit `counter.` oder `scale.` beginnen. Ausnahme: `start.flags` einer [Schicht](../../../engine3d/docs/vertrag/schicht.md), denn dort steht der Endstand des Spiels darunter | `content.flag-reserved` |
| `look` enthält kein `advance` | `counter.look-advances` |
| An jeder Station hat die Figur in höchstens einem Raum einen gültigen Platz | `counter.figure-twice` |
| Die Figur kommt zu Fuß genau an ihren nächsten Platz: Beide liegen in der begehbaren Fläche, und ein Weg führt hin | `counter.station-unreachable` |
| Die Plätze hängen an so wenigen Bedingungen, dass sich alle Spielstände durchspielen lassen | `counter.conditions-too-many` |

Zwei Räume meldet `counter.figure-twice` nur, wenn die Figur in jedem Spielstand auch im anderen steht, sobald sie im einen steht. Hängen die Plätze an Flags, die nichts miteinander zu tun haben, etwa an verschiedenen Tagen, sieht die Prüfung das nicht. `counter.station-unreachable` prüft nur Wege, die sie wirklich geht. Ein [Ruheplatz](raum.md) darf neben der Fläche liegen: Sie geht bis an den Rand und sitzt dann.

Für beide Prüfungen spielt der Validator die Bedingungen der Plätze durch, höchstens 1024 Spielstände. Bis zu 10 verschiedene Flags und Gegenstände je zwei Räume passen immer hinein, die Flags des Zählers zählen nicht mit. Darüber bleibt offen, ob die Plätze zusammenpassen: Der Validator meldet dann `counter.conditions-too-many` und keinen Fehler an einem bestimmten Platz. Abhilfe ist ein Flag, das mehrere Bedingungen zusammenfasst.
