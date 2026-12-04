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
| `walkTo` | `x`, `y` oder `hotspot`, `character?` | Figur läuft hin | ja |
| `face` | `facing`, `character?` | Blickrichtung setzen | nein |
| `playAnimation` | `animation`, `character?` | Animation einmal abspielen | ja, eine `duration` |
| `changeRoom` | `room`, `spawn` | Raumwechsel, Spielfigur steht am Spawn | nein, ohne Übergangsanimation sofort fertig |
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
- Je Typ trägt `HANDLERS` in `core/effects/handlers.ts` einen Handler ein. Bisher gibt es `if`, `setFlag`, `clearFlag`, `addItem`, `removeItem`, `pickUp` (in `core/effects/items/pickUp.ts`, FA-G-09), `wait`, `say`, `endGame`, `changeRoom` (in `core/effects/room/changeRoom.ts`, FA-E-16) und `startDialog` (in `core/dialog/`, FA-E-19, siehe [Dialog zur Laufzeit](#dialog-zur-laufzeit)). Für die übrigen Typen meldet der Läufer `effect.unsupported` und macht mit dem nächsten Effekt weiter.
- `say` (FA-E-18, `core/speech/`) hält die Liste für die Sprechdauer aus `game.json` an. Die Figur zeigt so lange `talk`. Der Kern meldet `say { actor, character, text, durationMs, textColor }` beim Start und `sayEnded { actor }` am Ende. Die Darstellung zeigt dazwischen die Textblase über dem Kopf der Figur. Blase, `talk` und Liste enden im selben `tick`. Ohne `speaker` spricht die Spielfigur. Eine andere Figur muss im aktuellen Raum sichtbar platziert sein, sonst meldet der Kern `effect.speaker-missing` und die Liste läuft weiter.
- Der Befehl `skip` beendet den laufenden Sprechtext sofort, die Liste läuft weiter. Ohne Sprechtext passiert nichts. Ein Linksklick während eines Sprechtexts schickt `skip` statt `walkTo`.
- `endGame` (FA-E-22) hält die Spielfigur an, beendet `talk` aller Figuren und meldet einmal `gameEnded`. Danach verwirft der Läufer den Rest der Liste, vorgemerkte und neue Effekte. `dispatch` lehnt jeden Befehl mit `game.ended` ab, auch `skip`, `tick` ändert nichts mehr, auch nach `replaceContent`. Die Darstellung zeigt den Endbildschirm (`data-end-screen`) und schickt keine Befehle mehr.
- Die Warteschlange ist flüchtig und steht nicht im Spielstand.
- Startet der Läufer mehr als 10 000 Effekte, ohne dass einer wartet, bricht er mit `effect.loop` ab und verwirft die Warteschlange. Das fängt Schleifen ab, z. B. zwei Räume, die sich per `onEnter` gegenseitig zurückschicken. Jeder wartende Effekt setzt die Zählung zurück (FA-E-16).
- `changeRoom` (FA-E-16, `core/effects/room/changeRoom.ts`) setzt den Raum, stellt die Spielfigur an den Spawn und meldet `roomEntered { room }`. Der vorgemerkte Weg endet, niemand spricht mehr. Raumteile und Bewegung meldet er nicht: Die Darstellung baut bei jedem `roomEntered` den Raum nach dem aktuellen Zustand neu auf, auch im selben Raum. Danach läuft `onEnter` des Zielraums an seiner Stelle, vor dem Rest der Liste. Der Rest läuft danach im Zielraum weiter. Fehlt der Raum ganz oder fehlt der Spawn, meldet er `content.ref-missing` und ändert nichts. Ist der Raum ungültig (Ladefehler in seinem Ordner), betritt er ihn trotzdem: Die Figur behält ihre Position, `onEnter` entfällt, die Darstellung zeigt den Fehlerraum (NF-V-04).

Aktionen an Interaktionszielen startet der Befehl `interact(target, verb)` (FA-E-06). `target` ist `hotspot-<name>`, die Figur-ID einer platzierten Figur oder die Gegenstands-ID eines platzierten Gegenstands, wie im [Lösungsweg](ablauf.md#lösungsweg). Ziele mit nicht erfüllter `visibleIf` und aufgenommene Gegenstände gibt es nicht (`command.target-unknown`), ein Verb ohne Eintrag am Ziel meldet `command.verb-unknown`.

- Die Spielfigur läuft zuerst zum `walkTo`-Punkt des Ziels. Bei Ankunft dreht sie sich nach `facing` (nur Hotspots), danach startet die Effektliste des Verbs wie bei `runtime.runEffects`. Steht sie schon dort, startet die Liste sofort.
- Der Anlaufweg zählt nicht zu `runtime.busy`. Jeder angenommene Befehl außer `skip` und `choose`, auch ein neues `walkTo`, jeder Raumwechsel (`roomEntered`) und das Spielende (`gameEnded`) verwerfen die vorgemerkte Aktion. Denselben Mechanismus „hinlaufen, dann handeln“ (`core/interaction/approach.ts`) nutzt der Befehl `exit(target)` (FA-E-16, Linksklick auf einen Ausgang-Hotspot): Bei Ankunft startet er `changeRoom` mit `exit.room` und `exit.spawn`. Ist `exit.if` dann nicht erfüllt, laufen stattdessen die Effekte aus `exit.else`. Ein Ziel ohne Ausgang meldet `command.exit-missing`.
- Solange `runtime.busy` gilt, lehnt der Kern jeden Befehl mit `command.busy` ab. Ausnahmen stehen in `ALLOWED_WHILE_BUSY` (`core/runtime/commands.ts`): `skip` (FA-E-18) und `choose` (FA-E-19). Während eines Sprechtexts schicken Links- und Rechtsklick `skip`. Solange sonst ein Skript läuft, öffnet der Rechtsklick kein Menü (FA-E-19). Die Darstellung zeigt `command.busy` nicht als Fehler an.

Gegenstände aus dem Inventar wenden die Befehle `useItem(item, target)` (FA-E-14) und `combine(a, b)` (FA-E-15) an, `inspect(item)` sieht einen an. Busy, Spielende und Abbruch des Anlaufwegs gelten wie bei `interact`.

- `useItem` läuft wie `interact` zum Ziel. Danach startet der Eintrag für `item` am Einsatzort: `useItem` am Hotspot, `give` an der Figur. Ohne Eintrag sagt die Spielfigur `defaults.useItem`, an einer Figur sagt die Figur selbst `defaults.give`. Platzierte Gegenstände haben keine Einsatzorte und bekommen immer `defaults.useItem`. Auch ein Ausgang-Hotspot ist ein Einsatzort: `useItem` dort wechselt den Raum nicht, außer der Eintrag enthält `changeRoom` (Schlüssel an der Tür).
- `combine` braucht keinen Anlaufweg. Die Effekte der Kombination starten sofort, in beiden Reihenfolgen dieselben. Ohne Eintrag sagt die Spielfigur `defaults.combine`, das Inventar bleibt unverändert. `a` und `b` müssen verschieden sein, sonst `command.invalid`.
- `inspect` sagt `description` aus `item.json`, ohne `item.json` `defaults.look`.
- Liegt ein Gegenstand nicht im Inventar, ändert sich nichts: `item.not-in-inventory`, gibt es ihn gar nicht, `item.unknown`. Ein unbekanntes Ziel meldet `command.target-unknown`. Ein Gegenstand ohne `item.json`, der trotzdem im Inventar liegt, bekommt die Standardtexte.
- Ob ein Gegenstand verbraucht wird, legt allein die Effektliste fest (`removeItem`).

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

### Dialog zur Laufzeit

`startDialog` (FA-E-19, `core/dialog/`) öffnet den Dialog am Knoten `start` und hält die Effektliste an, bis er endet. Der Kern meldet `dialogOpened { dialog, node }`.

- Ein Knoten spielt zuerst seine Zeilen als Sprechtext wie `say`: Textblase, Sprechdauer, `skip` überspringt eine Zeile. `speaker: "player"` ist die Spielfigur. Danach laufen die `effects` des Knotens.
- Danach wertet der Kern die `if` der Optionen am aktuellen Zustand aus, also nach den Effekten des Knotens. Die erfüllten meldet er als `dialogOptions { dialog, node, options: [{ id, text }] }`. Hat der Knoten keine Optionen oder ist keine erfüllt, endet der Dialog.
- `choose(option)` wählt eine angebotene Option. Der Kern zieht das Angebot zurück (`dialogOptions` mit leerer Liste), führt die `effects` der Option aus und folgt dann `next` oder endet bei `end`. Den Text der Option spricht niemand aus.
- Am Ende meldet der Kern `dialogClosed { dialog }`, die Effektliste läuft weiter.
- Während des Dialogs nimmt der Kern nur `choose` und `skip` an, alles andere lehnt er mit `command.busy` ab. `choose` ohne Dialog liefert `command.no-dialog`, eine nicht angebotene Option `command.option-unknown`.
- `endGame` schließt den Dialog sofort. Ein Raumwechsel (`changeRoom`, FA-E-16) schließt ihn ebenfalls sofort, `next` und ein Angebot entfallen. Die übrigen Effekte der Option und `onEnter` des Zielraums laufen danach zu Ende, `onEnter` darf selbst einen Dialog starten. `startDialog` in einem offenen Dialog meldet `effect.dialog-open` und entfällt.
- Endet ein Dialog gleich beim Start (kein Sprecher im Raum, keine Option), hält er die Liste nicht an. Er zählt für `effect.loop` wie ein sofortiger Effekt. Mehr als 50 Dialogstarts ineinander ohne Pause (Raumwechsel im Dialog, `onEnter` startet wieder einen) meldet ebenfalls `effect.loop`.
- Der offene Dialog steht flüchtig in `state.dialog` (`{ dialog, node, options }`), nicht im Spielstand. Solange er offen ist, gilt kein Ruhezustand ([Zustand](ablauf.md#zustand)).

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

