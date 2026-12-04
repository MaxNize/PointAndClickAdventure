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

Das Kontextmenü (FA-E-06) zeigt den Anzeigenamen des Ziels als Titel: Hotspot `name`, Figur `name` aus `character.json`, Gegenstand bis zum Schema für `item.json` seine ID. Darunter stehen die Verben des Ziels in der Reihenfolge dieser Tabelle, „Ansehen“ immer zuerst. Fehlt `look` (nur bei Gegenständen möglich), sagt „Ansehen“ den Standardtext `defaults.look` aus `game.json`. Der Gegenstands-Eintrag steht bei Figuren als „Geben …“, sonst als „Gegenstand benutzen …“.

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
| `addItem` | `item` | Anzahl im Inventar um 1 erhöhen, bei Questgegenständen höchstens bis `maxCount` (die Laufzeit prüft die Höchstmenge erst mit FA-G-07, bis dahin zählt sie ohne Grenze) | nein |
| `removeItem` | `item` | Anzahl im Inventar um 1 senken | nein |
| `pickUp` | `item` | `addItem` und Flag `item.<raum-id>.<gegenstand-id>.taken` für den aktuellen Raum, die Platzierung verschwindet. Bei erreichter Höchstmenge passiert nichts davon. | nein |
| `walkTo` | `x`, `y` oder `hotspot`, `character?` | Figur läuft hin | ja |
| `face` | `facing`, `character?` | Blickrichtung setzen | nein |
| `playAnimation` | `animation`, `character?` | Animation einmal abspielen | ja, eine `duration` |
| `changeRoom` | `room`, `spawn` | Raumwechsel | ja |
| `startDialog` | `dialog` | Dialog starten | ja, bis Dialogende |
| `startCutscene` | `cutscene` | Zwischensequenz starten | ja, bis Sequenzende |
| `if` | `cond`, `then`, `else?` | Verzweigung | wie der gewählte Zweig |
| `wait` | `ms` | Pause | ja |
| `endGame` | – | Spielende, Endbildschirm (FA-E-22) | – |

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
- Flags und Inventar ändern sich nur über `core/state/world.ts`, auch `runtime.setFlag` und der DEV-Testzugang. Bei echtem Wechsel meldet der Kern `flagChanged { flag, on }` oder `inventoryChanged { item, count }` und danach `partVisibilityChanged` für jedes Raumteil, dessen `visibleIf` umschlägt (FA-E-23).
- Je Typ trägt `HANDLERS` in `core/effects/handlers.ts` einen Handler ein. Bisher gibt es `if`, `setFlag`, `clearFlag`, `addItem`, `removeItem` und `wait`. Für die übrigen Typen meldet der Läufer `effect.unsupported` und macht mit dem nächsten Effekt weiter.
- Die Warteschlange ist flüchtig und steht nicht im Spielstand.

Aktionen an Interaktionszielen startet der Befehl `interact(target, verb)` (FA-E-06). `target` ist `hotspot-<name>`, die Figur-ID einer platzierten Figur oder die Gegenstands-ID eines platzierten Gegenstands, wie im [Lösungsweg](ablauf.md#lösungsweg). Ziele mit nicht erfüllter `visibleIf` und aufgenommene Gegenstände gibt es nicht (`command.target-unknown`), ein Verb ohne Eintrag am Ziel meldet `command.verb-unknown`.

- Die Spielfigur läuft zuerst zum `walkTo`-Punkt des Ziels. Bei Ankunft dreht sie sich nach `facing` (nur Hotspots), danach startet die Effektliste des Verbs wie bei `runtime.runEffects`. Steht sie schon dort, startet die Liste sofort.
- Der Anlaufweg zählt nicht zu `runtime.busy`. Jeder angenommene Befehl, auch ein neues `walkTo`, verwirft die vorgemerkte Aktion. Den Mechanismus „hinlaufen, dann handeln“ (`core/interaction/approach.ts`) nutzt mit FA-E-16 auch `exit`.
- Solange `runtime.busy` gilt, lehnt der Kern jeden Befehl mit `command.busy` ab. Ausnahmen stehen in `ALLOWED_WHILE_BUSY` (`core/runtime/commands.ts`), dort kommen `skip` (FA-E-18) und `choose` (FA-E-19) dazu. Die Darstellung zeigt `command.busy` nicht als Fehler an.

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

