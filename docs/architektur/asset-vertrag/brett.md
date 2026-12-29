# Asset-Vertrag: Brett

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Die Effekte `openBoard` und `resetBoard` stehen auch in der Liste der [Effekte](aktionen.md#effekte).

## Aufbau

`content/boards/<id>.json` (FA-E-62, FA-E-68, FA-E-70). Ein Brett hat Stücke, Plätze und eine Lösung. Der Spieler legt die Stücke und bestätigt dann. Damit gehen Zuordnen, Ordnen und Zusammenlegen.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `pieces` | 1 bis 12 Stücke, je `text` mit höchstens 120 Zeichen | ja | Der Text steht auf dem Stück und ist sein Name für Vorleser |
| `places` | Liste, 1 bis 12 Plätze, je `id` und freiwillig `at` | ja | `at` ist ein Klickziel des Raums (`hotspot-…`), dort liegt der Platz im Bild. Die Reihenfolge der Liste ist die Reihenfolge beim Ordnen |
| `turns` | ganze Zahl, 1 bis 12 | nein | Drehschritte einer ganzen Umdrehung. Ohne Angabe 1: Nichts lässt sich drehen |
| `solution` | je Platz `piece` und freiwillig `turn` | ja, mindestens ein Platz | `turn` ist ohne Angabe 0. Ein Platz ohne Eintrag muss leer bleiben |
| `after` | `keep`, `prefix` oder `end` | ja | nach einem Fehler: Alles bleibt liegen, alles ab dem ersten falschen Platz wird frei, oder das Brett schließt |
| `confirm` | Text, höchstens 20 Zeichen | nein | Aufschrift des Knopfs, sonst „Bestätigen“ |
| `needs` | `if` (Bedingung), `else` (Effekte) | nein | Gilt `if` beim Bestätigen nicht, läuft `else`. Gewertet wird dann nichts |
| `solved` | Effekte | ja, auch leer | alles richtig |
| `wrong` | Effekte | ja, auch leer | mindestens ein Stück liegt falsch |
| `limit` | `count` (1 bis 9), `effects`, freiwillig `reset` | nein | Beim `count`-ten Fehler laufen `effects` statt `wrong`. Mit `reset: true` beginnen Stücke und Fehlerzahl von vorn |

```json
{
  "schemaVersion": 1,
  "id": "ablage",
  "pieces": { "zettel-a": { "text": "Ein Zettel." }, "zettel-b": { "text": "Noch einer." } },
  "places": [{ "id": "links", "at": "hotspot-kiste" }, { "id": "rechts", "at": "hotspot-regal" }],
  "solution": { "links": { "piece": "zettel-b" }, "rechts": { "piece": "zettel-a" } },
  "after": "keep",
  "solved": [{ "type": "setFlag", "flag": "ablage.fertig" }],
  "wrong": [{ "type": "say", "text": "So nicht." }],
  "limit": { "count": 3, "reset": true, "effects": [{ "type": "say", "text": "Noch einmal von vorn." }] }
}
```

## Bestätigen

1. Fehlt noch ein Stück, geschieht nichts. Es zählt nicht als Fehler.
2. Gilt `needs.if` nicht, läuft `needs.else`, und das Brett bleibt offen.
3. **Richtig:** Das Brett schließt, dann läuft `solved`, genau einmal. Ein gelöstes Brett öffnet nicht mehr, bis `resetBoard` es zurücksetzt.
4. **Falsch:** Das zählt einen Fehler, egal wie viele Stücke falsch liegen. Dann wirkt `after`, dann läuft `wrong`, beim `count`-ten Fehler `limit.effects`.

Verschieben und Drehen kosten nie etwas. Ohne `reset` läuft nach `limit.effects` bei weiteren Fehlern wieder `wrong`.

**Nach einer Veröffentlichung:** `limit.count` darf sinken und steigen. Das Flag `board.<brett>.limit` merkt sich, dass die Folgen der Grenze schon gelaufen sind. Die `id` eines Bretts dagegen nie umbenennen: Sonst ist es in alten Spielständen nicht mehr gelöst, und `solved` läuft noch einmal.

## Zur Laufzeit

- `openBoard` hält die Effektliste an, bis das Brett zu ist und seine Folgen fertig sind.
- **Folgen laufen bei geschlossenem Brett.** `solved`, `limit.effects` und `wrong` mit `after: "end"` dürfen deshalb auch Gespräche beginnen oder den Raum wechseln.
- Befehle: `place(piece, place)` legt ein Stück, auf einem belegten Platz tauschen beide, `null` legt es neben das Brett. `turnPiece(piece, by)` dreht um einen Schritt, `1` im Uhrzeigersinn, `-1` dagegen. `confirmBoard()` wertet, `closeBoard()` legt weg. Alle vier gehen auch, während ein Skript läuft.
- **Der Stand sind Flags,** die nur der Kern setzt: `board.<brett>.at.<stück>.<platz>`, `board.<brett>.turn.<stück>.<n>`, `board.<brett>.wrong.<n>`, `board.<brett>.limit` und `board.<brett>.solved`. Bedingungen lesen sie wie jedes andere Flag. Das Format des Spielstands bleibt gleich.
- Bei offenem Brett wird nicht gespeichert. Weggelegt bleibt alles liegen, auch über das Laden hinweg.
- Eine Sanduhr läuft bei offenem Brett weiter. Läuft sie ab, schließt es.
- Überspringen beendet nur einen laufenden Satz, nie das Brett.
- `state.board` nennt das offene Brett. Dazu kommen die Ereignisse `boardOpened` und `boardClosed`.

## Ansicht

Unten liegt eine Ablage mit den freien Stücken als Papierstreifen, dahinter bleibt der Raum zu sehen. Haben alle Plätze ein `at` und ist jedes Ziel im Raum, liegen sie an ihren Klickzielen und heißen auch so. Liegen Ziele dicht beieinander, rücken die Plätze auseinander. Sonst stehen alle als Reihe über der Ablage und heißen „Platz 1“, „Platz 2“ und so weiter.

| Handlung | Maus oder Finger | Tasten |
|---|---|---|
| Legen | ziehen, oder erst das Stück, dann den Platz anklicken | `Tab` zum Stück, Eingabe, `Tab` zum Platz, Eingabe |
| Zurücklegen | in die Ablage ziehen | Stück wählen, dann „Zurück in die Ablage“ |
| Drehen | Mausrad oder der kleine Knopf am gewählten Stück | `Q` und `E` |
| Weglegen | „Weglegen“ | `Esc` |

- Der Knopf zum Bestätigen ist grau, solange ein Stück fehlt.
- Spricht jemand, beendet ein Klick den Satz.
- **Die Ansicht verrät nichts:** Weder Farbe noch Klang noch ein Text für Vorleser unterscheidet richtig von falsch. Das sagen nur die Effekte.
- **In 3D** kann ein Brett auch als echte Dinge auf einem Tisch im Raum liegen, mit naher Kamera und eigener Bedienung ([Brett im Raum](../../../engine3d/docs/vertrag/brett.md)). Regeln, Befehle und Flags bleiben dieselben. Ohne Eintrag dort gilt die Ansicht mit den Papierstreifen.
- Nach einer Tür erscheint das Brett in 3D erst, wenn die Fahrt vorbei ist.

## Prüfungen

| Code | Wann |
|---|---|
| `board.solution-invalid` | Lösung, Plätze und Stücke passen nicht zusammen: etwas ist unbekannt oder doppelt, oder `turn` ist nicht kleiner als `turns` |
| `board.effect-inside` | `needs.else`, oder `wrong` ohne `after: "end"`, enthält etwas anderes als `say`, `wait`, `setFlag`, `clearFlag`, `face`, `playAnimation` und `if`. Diese Listen laufen bei offenem Brett |
| `board.in-scene` | `openBoard` läuft in einem Gespräch oder einer Zwischensequenz, auch über einen Raumwechsel in der Sequenz. Es gehört dahinter |
| `content.ref-missing` | `openBoard` oder `resetBoard` nennt ein Brett, das es nicht gibt, oder kein Raum hat alle Klickziele aus `at` |

## Fehler zur Laufzeit

| Code | Wann |
|---|---|
| `board.incomplete` | `confirmBoard`, solange noch etwas fehlt |
| `board.piece-unknown`, `board.place-unknown` | Stück oder Platz gibt es auf dem Brett nicht |
| `command.board-closed` | Befehl ohne offenes Brett |
| `command.busy` | `confirmBoard`, während am Brett noch Effekte laufen |
| `effect.board-missing` | `openBoard` oder `resetBoard` mit einem unbekannten Brett |
| `effect.board-open` | `openBoard`, solange ein Brett offen ist |
