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
| `{ "atLeast": { "count": <n>, "of": [<bedingung>, …] } }` | mindestens `n` der Einträge erfüllt (FA-E-47) |

`count` ist eine ganze Zahl ab 1 und höchstens so groß wie die Liste, sonst `content.schema`. Jeder Eintrag zählt für sich, auch ein doppelter. „Drei von vier Rätseln gelöst“ ist damit eine Liste von vier Flags, einen Zähler braucht es nicht. Zählt dagegen jede Handlung in ihrer Reihenfolge, ist das ein [Handlungszähler](handlungszaehler.md).

`visibleIf` an Platzierungen ist eine Bedingung.

### Effekte

Ein Effekt ist ein Objekt mit `type`. Effektlisten laufen der Reihe nach. Wartende Effekte halten die Liste an, bis sie fertig sind.

| `type` | Felder | Wirkung | Wartet |
|---|---|---|---|
| `say` | `text`, `speaker?` (Figur-ID, Standard: Spielfigur) | Sprechtext über der Figur | ja, Sprechdauer |
| `setFlag` | `flag` | Flag setzen | nein |
| `clearFlag` | `flag` | Flag löschen | nein |
| `addItem` | `item` | Anzahl im Inventar um 1 erhöhen, bei Questgegenständen und Splittern höchstens bis `maxCount`. Ist die Höchstmenge erreicht, bleibt der Bestand und der Kern meldet das Ereignis `error` mit `inventory.quest-limit` (FA-G-07) | nein |
| `removeItem` | `item` | Anzahl im Inventar um 1 senken | nein |
| `pickUp` | `item` | `addItem` und Flag `item.<raum-id>.<gegenstand-id>.taken` für den aktuellen Raum, die Platzierung verschwindet. Bei erreichter Höchstmenge passiert nichts davon. Fehler: `item.not-in-room` (im aktuellen Raum nicht platziert oder `visibleIf` nicht erfüllt), `item.already-taken` | nein |
| `walkTo` | `x`, `y` oder `hotspot` (Schlüssel wie in `room.json`, z. B. `hotspot-kiste`), `character?` | Figur läuft hin | ja |
| `face` | `facing`, `character?` | Blickrichtung setzen | nein |
| `playAnimation` | `animation`, `character?` | Animation einmal abspielen | ja, eine `duration` |
| `changeRoom` | `room`, `spawn` | Raumwechsel, Spielfigur steht am Spawn | nein, ohne Übergangsanimation sofort fertig |
| `startDialog` | `dialog` | Dialog starten | ja, bis Dialogende |
| `startCutscene` | `cutscene` | Zwischensequenz starten | ja, bis Sequenzende |
| `if` | `cond`, `then`, `else?` | Verzweigung | wie der gewählte Zweig |
| `wait` | `ms` | Pause | ja |
| `advance` | `counter` (Zähler-ID) | [Handlungszähler](handlungszaehler.md) eine Station weiter (FA-E-69) | ja, bis die Figur an ihrer Station steht |
| `resetCounter` | `counter` (Zähler-ID) | Handlungszähler zurück an den Anfang (FA-E-69) | nein |
| `putOn` | `scale` (Waagen-ID), `item` | Gegenstand aus dem Inventar auf die [Waage](waage.md) (FA-E-67) | nein |
| `takeOff` | `scale`, `item` | Gegenstand von der Waage zurück ins Inventar (FA-E-67) | nein |
| `clearScale` | `scale` | alles von der Waage zurück ins Inventar, ohne ihre Effekte auszulösen (FA-E-67) | nein |
| `openBook` | `book` | lesbares Buch aufschlagen, [Buch](buch.md) (FA-E-78) | ja, bis es zu ist |
| `startClock` | `clock` | [Sanduhr](sanduhr.md) mit voller Zeit beginnen. Läuft sie schon, geschieht nichts (FA-E-65) | nein |
| `stopClock` | `clock` | Sanduhr endgültig anhalten, der Rest bleibt sichtbar (FA-E-65) | nein |
| `openBoard` | `board` | [Brett](brett.md) `content/boards/<id>.json` öffnen: Stücke legen, dann bestätigen. Ein gelöstes öffnet nicht mehr, die Liste läuft gleich weiter (FA-E-68). Auch die [Karte zum Wegplanen](brett.md#karte-zum-wegplanen) (FA-E-74) | ja, bis es zu ist und seine Folgen fertig sind |
| `resetBoard` | `board` | alles auf dem Brett zurück an den Anfang, auch Fehler und „gelöst“. Ein offenes schließt zuerst (FA-E-68) | nein |
| `startTask` | `round`, `task` | Aufgabe der [Schrittrunde](schrittrunde.md) `content/rounds/<id>.json` öffnen. Eine offene bleibt, wie sie ist, beim Rundgang auch eine erledigte. Bewegt niemanden (FA-E-71, FA-E-72) | nein |
| `stepRound` | `round` | Schrittrunde einen Schritt weiter: Jede ihrer Figuren arbeitet oder geht zum nächsten Punkt, danach laufen die Folgen (FA-E-71, FA-E-72) | bis alle Figuren da sind |
| `resetRound` | `round` | Schrittrunde zurück an den Anfang, alle Figuren stehen sofort am Ausgangsplatz (FA-E-71, FA-E-72) | nein |
| `startEpilog` | `epilog` | [Epilog](epilog.md) `content/epilogs/<id>.json`: Schattenbilder mit Text, danach seine Effekte `after` (FA-E-79) | ja, bis zum letzten Bild oder übersprungen |
| `startTiming` | `timing` | [Zeitspiel](zeitspiel.md) `content/timings/<id>.json` öffnen: im Takt klicken, rechtzeitig rufen oder [brauen](brauen.md). Ein geschafftes öffnet nicht mehr, die Liste läuft gleich weiter. Sie läuft auch weiter, wenn es [ungelöst schließt](zeitspiel.md#ablauf) (FA-E-63, FA-E-64, FA-E-66) | ja, bis es zu ist und seine Folgen fertig sind |
| `endGame` | – | Spielende: Endbildschirm mit dem Titel aus `game.json`, danach keine Eingaben und keine Effekte mehr (FA-E-22) | – |

Ohne `character` wirkt ein Effekt auf die Spielfigur.

| Prüfung | Fehlercode |
|---|---|
| Jede referenzierte Raum-, Figur-, Gegenstands-, Dialog-, Sequenz- und Animations-ID existiert | `content.ref-missing` |
| Jedes gelesene Flag wird irgendwo gesetzt (Ausnahme: `item.<raum-id>.<gegenstand-id>.taken`) | `content.flag-never-set` |
| Kein Effekt setzt oder löscht ein Flag, das mit `counter.`, `scale.`, `clock.`, `board.`, `round.` oder `timing.` beginnt ([Handlungszähler](handlungszaehler.md), [Waage](waage.md), [Sanduhr](sanduhr.md), [Brett](brett.md), [Schrittrunde](schrittrunde.md), [Zeitspiel](zeitspiel.md)) | `content.flag-reserved` |

### Ablauf zur Laufzeit

Der Effekt-Läufer in `src/engine/core/effects/` führt Effektlisten aus (FA-E-17):

- `runtime.runEffects(effects)` hängt die Liste an die Warteschlange und führt sofort aus, was nicht wartet. Läuft schon eine Liste, kommt die neue danach dran. `runtime.busy` ist wahr, solange ein Effekt wartet oder Effekte anstehen. Ein wartender Effekt hält die Schlange an. `tick(dtMs)` gibt ihm Spielzeit. Ist er fertig, bekommt der nächste Effekt die übrige Zeit im selben Tick.
- `if` prüft seine Bedingung erst, wenn es an der Reihe ist, und setzt den gewählten Zweig an seine Stelle. Fehlt `else` und ist die Bedingung nicht erfüllt, läuft die Liste weiter.
- Flags und Inventar ändern sich nur über `core/state/world.ts`, auch `runtime.setFlag` und der DEV-Testzugang. Jeder Erhalt läuft über `world.addItem`, dort gilt die Höchstmenge aus dem aktuellen Inhalt (FA-G-07). Bei echtem Wechsel meldet der Kern `flagChanged { flag, on }` oder `inventoryChanged { item, count }` und danach `partVisibilityChanged` für jedes Raumteil, dessen `visibleIf` umschlägt (FA-E-23).
- Je Typ trägt `HANDLERS` in `core/effects/handlers.ts` einen Handler ein. Bisher gibt es `if`, `setFlag`, `clearFlag`, `addItem`, `removeItem`, `pickUp` (in `core/effects/items/pickUp.ts`, FA-G-09), `wait`, `say`, `endGame`, `changeRoom` (in `core/effects/room/changeRoom.ts`, FA-E-16), `startDialog` (in `core/dialog/`, FA-E-19, siehe [Dialog zur Laufzeit](#dialog-zur-laufzeit)), `walkTo`, `face`, `playAnimation` (in `core/effects/figures/`), `startCutscene` (in `core/effects/cutscene/`, FA-E-20), `advance` und `resetCounter` (in `core/effects/counter/`, FA-E-69), `putOn`, `takeOff` und `clearScale` (in `core/effects/scale/`, FA-E-67), `openBook` (in `core/books/`, FA-E-78), `startClock` und `stopClock` (in `core/effects/clock/`, FA-E-65), `openBoard` und `resetBoard` (in `core/board/`, FA-E-68), `startTask`, `stepRound` und `resetRound` (in `core/effects/round/`, FA-E-71, FA-E-72), `startTiming` (in `core/timing/`, FA-E-63, FA-E-64). Für die übrigen Typen meldet der Läufer `effect.unsupported` und macht mit dem nächsten Effekt weiter.
- `walkTo`, `face` und `playAnimation` (FA-E-20) wirken ohne `character` auf die Spielfigur. Eine andere Figur muss sichtbar im aktuellen Raum platziert sein, sonst `effect.character-missing`. `walkTo` läuft über die Wegsuche (ein Ziel außerhalb der Fläche wird verschoben) und hält die Liste bis zur Ankunft an, die Figur zeigt `walk`. Bewegt wird in `tick` wie die Spielfigur, mit `speed` der Figur mal Tiefenskalierung. Ohne Weg kommt der Code der Wegsuche (`path.*`), bei unbekanntem Hotspot `effect.hotspot-unknown`. Wer auf einem [Ruheplatz](raum.md) sitzt, bleibt sitzen (`effect.character-resting`, FA-E-51): erst das Flag, das ihn aufstehen lässt, dann `walkTo`. Der Weg beginnt am neuen Platz. `face` setzt die Blickrichtung sofort. `playAnimation` hält die Liste für `duration` der Animation an, so lange ist ihr Name der Figurenzustand, die Darstellung spielt sie. Unbekannter Name: `effect.animation-unknown`, der Validator meldet ihn vorab als `content.animation-missing` (NF-V-01). Jede Änderung an Position oder Blickrichtung meldet `actorMoved`. Die Pose einer Nebenfigur ist flüchtig ([Zustand](ablauf.md#zustand)).
- `say` (FA-E-18, `core/speech/`) hält die Liste für die Sprechdauer aus `game.json` an. Die Figur zeigt so lange `talk`. Der Kern meldet `say { actor, character, text, durationMs, textColor }` beim Start und `sayEnded { actor }` am Ende. Die Darstellung zeigt dazwischen die Textblase über dem Kopf der Figur. Blase, `talk` und Liste enden im selben `tick`. Ohne `speaker` spricht die Spielfigur. Eine andere Figur muss im aktuellen Raum sichtbar platziert sein, sonst meldet der Kern `effect.speaker-missing` und die Liste läuft weiter.
- Der Befehl `skip` beendet den laufenden Sprechtext sofort, die Liste läuft weiter. In einem [Epilog](epilog.md) überspringt er den Rest der Bilder, mit `line: true` zeigt er das nächste. Läuft keins von beidem und keine Zwischensequenz, passiert nichts. In einer Zwischensequenz spult `skip` die ganze Sequenz vor ([Zwischensequenz](#zwischensequenz)), mit dem freiwilligen Feld `line: true` endet auch dort nur der laufende Sprechtext. `wait`, `walkTo` und `playAnimation` lassen sich außerhalb einer Sequenz nicht überspringen. Ein Linksklick während eines Sprechtexts oder einer Sequenz schickt `skip` statt `walkTo`.
- `endGame` (FA-E-22) hält die Spielfigur an, beendet `talk` aller Figuren und meldet einmal `gameEnded`. Danach verwirft der Läufer den Rest der Liste, vorgemerkte und neue Effekte. `dispatch` lehnt jeden Befehl mit `game.ended` ab, auch `skip`, `tick` ändert nichts mehr, auch nach `replaceContent`. Die Darstellung zeigt den Endbildschirm (`data-end-screen`) und schickt keine Befehle mehr.
- Die Warteschlange ist flüchtig und steht nicht im Spielstand. Startet der Läufer mehr als 10 000 Effekte, ohne dass Spielzeit vergeht, bricht er mit `effect.loop` ab und verwirft die Warteschlange. Das fängt Schleifen ab, z. B. zwei Räume, die sich per `onEnter` gegenseitig zurückschicken. Nur ein wartender Effekt, der Zeit verbraucht, setzt die Zählung zurück (FA-E-16). Ein Effekt, der sofort fertig ist (z. B. `walkTo` auf die eigene Position), zählt nicht als Pause, das Vorspulen einer Zwischensequenz ebenso wenig (FA-E-20). Der Zähler gilt in jedem Läufer, auch im inneren einer Sequenz.
- `changeRoom` (FA-E-16, `core/effects/room/changeRoom.ts`) setzt den Raum, stellt die Spielfigur an den Spawn und meldet `roomEntered { room }`. Der vorgemerkte Weg endet, niemand spricht mehr. Raumteile und Bewegung meldet er nicht: Die Darstellung baut bei jedem `roomEntered` den Raum nach dem aktuellen Zustand neu auf, auch im selben Raum. Danach läuft `onEnter` des Zielraums an seiner Stelle, vor dem Rest der Liste. Der Rest läuft danach im Zielraum weiter. Fehlt der Raum ganz oder fehlt der Spawn, meldet er `content.ref-missing` und ändert nichts. Ist der Raum ungültig (Ladefehler in seinem Ordner), betritt er ihn trotzdem: Die Figur behält ihre Position, `onEnter` entfällt, die Darstellung zeigt den Fehlerraum (NF-V-04).

Aktionen an Interaktionszielen startet der Befehl `interact(target, verb)` (FA-E-06). `target` ist `hotspot-<name>`, die Figur-ID einer platzierten Figur oder die Gegenstands-ID eines platzierten Gegenstands, wie im [Lösungsweg](ablauf.md#lösungsweg). Ziele mit nicht erfüllter `visibleIf` und aufgenommene Gegenstände gibt es nicht (`command.target-unknown`), ein Verb ohne Eintrag am Ziel meldet `command.verb-unknown`.

- Die Spielfigur läuft zuerst zum `walkTo`-Punkt des Ziels. Bei Ankunft dreht sie sich nach `facing` (nur Hotspots), danach startet die Effektliste des Verbs wie bei `runtime.runEffects`. Steht sie schon dort, startet die Liste sofort. Ausnahme ist `look` an einem Ziel mit `lookFromAfar`: Die Liste startet sofort, ohne Hinlaufen ([Aus der Ferne ansehen](raum.md#roomjson), FA-E-89).
- Der Anlaufweg zählt nicht zu `runtime.busy`. Jeder angenommene Befehl außer `skip`, `choose`, `craft` (FA-G-01), `save` und `load` (FA-E-21, NF-V-03), auch ein neues `walkTo`, jeder Raumwechsel (`roomEntered`) und das Spielende (`gameEnded`) verwerfen die vorgemerkte Aktion. Denselben Mechanismus „hinlaufen, dann handeln“ (`core/interaction/approach.ts`) nutzt der Befehl `exit(target)` (FA-E-16, Linksklick auf einen Ausgang-Hotspot): Bei Ankunft startet er `changeRoom` mit `exit.room` und `exit.spawn`. Ist `exit.if` dann nicht erfüllt, laufen stattdessen die Effekte aus `exit.else`. Ein Ziel ohne Ausgang meldet `command.exit-missing`.
- Solange `runtime.busy` gilt, lehnt der Kern jeden Befehl mit `command.busy` ab. Ausnahmen stehen in `ALLOWED_WHILE_BUSY` (`core/runtime/commands.ts`): `skip` (FA-E-18), `choose` (FA-E-19), `turnPage` und `closeBook` (FA-E-78), `place`, `turnPiece`, `confirmBoard` und `closeBoard` (FA-E-68). `save` und `load` prüfen den Ruhezustand selbst und melden `save.busy` bzw. `load.busy` ([Zustand](ablauf.md#zustand)). Während eines Sprechtexts schicken Links- und Rechtsklick `skip`. Solange sonst ein Skript läuft, öffnet der Rechtsklick kein Menü (FA-E-19). Die Darstellung zeigt `command.busy` nicht als Fehler an.

Gegenstände aus dem Inventar wenden die Befehle `useItem(item, target)` (FA-E-14) und `combine(a, b)` (FA-E-15) an, `inspect(item)` sieht einen an, `read(item)` schlägt sein [Buch](buch.md) auf (FA-E-78). `craft(recipe)` stellt einen her ([Rezept](gegenstand.md#rezept)). Busy, Spielende und Abbruch des Anlaufwegs gelten wie bei `interact`, nur `craft` bricht ihn nicht ab.

- `useItem` läuft wie `interact` zum Ziel. Danach startet der Eintrag für `item` am Einsatzort: `useItem` am Hotspot, `give` an der Figur. Ohne Eintrag sagt die Spielfigur `defaults.useItem`, an einer Figur sagt die Figur selbst `defaults.give`. Platzierte Gegenstände haben keine Einsatzorte und bekommen immer `defaults.useItem`. Auch ein Ausgang-Hotspot ist ein Einsatzort: `useItem` dort wechselt den Raum nicht, außer der Eintrag enthält `changeRoom` (Schlüssel an der Tür).
- `combine` braucht keinen Anlaufweg. Die Effekte der Kombination starten sofort, in beiden Reihenfolgen dieselben. Ohne Eintrag sagt die Spielfigur `defaults.combine`, das Inventar bleibt unverändert. Einen Splitter bietet die Oberfläche hier nicht an ([Splitter](gegenstand.md#splitter)). `a` und `b` müssen verschieden sein, sonst `command.invalid`.
- `inspect` sagt `description` aus `item.json`, ohne `item.json` `defaults.look`.
- Liegt ein Gegenstand nicht im Inventar, ändert sich nichts: `item.not-in-inventory`, gibt es ihn gar nicht, `item.unknown`. Ein unbekanntes Ziel meldet `command.target-unknown`. Ein Gegenstand ohne `item.json`, der trotzdem im Inventar liegt, bekommt die Standardtexte. Ob ein Gegenstand verbraucht wird, legt allein die Effektliste fest (`removeItem`).

## Dialog

`content/dialogs/<id>.json`

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `start` | Knoten-ID | ja | Startknoten |
| `nodes` | Objekt `Knoten-ID → Knoten` | ja | – |
| Knoten `lines[]` | `{ speaker, text }` | ja | `speaker`: Figur-ID oder `player` |
| Knoten `effects` | Effektliste | nein | läuft nach den Zeilen |
| Knoten `options[]` | `{ id, text, if?, lockedIf?, effects?, next \| end }` | nein | Ohne Optionen endet der Dialog nach dem Knoten. Optionen mit nicht erfüllter Bedingung `if` erscheinen nicht. |
| Option `lockedIf` | Bedingung | nein | Erfüllt: Die Option ist zu sehen, aber nicht wählbar (FA-E-46) |

`if` und `lockedIf` sind unabhängig: `if` entscheidet, ob es die Antwort gibt, `lockedIf`, ob man sie gerade wählen kann. Ist `if` nicht erfüllt, fehlt die Antwort auch dann, wenn `lockedIf` gilt. Beide wertet der Kern aus, wenn er die Auswahl anbietet. Einen Grund für die Sperre zeigt das Spiel nicht. `choose` auf eine gesperrte Option meldet `command.option-locked`. Bleibt keine wählbare Option übrig, endet der Dialog, eine Auswahl nur aus gesperrten Antworten gibt es nie. Ob das Gespräch trotz Sperren in jedem Spielstand endet, prüft der Validator (siehe unten).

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
| In jedem möglichen Spielstand kommt das Gespräch zu einem Ende, auch mit `if` und `lockedIf` | `dialog.end-conditional` |
| Options-IDs sind je Knoten eindeutig | `dialog.option-duplicate` |

**Ausweg in jedem Spielstand:** Am sichersten führt von jedem Knoten ein Weg aus Antworten ohne `if` und `lockedIf` zum Ende. Fehlt er, spielt der Validator das Gespräch mit jeder Kombination der Flags und Gegenstände durch, die seine Bedingungen lesen. Effekte des Gesprächs und seiner Zwischensequenzen zählen mit, auch `tooMuch` einer [Waage](waage.md), aber nicht ihr `balanced`, das erst nach dem Gespräch läuft. Auflegen (`putOn`) wirkt dabei nur, wenn der Spieler das Ding in diesem Spielstand hat. Zwei Antworten mit genau gegenteiliger Bedingung sind also erlaubt, ebenso ein Knoten, an dem nichts mehr wählbar ist (der Dialog endet dort). Nur im Knotengraphen muss es immer ein Ende geben, sonst meldet er `dialog.no-end`. Gemeldet werden Knoten mit einer bedingten Antwort, mit einem Spielstand als Beispiel.

Grenzen: Welche Kombinationen im Spiel wirklich vorkommen, weiß der Validator nicht. Aufheben (`pickUp`) gilt als gelungen. `stepRound` einer [Schrittrunde](schrittrunde.md) ändert hier nichts. Liest ein Gespräch mehr als zehn Flags und Gegenstände (jedes `putOn` an einer Waage, deren Flags es liest, zählt mit seinem Gegenstand und dessen Flag dazu), verlangt er den Weg ohne Bedingungen, außer keine Antwort führt in einen Kreis.

### Dialog zur Laufzeit

`startDialog` (FA-E-19, `core/dialog/`) öffnet den Dialog am Knoten `start` und hält die Effektliste an, bis er endet. Der Kern meldet `dialogOpened { dialog, node }`.

- Ein Knoten spielt zuerst seine Zeilen als Sprechtext wie `say`: Textblase, Sprechdauer, `skip` überspringt eine Zeile. `speaker: "player"` ist die Spielfigur. Danach laufen die `effects` des Knotens.
- Danach wertet der Kern die `if` der Optionen am aktuellen Zustand aus, also nach den Effekten des Knotens. Die erfüllten meldet er als `dialogOptions { dialog, node, options: [{ id, text }] }`. Hat der Knoten keine Optionen oder ist keine erfüllt, endet der Dialog.
- `choose(option)` wählt eine angebotene Option. Der Kern zieht das Angebot zurück (`dialogOptions` mit leerer Liste), führt die `effects` der Option aus und folgt dann `next` oder endet bei `end`. Den Text der Option spricht niemand aus.
- Am Ende meldet der Kern `dialogClosed { dialog }`, die Effektliste läuft weiter. Entstand im Gespräch Gleichstand an einer [Waage](waage.md), läuft davor ihr `balanced` (FA-E-67).
- Während des Dialogs nimmt der Kern nur `choose` und `skip` an, `save` und `load` lehnt er mit `save.busy` bzw. `load.busy` ab, alles andere mit `command.busy`. `choose` ohne Dialog liefert `command.no-dialog`, eine nicht angebotene Option `command.option-unknown`.
- `endGame` schließt den Dialog sofort. Ein Raumwechsel (`changeRoom`, FA-E-16) schließt ihn ebenfalls sofort, `next` und ein Angebot entfallen. Die übrigen Effekte der Option und `onEnter` des Zielraums laufen danach zu Ende, `onEnter` darf selbst einen Dialog starten. `startDialog` in einem offenen Dialog meldet `effect.dialog-open` und entfällt.
- Endet ein Dialog gleich beim Start (kein Sprecher im Raum, keine Option), hält er die Liste nicht an. Er zählt für `effect.loop` wie ein sofortiger Effekt. Mehr als 50 Dialogstarts ineinander ohne Pause (Raumwechsel im Dialog, `onEnter` startet wieder einen) meldet ebenfalls `effect.loop`.
- Im Entwicklungs-Build startet `?dialog=<id>&node=<knoten>` einen Dialog an einem Knoten, ohne `node` am Startknoten (FA-DEV-13, `runtime.startDialogAt`). Der Knoten läuft wie nach `next`: Zeilen, Effekte, Auswahl. Läuft schon ein Skript (z. B. `onEnter`), öffnet er sich danach. Unbekannter Dialog oder Knoten: `content.ref-missing` im DEV-Overlay, kein Dialog startet. Nach dem Spielende: `game.ended`. Die Auswahl nennt Dialog und Knoten in `data-dialog` und `data-node`. Der Effekt `startDialog` bleibt unverändert.
- Der offene Dialog steht flüchtig in `state.dialog` (`{ dialog, node, options }`), nicht im Spielstand. Solange er offen ist, gilt kein Ruhezustand ([Zustand](ablauf.md#zustand)).

## Zwischensequenz

`content/cutscenes/<id>.json` mit `schemaVersion`, `id` und `steps` (Effektliste). Während der Sequenz nimmt das Spiel keine Eingaben außer `skip` an. `skip` führt alle verbleibenden Zustandsänderungen sofort aus: Figuren stehen am Ziel, Flags und Inventar sind gesetzt, Texte entfallen. Mit `line: true` endet nur der laufende Sprechtext.

Zur Laufzeit (FA-E-20, `core/effects/cutscene/`):

- `startCutscene` spielt `steps` in einem eigenen Läufer ab und hält die aufrufende Liste bis zum Ende an. Der Kern meldet `cutsceneStarted { cutscene }` und am Ende `cutsceneEnded { cutscene, skipped }`. Solange sie läuft, ist `runtime.busy` wahr, Befehle außer `skip` lehnt der Kern mit `command.busy` ab (`save` und `load` mit `save.busy` bzw. `load.busy`). `state.cutscenes` nennt die laufenden Sequenzen, flüchtig.
- `skip` mit `line: true` beendet nur den laufenden Sprechtext, auch in einem Gespräch oder einer Sequenz darin. Die Sequenz geht mit dem nächsten Schritt weiter. In einem [Epilog](epilog.md) zeigt er das nächste Bild. Ohne Sprechtext und Epilog passiert nichts.
- `skip` ohne `line` spult vor: Der wartende und jeder folgende Effekt stellen sofort ihr Endergebnis her (`Blocker.finish`, danach unbegrenzte Zeit), sofortige Effekte laufen normal. `walkTo` setzt die Figur ans Ziel mit der Blickrichtung des letzten Teilstücks, `say` und `wait` enden, `if` prüft seine Bedingung wie im Ablauf, `changeRoom` wechselt den Raum und lässt `onEnter` an seiner Stelle laufen. Bei einer Sequenz ohne Dialog ist der Zustand danach derselbe wie nach vollständigem Ablauf. `endGame` in der Sequenz beendet das Spiel auch beim Vorspulen.
- Eine Sequenz darf eine andere starten, sie läuft an ihrer Stelle, `skip` spult beide vor. Startet sie sich selbst, direkt oder über andere, meldet der Kern `effect.cutscene-recursive` und läuft ohne sie weiter. Eine unbekannte Sequenz meldet `effect.cutscene-unknown`.
- Ein Dialog in der Sequenz hält das Vorspulen an: Seine Zeilen und Effekte enden sofort, an der Auswahl bleibt es stehen. Nach `choose` läuft der Rest in normaler Geschwindigkeit, ein weiteres `skip` spult wieder vor. Der Zustand danach entspricht dem vollständigen Ablauf mit derselben Auswahl. Eine Sequenz aus einer Dialogoption läuft im Dialog, `skip` spult sie vor.
- Ab Schritt n (FA-DEV-14, im Entwicklungs-Build `?cutscene=<id>&step=<n>`, `runtime.startCutsceneAt`): Der innere Läufer bekommt die Schritte 0 bis n−1 und spult sie auf demselben Weg wie `skip` sofort vor, danach Schritt n bis zum Ende in normaler Geschwindigkeit. Der Zustand ab dort ist derselbe wie nach `skip` der Schritte 0 bis n−1. `cutsceneStarted` kommt vor den vorgespulten Schritten, `cutsceneEnded` meldet `skipped` nur nach einem echten `skip`. Ein Dialog unter den Schritten 0 bis n−1 hält das Vorspulen an seiner Auswahl an, nach `choose` läuft alles danach normal. Läuft schon ein Skript (z. B. `onEnter` des Startraums), startet die Sequenz danach. Unbekannte Sequenz: `content.ref-missing`, `step` keine ganze Zahl von 0 bis Schrittzahl−1: `cutscene.step-invalid`, nach dem Spielende `game.ended`. Ohne `step` beginnt sie bei Schritt 0.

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
