# Asset-Vertrag: Brett

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Die Effekte `openBoard` und `resetBoard` stehen auch in der Liste der [Effekte](aktionen.md#effekte).

## Aufbau

`content/boards/<id>.json` (FA-E-62, FA-E-68, FA-E-70). Ein Brett hat Stücke, Plätze und eine Lösung. Der Spieler legt die Stücke und bestätigt dann. Damit gehen Zuordnen, Ordnen und Zusammenlegen. Mit `"rule": "plan"` wird daraus eine [Karte zum Wegplanen](#karte-zum-wegplanen) mit eigenen Feldern.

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

## Karte zum Wegplanen

Mit `"rule": "plan"` setzt der Spieler Figuren an Stationen und geht dann los (FA-E-74). Es gibt keine Lösung, die ganz stimmen muss: Jeder Platz sagt selbst, wen er nimmt, und ein leerer Platz ist erlaubt.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | wie oben |
| `rule` | `plan` | ja | Ohne `rule` gilt der [Aufbau](#aufbau) mit `solution` |
| `pieces.<stück>.text` | Text, höchstens 120 Zeichen | ja | Name der Figur |
| `pieces.<stück>.if` | Bedingung | nein | Nur solange sie gilt, liegt das Stück da |
| `pieces.<stück>.refused` | Text, höchstens 160 Zeichen | ja | Satz der Figur auf jedem Platz, der sie nicht nimmt |
| `pieces.<stück>.refusedAt` | je Platz ein Text, höchstens 160 Zeichen | nein | eigener Satz für diesen Platz, geht `refused` vor |
| `places` | Liste, 1 bis 12 Plätze, je `id`, `accepts` und freiwillig `at` | ja | `accepts` nennt mindestens ein Stück, das hierher passt. In der Reihenfolge der Liste laufen die Folgen |
| `places[].text` | Text, höchstens 40 Zeichen | nein | Name der Station, geht dem Namen des Klickziels vor. Entweder haben ihn alle Plätze oder keiner, und jeder ist anders |
| `go` | Text, höchstens 20 Zeichen | nein | Aufschrift des Knopfs, sonst „Losgehen“ |
| `taken`, `empty` | je Platz Effekte | ja, jeder Platz in beiden, auch leer | läuft beim Losgehen, je nachdem, ob dort ein Stück liegt |

```json
{
  "schemaVersion": 1,
  "id": "botengang",
  "rule": "plan",
  "pieces": {
    "bote": { "text": "Der Bote", "refused": "Da kenne ich mich nicht aus." },
    "koch": { "text": "Die Köchin", "if": { "flag": "suppe.gerettet" }, "refused": "Ich bleibe am Herd.", "refusedAt": { "hof": "Im Regen? Nein." } }
  },
  "places": [{ "id": "kueche", "accepts": ["koch"], "text": "Die Küche" }, { "id": "hof", "accepts": ["bote"], "text": "Der Hof" }],
  "taken": { "kueche": [{ "type": "setFlag", "flag": "botengang.kueche-frei" }], "hof": [] },
  "empty": { "kueche": [{ "type": "setFlag", "flag": "botengang.kueche-umweg" }], "hof": [] }
}
```

1. **Zur Wahl** stehen nur Stücke, deren `if` gilt oder die keines haben. Alle anderen fehlen ohne Lücke, auch für Vorleser. Die Stücke stehen nach ihrem Namen geordnet, nicht wie in der Datei: So verrät ihre Reihenfolge nichts.
2. **Passt ein Stück nicht,** bleibt alles liegen, wie es war, und die Ansicht zeigt seinen Satz mit dem Namen davor. Das ist kein `say`: Die Figur muss nicht im Raum stehen. Der Satz bleibt bis zum nächsten Griff. Es zählt nicht als Fehler.
3. **Tauschen** geht nur, wenn das andere Stück auf den frei werdenden Platz passt. Sonst wird es frei.
4. **Losgehen** geht immer, auch ganz leer. Das Brett schließt, dann läuft Platz für Platz `taken` oder `empty`. Danach öffnet es nicht mehr, bis `resetBoard` es zurücksetzt. Welche Figur half, sagt in `taken` das Flag `board.<brett>.at.<stück>.<platz>`.
5. **Die Folgen laufen direkt nacheinander,** ohne Pause zwischen den Stationen. Liegen die Stationen in verschiedenen Räumen, setzt du hier nur Flags. Was dort zu sehen ist, zeigt dann der Raum, wenn die Spielfigur hinkommt.
6. **Noch einmal von vorn** geht nur hinter dem `openBoard`, das die Karte öffnet. In `taken` und `empty` sind `resetBoard` und `openBoard` derselben Karte ein Fehler, auch in einem `if`, einer Zwischensequenz oder einem Gespräch von dort: Die Folgen aller Stationen stehen da schon an und liefen sonst zweimal.
7. **Jedes Stück passt irgendwo,** und keine zwei Plätze nehmen nur dasselbe eine Stück. Sonst bliebe immer eines übrig oder ein Platz leer.
8. **Gilt `if` eines gelegten Stücks nicht mehr,** etwa nach dem Laden, fehlt es, und sein Platz ist leer. Ebenso liegt ein Stück frei, wenn sein Platz es in neuerem Inhalt nicht mehr nimmt.

`turns`, `solution`, `after`, `needs` und die übrigen Felder von oben gibt es hier nicht. Umgekehrt gelten die Felder dieser Tabelle nur mit `rule`.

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
- Auf einer Karte gibt es davon nur `at` und `solved`. `solved` heißt dort: losgegangen.
- Bei offenem Brett wird nicht gespeichert. Weggelegt bleibt alles liegen, auch über das Laden hinweg.
- Eine Sanduhr läuft bei offenem Brett weiter. Läuft sie ab, schließt es.
- Überspringen beendet nur einen laufenden Satz, nie das Brett.
- `state.board` nennt das offene Brett. Dazu kommen die Ereignisse `boardOpened` und `boardClosed`.
- Auf einer Karte gelingt `place` auch auf einem Platz, der das Stück nicht nimmt. `state.board.refused` nennt dann Stück, Platz und Satz bis zum nächsten `place`, dazu kommt das Ereignis `pieceRefused`. In einem Lösungsweg ist das ein gültiger Schritt.

## Ansicht

Unten liegt eine Ablage mit den freien Stücken als Papierstreifen, dahinter bleibt der Raum zu sehen. Haben alle Plätze ein `at` und ist jedes Ziel im Raum, liegen sie an ihren Klickzielen und heißen auch so. Liegen Ziele dicht beieinander, rücken die Plätze auseinander. Sonst stehen alle als Reihe über der Ablage und heißen „Platz 1“, „Platz 2“ und so weiter. Hat ein Platz einer Karte einen eigenen Namen (`text`), gilt immer der, auch für Vorleser. Lange Namen brechen um, abgeschnitten wird nichts.

| Handlung | Maus oder Finger | Tasten |
|---|---|---|
| Legen | ziehen, oder erst das Stück, dann den Platz anklicken | `Tab` zum Stück, Eingabe, `Tab` zum Platz, Eingabe |
| Zurücklegen | in die Ablage ziehen | Stück wählen, dann „Zurück in die Ablage“ |
| Drehen | Mausrad oder der kleine Knopf am gewählten Stück | `Q` und `E` |
| Weglegen | „Weglegen“ | `Esc` |

- Der Knopf zum Bestätigen ist grau, solange ein Stück fehlt. Auf einer Karte ist er nie grau.
- Der Satz eines unpassenden Stücks steht über den Stücken in der Ablage, auch für Vorleser.
- Spricht jemand, beendet ein Klick den Satz.
- **Die Ansicht verrät nichts:** Weder Farbe noch Klang noch ein Text für Vorleser unterscheidet richtig von falsch. Das sagen nur die Effekte, auf einer Karte der Satz des Stücks.
- **In 3D** kann ein Brett auch als echte Dinge auf einem Tisch im Raum liegen, mit naher Kamera und eigener Bedienung ([Brett im Raum](../../../engine3d/docs/vertrag/brett.md)). Regeln, Befehle und Flags bleiben dieselben. Ohne Eintrag dort gilt die Ansicht mit den Papierstreifen. Eine Karte mit `text` bekommt dort keinen Eintrag: Auf dem Tisch sieht man die Namen nicht.
- Nach einer Tür erscheint das Brett in 3D erst, wenn die Fahrt vorbei ist.

## Prüfungen

| Code | Wann |
|---|---|
| `board.solution-invalid` | Lösung, Plätze und Stücke passen nicht zusammen: etwas ist unbekannt oder doppelt, oder `turn` ist nicht kleiner als `turns`. Auf einer Karte: Ein Platz oder Stück ist unbekannt oder doppelt, ein Platz fehlt in `taken` oder `empty`, `refusedAt` nennt einen Platz, der das Stück nimmt, ein Stück heißt nur nach Ziffern oder passt nirgends, zwei Plätze nehmen nur dasselbe eine Stück, `text` fehlt an einem Teil der Plätze oder steht zweimal gleich da, oder `taken` oder `empty` öffnet dieselbe Karte oder setzt sie zurück |
| `board.effect-inside` | `needs.else`, oder `wrong` ohne `after: "end"`, enthält etwas anderes als `say`, `wait`, `setFlag`, `clearFlag`, `face`, `playAnimation` und `if`. Diese Listen laufen bei offenem Brett |
| `board.in-scene` | `openBoard` läuft in einem Gespräch oder einer Zwischensequenz, auch über einen Raumwechsel in der Sequenz. Es gehört dahinter |
| `content.schema` | `rule: "plan"` und `solution` zugleich, oder ein anderes Feld der falschen Art |
| `content.ref-missing` | `openBoard` oder `resetBoard` nennt ein Brett, das es nicht gibt, oder kein Raum hat alle Klickziele aus `at` |

## Fehler zur Laufzeit

| Code | Wann |
|---|---|
| `board.incomplete` | `confirmBoard`, solange noch etwas fehlt |
| `board.piece-unknown`, `board.place-unknown` | Stück oder Platz gibt es auf dem Brett nicht, oder das Stück steht auf der Karte nicht zur Wahl |
| `command.board-closed` | Befehl ohne offenes Brett |
| `command.busy` | `confirmBoard`, während am Brett noch Effekte laufen |
| `effect.board-missing` | `openBoard` oder `resetBoard` mit einem unbekannten Brett |
| `effect.board-open` | `openBoard`, solange ein Brett offen ist |
