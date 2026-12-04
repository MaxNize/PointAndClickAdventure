# Asset-Vertrag: Aktionen, Dialog, Zwischensequenz

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**.

## Aktionen

Hotspots, Figuren, Gegenstände, Dialoge und Zwischensequenzen nutzen dasselbe Vokabular. Es ist fest und wird nur per Story erweitert. Unbekannte Typen meldet der Validator (`content.schema`).

### Verben

| Schlüssel | Im Menü | Für |
|---|---|---|
| `look` | Ansehen | alle Interaktionsziele, Pflicht |
| `take` | Nehmen | Hotspots, Gegenstände |
| `use` | Benutzen | Hotspots |
| `open` | Öffnen | Hotspots |
| `talk` | Reden | Figuren, Hotspots |
| `useItem` / `give` | Gegenstand benutzen … / Geben … | erscheint bei nichtleerem Inventar immer |

Das Kontextmenü (FA-E-06) zeigt den Anzeigenamen des Ziels als Titel: Hotspot `name`, Figur `name` aus `character.json`, Gegenstand `name` aus `item.json`. Darunter stehen die Verben des Ziels in der Reihenfolge dieser Tabelle, „Ansehen“ immer zuerst. Fehlt `look` (nur bei Gegenständen möglich), sagt „Ansehen“ die `description` aus `item.json`. Fehlt `item.json` (`content.ref-missing`), stehen dort die ID und der Standardtext `defaults.look` aus `game.json`. Der Gegenstands-Eintrag steht bei Figuren als „Geben …“, sonst als „Gegenstand benutzen …“.

### Bedingungen

Eine Bedingung ist ein Objekt mit genau einem Schlüssel.

| Bedingung | Erfüllt, wenn |
|---|---|
| `{ "flag": "<flag>" }` | Flag gesetzt |
| `{ "hasItem": "<gegenstand-id>" }` | Gegenstand mindestens einmal im Inventar |
| `{ "not": <bedingung> }` | Bedingung nicht erfüllt |
| `{ "all": [<bedingung>, …] }` | alle erfüllt |
| `{ "any": [<bedingung>, …] }` | mindestens eine erfüllt |

`visibleIf` an Platzierungen ist eine Bedingung.

### Effekte

Ein Effekt ist ein Objekt mit `type`. Effektlisten laufen der Reihe nach. Wartende Effekte halten die Liste an, bis sie fertig sind.

| `type` | Felder | Wirkung | Wartet |
|---|---|---|---|
| `say` | `text`, `speaker?` (Figur-ID, Standard: Spielfigur) | Sprechtext über der Figur | ja, Sprechdauer |
| `setFlag` | `flag` | Flag setzen | nein |
| `clearFlag` | `flag` | Flag löschen | nein |
| `addItem` | `item` | Anzahl im Inventar um 1 erhöhen, bei Questgegenständen höchstens bis `maxCount`. Ist die Höchstmenge erreicht, bleibt der Bestand und der Kern meldet das Ereignis `error` mit `inventory.quest-limit` (FA-G-07) | nein |
| `removeItem` | `item` | Anzahl im Inventar um 1 senken | nein |
| `pickUp` | `item` | `addItem` und Flag `item.<raum-id>.<gegenstand-id>.taken` für den aktuellen Raum, die Platzierung verschwindet. Bei erreichter Höchstmenge passiert nichts davon. Fehler: `item.not-in-room` (im aktuellen Raum nicht platziert oder `visibleIf` nicht erfüllt), `item.already-taken` | nein |
| `walkTo` | `x`, `y` oder `hotspot` (Schlüssel wie in `room.json`, z. B. `hotspot-kiste`), `character?` | Figur läuft hin | ja |
| `face` | `facing`, `character?` | Blickrichtung setzen | nein |
| `playAnimation` | `animation`, `character?` | Animation einmal abspielen | ja, eine `duration` |
| `changeRoom` | `room`, `spawn` | Raumwechsel | ja |
| `startDialog` | `dialog` | Dialog starten | ja, bis Dialogende |
| `startCutscene` | `cutscene` | Zwischensequenz starten | ja, bis Sequenzende |
| `if` | `cond`, `then`, `else?` | Verzweigung | wie der gewählte Zweig |
| `wait` | `ms` | Pause | ja |
| `endGame` | – | Spielende: Endbildschirm mit dem Titel aus `game.json`, danach keine Eingaben und keine Effekte mehr (FA-E-22) | – |

Ohne `character` wirkt ein Effekt auf die Spielfigur.

| Prüfung | Fehlercode |
|---|---|
| Jede referenzierte Raum-, Figur-, Gegenstands-, Dialog-, Sequenz- und Animations-ID existiert | `content.ref-missing` |
| Jedes gelesene Flag wird irgendwo gesetzt (Ausnahme: `item.<raum-id>.<gegenstand-id>.taken`) | `content.flag-never-set` |

### Ablauf zur Laufzeit

Der Effekt-Läufer in `src/engine/core/effects/` führt Effektlisten aus (FA-E-17):

- `runtime.runEffects(effects)` hängt die Liste an die Warteschlange und führt sofort aus, was nicht wartet. Läuft schon eine Liste, kommt die neue danach dran. `runtime.busy` ist wahr, solange ein Effekt wartet oder Effekte anstehen.
- Ein wartender Effekt hält die Schlange an. `tick(dtMs)` gibt ihm Spielzeit. Ist er fertig, bekommt der nächste Effekt die übrige Zeit im selben Tick.
- `if` prüft seine Bedingung erst, wenn es an der Reihe ist, und setzt den gewählten Zweig an seine Stelle. Fehlt `else` und ist die Bedingung nicht erfüllt, läuft die Liste weiter.
- Flags und Inventar ändern sich nur über `core/state/world.ts`, auch `runtime.setFlag` und der DEV-Testzugang. Jeder Erhalt läuft über `world.addItem`, dort gilt die Höchstmenge aus dem aktuellen Inhalt (FA-G-07). Bei echtem Wechsel meldet der Kern `flagChanged { flag, on }` oder `inventoryChanged { item, count }` und danach `partVisibilityChanged` für jedes Raumteil, dessen `visibleIf` umschlägt (FA-E-23).
- Je Typ trägt `HANDLERS` in `core/effects/handlers.ts` einen Handler ein. Bisher gibt es `if`, `setFlag`, `clearFlag`, `addItem`, `removeItem`, `pickUp` (in `core/effects/items/pickUp.ts`, FA-G-09), `wait`, `say`, `endGame`, `walkTo`, `face`, `playAnimation` (in `core/effects/figures/`) und `startCutscene` (in `core/effects/cutscene/`, FA-E-20). Für die übrigen Typen meldet der Läufer `effect.unsupported` und macht mit dem nächsten Effekt weiter.
- `walkTo`, `face` und `playAnimation` (FA-E-20) wirken ohne `character` auf die Spielfigur. Eine andere Figur muss sichtbar im aktuellen Raum platziert sein, sonst `effect.character-missing`. `walkTo` läuft über die Wegsuche (ein Ziel außerhalb der Fläche wird verschoben) und hält die Liste bis zur Ankunft an, die Figur zeigt `walk`. Bewegt wird in `tick` wie die Spielfigur, mit `speed` der Figur mal Tiefenskalierung. Ohne Weg kommt der Code der Wegsuche (`path.*`), bei unbekanntem Hotspot `effect.hotspot-unknown`. `face` setzt die Blickrichtung sofort. `playAnimation` hält die Liste für `duration` der Animation an, so lange ist ihr Name der Figurenzustand, die Darstellung spielt sie. Unbekannter Name: `effect.animation-unknown`. Jede Änderung an Position oder Blickrichtung meldet `actorMoved`. Die Pose einer Nebenfigur ist flüchtig ([Zustand](ablauf.md#zustand)).
- `say` (FA-E-18, `core/speech/`) hält die Liste für die Sprechdauer aus `game.json` an. Die Figur zeigt so lange `talk`. Der Kern meldet `say { actor, character, text, durationMs, textColor }` beim Start und `sayEnded { actor }` am Ende. Die Darstellung zeigt dazwischen die Textblase über dem Kopf der Figur. Blase, `talk` und Liste enden im selben `tick`. Ohne `speaker` spricht die Spielfigur. Eine andere Figur muss im aktuellen Raum sichtbar platziert sein, sonst meldet der Kern `effect.speaker-missing` und die Liste läuft weiter.
- Der Befehl `skip` beendet den laufenden Sprechtext sofort, die Liste läuft weiter. Ohne Sprechtext passiert nichts. In einer Zwischensequenz spult `skip` die ganze Sequenz vor ([Zwischensequenz](#zwischensequenz)). `wait`, `walkTo` und `playAnimation` lassen sich außerhalb einer Sequenz nicht überspringen. Ein Linksklick während eines Sprechtexts oder einer Sequenz schickt `skip` statt `walkTo`.
- `endGame` (FA-E-22) hält die Spielfigur an, beendet `talk` aller Figuren und meldet einmal `gameEnded`. Danach verwirft der Läufer den Rest der Liste, vorgemerkte und neue Effekte. `dispatch` lehnt jeden Befehl mit `game.ended` ab, auch `skip`, `tick` ändert nichts mehr, auch nach `replaceContent`. Die Darstellung zeigt den Endbildschirm (`data-end-screen`) und schickt keine Befehle mehr.
- Die Warteschlange ist flüchtig und steht nicht im Spielstand.

Aktionen an Interaktionszielen startet der Befehl `interact(target, verb)` (FA-E-06). `target` ist `hotspot-<name>`, die Figur-ID einer platzierten Figur oder die Gegenstands-ID eines platzierten Gegenstands, wie im [Lösungsweg](ablauf.md#lösungsweg). Ziele mit nicht erfüllter `visibleIf` und aufgenommene Gegenstände gibt es nicht (`command.target-unknown`), ein Verb ohne Eintrag am Ziel meldet `command.verb-unknown`.

- Die Spielfigur läuft zuerst zum `walkTo`-Punkt des Ziels. Bei Ankunft dreht sie sich nach `facing` (nur Hotspots), danach startet die Effektliste des Verbs wie bei `runtime.runEffects`. Steht sie schon dort, startet die Liste sofort.
- Der Anlaufweg zählt nicht zu `runtime.busy`. Jeder angenommene Befehl außer `skip` und `choose`, auch ein neues `walkTo`, jeder Raumwechsel (`roomEntered`) und das Spielende (`gameEnded`) verwerfen die vorgemerkte Aktion. Den Mechanismus „hinlaufen, dann handeln“ (`core/interaction/approach.ts`) nutzt mit FA-E-16 auch `exit`.
- Solange `runtime.busy` gilt, lehnt der Kern jeden Befehl mit `command.busy` ab. Ausnahmen stehen in `ALLOWED_WHILE_BUSY` (`core/runtime/commands.ts`): `skip` (FA-E-18), mit FA-E-19 `choose`. Während eines Sprechtexts schicken Links- und Rechtsklick `skip`. Die Darstellung zeigt `command.busy` nicht als Fehler an.

## Dialog

`content/dialogs/<id>.json`

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `start` | Knoten-ID | ja | Startknoten |
| `nodes` | Objekt `Knoten-ID → Knoten` | ja | – |
| Knoten `lines[]` | `{ speaker, text }` | ja | `speaker`: Figur-ID oder `player` |
| Knoten `effects` | Effektliste | nein | läuft nach den Zeilen |
| Knoten `options[]` | `{ id, text, if?, effects?, next \| end }` | nein | Ohne Optionen endet der Dialog nach dem Knoten. Optionen mit nicht erfüllter Bedingung erscheinen nicht. |

```json
{
  "schemaVersion": 1,
  "id": "test-dialog",
  "start": "hallo",
  "nodes": {
    "hallo": {
      "lines": [{ "speaker": "figur-b", "text": "Hallo." }],
      "options": [
        { "id": "frage", "text": "Was ist in der Kiste?", "next": "kiste" },
        { "id": "tschuess", "text": "Tschüss.", "end": true }
      ]
    },
    "kiste": {
      "lines": [{ "speaker": "figur-b", "text": "Ein Würfel." }],
      "effects": [{ "type": "setFlag", "flag": "von-kiste-gehoert" }],
      "options": [{ "id": "zurueck", "text": "Noch etwas …", "next": "hallo" }]
    }
  }
}
```

| Prüfung | Fehlercode |
|---|---|
| `start` und jedes `next` verweisen auf einen Knoten | `dialog.node-unknown` |
| Jeder Knoten ist vom Start aus erreichbar | `dialog.unreachable` |
| Von jedem Knoten ist ein Ende erreichbar (Rücksprünge erlaubt) | `dialog.no-end` |
| Options-IDs sind je Knoten eindeutig | `dialog.option-duplicate` |

## Zwischensequenz

`content/cutscenes/<id>.json` mit `schemaVersion`, `id` und `steps` (Effektliste). Während der Sequenz nimmt das Spiel keine Eingaben außer `skip` an. `skip` führt alle verbleibenden Zustandsänderungen sofort aus: Figuren stehen am Ziel, Flags und Inventar sind gesetzt, Texte entfallen.

Zur Laufzeit (FA-E-20, `core/effects/cutscene/`):

- `startCutscene` spielt `steps` in einem eigenen Läufer ab und hält die aufrufende Liste bis zum Ende an. Der Kern meldet `cutsceneStarted { cutscene }` und am Ende `cutsceneEnded { cutscene, skipped }`. Solange sie läuft, ist `runtime.busy` wahr, Befehle außer `skip` lehnt der Kern mit `command.busy` ab. `state.cutscenes` nennt die laufenden Sequenzen, flüchtig.
- `skip` spult vor: Der wartende und jeder folgende Effekt stellen sofort ihr Endergebnis her (`Blocker.finish`, danach unbegrenzte Zeit), sofortige Effekte laufen normal. `walkTo` setzt die Figur ans Ziel mit der Blickrichtung des letzten Teilstücks, `say` und `wait` enden, `if` prüft seine Bedingung wie im Ablauf. Der Zustand ist danach derselbe wie nach vollständigem Ablauf. `endGame` in der Sequenz beendet das Spiel auch beim Vorspulen.
- Eine Sequenz darf eine andere starten, sie läuft an ihrer Stelle, `skip` spult beide vor. Startet sie sich selbst, direkt oder über andere, meldet der Kern `effect.cutscene-recursive` und läuft ohne sie weiter. Eine unbekannte Sequenz meldet `effect.cutscene-unknown`.
- Ein Effekt, der nach `finish` weiter wartet (später z. B. ein Dialog, FA-E-19), hält auch das Vorspulen an. Für FA-DEV-14 (ab Schritt n) spult der Läufer die Schritte 0 bis n−1 auf demselben Weg vor.

```json
{
  "schemaVersion": 1,
  "id": "test-sequenz",
  "steps": [
    { "type": "walkTo", "character": "figur-b", "x": 1000, "y": 950 },
    { "type": "face", "character": "figur-b", "facing": "front" },
    { "type": "say", "speaker": "figur-b", "text": "Fertig." },
    { "type": "setFlag", "flag": "sequenz-gesehen" }
  ]
}
```

