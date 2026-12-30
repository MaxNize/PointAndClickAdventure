# Asset-Vertrag: Fehlercodes

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**.

| Code | Bedeutung |
|---|---|
| `content.schema` | Datei verletzt das Zod-Schema (Detail nennt Feld und Erwartung) |
| `content.id-mismatch` | `id` weicht vom Ordner- oder Dateinamen ab |
| `content.unknown-file` | Datei passt nicht ins Verzeichnisschema |
| `content.ref-missing` | Verweis auf eine nicht vorhandene ID, auch wenn kein Raum alle Klickziele (`at`) eines Bretts hat (FA-E-68), oder eine Figur einer Schrittrunde keinen Eintrag in deren Raum (FA-E-71), zur Laufzeit z. B. `changeRoom` auf einen Raum ohne Dateien oder einen fehlenden Spawn (FA-E-16), im Entwicklungs-Build `?cutscene=<id>` mit unbekannter Sequenz (FA-DEV-14) oder `?dialog=<id>&node=<knoten>` mit unbekanntem Dialog oder Knoten (FA-DEV-13), sichtbar im DEV-Overlay |
| `content.animation-missing` | `playAnimation` nennt eine Animation, die `animations.json` der Figur (ohne `character`: der Spielfigur) nicht hat. Dieselbe Prüfung zur Laufzeit meldet `effect.animation-unknown` (NF-V-01) |
| `content.flag-never-set` | Flag wird gelesen, aber nirgends gesetzt |
| `content.flag-reserved` | `setFlag` oder `clearFlag` auf ein Flag, das mit `counter.`, `scale.`, `clock.`, `board.`, `round.` oder `timing.` beginnt. Diese Flags führt nur die Engine (FA-E-69, FA-E-67, FA-E-65, FA-E-68, FA-E-71, FA-E-63). Ausnahme: `start.flags` in `schicht.json` |
| `content.dir-missing` | Gate-Lauf: `demo/` fehlt oder ist leer, dann prüft `make ci` keine Inhalte (NF-V-01). `content/` darf fehlen, der Schritt meldet es als übersprungen |
| `content.game-missing` | `content/game.json` fehlt |
| `content.json-invalid` | Datei ist kein gültiges JSON |
| `svg.parse` | Datei ist kein gültiges SVG |
| `svg.viewbox` | viewBox fehlt oder falsch |
| `svg.forbidden-element` | verbotenes Element |
| `svg.forbidden-attribute` | Event-Attribut |
| `svg.external-ref` | Verweis auf externe Ressource |
| `svg.duplicate-id` | ID doppelt in der Datei |
| `svg.id-format` | ID verletzt das ID-Format |
| `svg.filter-in-character` | `<filter>` in einer Figur |
| `svg.hotspot-unmapped` | Hotspot im SVG ohne Eintrag in `room.json` |
| `room.svg-missing` | `room.svg` fehlt neben `room.json` |
| `room.layer-missing` | `layer-background` fehlt |
| `room.unknown-layer` | unbekannte oberste Gruppe |
| `room.hotspot-outside-group` | Hotspot außerhalb der Gruppe `hotspots` |
| `room.hotspot-missing-in-svg` | Hotspot in `room.json` ohne Element im SVG |
| `room.layer-unmapped` | Mittelebene ohne Basislinie oder Basislinie ohne Ebene |
| `room.item-placed-twice` | Gegenstand im selben Raum mehrfach platziert |
| `room.character-shadowed` | Platz einer Figur hinter einem Eintrag derselben Figur ohne `visibleIf`, er gilt nie (FA-E-49) |
| `room.point-outside-walkable` | Punkt außerhalb der begehbaren Fläche |
| `room.walkable-invalid` | Polygon ungültig |
| `room.part-duplicate` | Teilname doppelt im Raum oder verletzt das ID-Format |
| `room.part-in-hotspots` | Teil in der Gruppe `hotspots` |
| `room.part-unmapped` | Teil im SVG ohne Eintrag in `parts` oder `animations` |
| `room.part-unknown` | Teilname in `room.json` ohne `data-part` im SVG |
| `room.animation-origin-missing` | Raumanimation mit Drehung oder Skalierung ohne `origin` |
| `character.svg-missing` | `character.svg` fehlt neben `character.json` |
| `character.view-missing` | Ansichtsgruppe fehlt |
| `character.part-duplicate` | Teilname doppelt in einer Ansicht |
| `character.anchor-missing` | Anker fehlt |
| `character.pivot-missing` | Drehpunkt fehlt |
| `animation.required-missing` | Pflicht-Animation fehlt |
| `animation.part-unknown` | Teil existiert nicht in der Ansicht |
| `animation.keyframes-invalid` | Keyframes nicht aufsteigend oder länger als `duration` |
| `item.anchor-missing` | Anker in `world.svg` fehlt |
| `item.combine-duplicate` | Kombination bei beiden Gegenständen definiert |
| `item.quest-max-missing` | Questgegenstand oder Splitter ohne Höchstmenge |
| `item.splitter-duplicate` | Mehr als ein Gegenstand mit `type: "splitter"` im Spiel (FA-G-16) |
| `item.splitter-combine` | Eintrag in `combine` mit dem Splitter, das Menü bietet ihn nie zum Kombinieren an (FA-G-16) |
| `item.alchemie-max-forbidden` | Alchemiegegenstand mit Höchstmenge |
| `item.world-missing` | Platzierter Gegenstand ohne `world.svg` |
| `item.icon-missing` | `icon.svg` fehlt neben `item.json` |
| `item.type-folder-mismatch` | `type` in `item.json` passt nicht zum Typordner `quest/` oder `alchemie/` (FA-G-13) |
| `item.id-duplicate` | Gegenstands-ID an mehr als einem der Orte `items/<id>/`, `items/quest/<id>/`, `items/alchemie/<id>/`, die doppelte Datei wird nicht geladen (FA-G-14) |
| `prop.category-invalid` | Kategorieordner unter `content/props/` verletzt das ID-Format (FA-E-25) |
| `prop.svg-missing` | `prop.svg` fehlt neben `prop.json` (FA-E-25) |
| `prop.anchor-missing` | `prop.svg` hat nicht genau einen Anker (FA-E-25) |
| `prop.id-duplicate` | Prop-ID in mehr als einer Kategorie, die doppelte Datei wird nicht geladen (FA-E-26) |
| `item.not-in-room` | Laufzeit: `pickUp` auf einen Gegenstand, der im aktuellen Raum nicht platziert ist oder dessen `visibleIf` nicht erfüllt ist. Nichts ändert sich (FA-G-09) |
| `item.already-taken` | Laufzeit: `pickUp` auf einen Gegenstand, der im aktuellen Raum schon aufgenommen ist (`taken`-Flag gesetzt). Nichts ändert sich (FA-G-09) |
| `item.not-in-inventory` | Laufzeit: `useItem`, `combine`, `inspect` oder `read` mit einem Gegenstand, der nicht im Inventar liegt. Nichts ändert sich (FA-E-14, FA-E-15) |
| `item.unknown` | Laufzeit: `useItem`, `combine`, `inspect` oder `read` mit einer Gegenstands-ID ohne `item.json`, die auch nicht im Inventar liegt. Nichts ändert sich (FA-E-14, FA-E-15) |
| `item.book-missing` | Laufzeit: `read` mit einem Gegenstand, dessen `item.json` kein `book` nennt. Nichts ändert sich (FA-E-78) |
| `recipe.result-quest` | Rezept erzeugt einen Questgegenstand oder einen Splitter |
| `recipe.result-duplicate` | Zwei Rezepte für denselben Gegenstand |
| `recipe.page-duplicate` | Zwei Rezepte auf derselben Seite des Rezeptbuchs |
| `recipe.unlock-cleared` | Ein Effekt löscht ein Meilenstein-Flag |
| `recipe.unknown` | Laufzeit: `craft` mit einem Rezept, das es nicht gibt oder dessen Ergebnis kein Alchemiegegenstand ist. Nichts ändert sich (FA-G-01) |
| `recipe.locked` | Laufzeit: `craft` mit einem Rezept, dessen Meilenstein nicht erreicht ist. Nichts ändert sich (FA-G-01) |
| `inventory.quest-limit` | Laufzeit: Erhalt über der Höchstmenge abgelehnt (`addItem`, `pickUp`), gemeldet als Ereignis `error`. Der Bestand bleibt bei `maxCount` (FA-G-07) |
| `counter.look-advances` | `advance` in einem `look`. Ansehen ist frei (FA-E-69) |
| `counter.figure-twice` | Die Figur eines Handlungszählers hat an einer Station in zwei Räumen zugleich einen gültigen Platz. Meist fehlt dem alten Platz `not` mit dem Flag der Station, an der sie geht (FA-E-69) |
| `counter.conditions-too-many` | Die Plätze der Figur eines Handlungszählers hängen an zu vielen Bedingungen, um alle Spielstände durchzuspielen. Bis zu 10 verschiedene Flags und Gegenstände je zwei Räume gehen immer (FA-E-69). Abhilfe: mehrere Bedingungen zu einem Flag zusammenfassen |
| `counter.station-unreachable` | Die Figur eines Handlungszählers kommt nicht zu Fuß genau an ihren nächsten Platz, weil er oder der vorige außerhalb der begehbaren Fläche liegt oder kein Weg hinführt. Sie spränge (FA-E-69) |
| `scale.unreachable` | Keine Auswahl aus den Gegenständen einer Waage ergibt genau ihren Zielwert (FA-E-67) |
| `scale.item-unknown` | `putOn` oder `takeOff` mit einem Gegenstand, der in `values` der Waage keinen Wert hat. Zur Laufzeit bei `putOn`: Er bleibt im Inventar, die Liste läuft weiter (FA-E-67) |
| `book.start-missing` | `start` eines lesbaren Buchs ist keine seiner Seiten (FA-E-78) |
| `book.page-duplicate` | Eine Seitenzahl (`label`) kommt in einem lesbaren Buch mehrmals vor (FA-E-78) |
| `clock.never-stopped` | Warnung: Eine Sanduhr wird gestartet, aber nirgends mit `stopClock` angehalten. Sie liefe immer ab. Zählt nicht als Fehler (FA-E-65) |
| `board.solution-invalid` | Plätze und Lösung eines Bretts passen nicht zusammen: Platz oder Stück unbekannt, Platz-`id` doppelt, ein Stück auf mehreren Plätzen oder `turn` nicht kleiner als `turns` (FA-E-62, FA-E-68). Auf einer Karte (`rule: "plan"`): Platz oder Stück unbekannt oder doppelt, ein Platz fehlt in `taken` oder `empty`, ein Satz in `refusedAt`, der nie käme, eine Kennung nur aus Ziffern, ein Stück ohne passenden Platz, zwei Plätze für nur dasselbe eine Stück, fehlende oder gleiche Namen (`text`) oder ein `resetBoard` oder `openBoard` derselben Karte in ihren Folgen (FA-E-74) |
| `board.effect-inside` | `needs.else` eines Bretts oder `wrong` ohne `after: "end"` enthält einen Effekt, der bei offenem Brett nicht geht. Erlaubt sind `say`, `wait`, `setFlag`, `clearFlag`, `face`, `playAnimation` und `if` (FA-E-68) |
| `board.in-scene`, `timing.in-scene` | `openBoard` oder `startTiming` in einem Gespräch oder einer Zwischensequenz, auch über „angekommen“ eines Zählers, die Folgen einer Schrittrunde oder die Listen einer Waage und über einen Raumwechsel in der Sequenz (`onEnter` des Zielraums, dort steht dann die Meldung). Es gehört in die Liste dahinter (FA-E-68, FA-E-63) |
| `board.incomplete` | Laufzeit: `confirmBoard`, solange auf dem Brett noch etwas fehlt. Kein Fehler wird gezählt, und die Meldung sagt nicht, was fehlt (FA-E-62) |
| `board.piece-unknown` | Laufzeit: `place` oder `turnPiece` mit einem Stück, das das offene Brett nicht hat oder das auf einer Karte nicht zur Wahl steht (FA-E-74). Der Zustand bleibt unverändert (FA-E-68) |
| `board.place-unknown` | Laufzeit: `place` auf einen Platz, den das offene Brett nicht hat. Der Zustand bleibt unverändert (FA-E-68) |
| `round.task-unknown` | `startTask` mit einer Aufgabe, die die Schrittrunde nicht hat. Zur Laufzeit läuft die Liste weiter (FA-E-71, FA-E-72) |
| `round.task-misplaced` | Aufgabe eines Rundgangs an einem unbekannten Punkt oder am Ziel, oder ein Punkt kommt in `path` mehrmals vor (FA-E-72) |
| `round.task-id-numeric` | Kennung einer Aufgabe nur aus Ziffern. JSON ordnet solche Schlüssel um, dann gilt die Reihenfolge der Datei nicht (FA-E-71, FA-E-72) |
| `round.unreachable` | Kein Fußweg vom Ausgangsplatz über alle Punkte eines Rundgangs, oder von einem Posten zu einer Aufgabe (FA-E-71, FA-E-72) |
| `round.figure-invalid` | Figur einer Schrittrunde sitzt an ihrem Ausgangsplatz (`rest`), steht mehrmals in `figures` oder gehört im selben Raum zu einer zweiten Runde oder einem Handlungszähler (FA-E-71, FA-E-72) |
| `round.spawn-in-zone` | Ein Spawn des Raums liegt im Kreis eines Wächters. Die Spielfigur wäre gleich nach dem Betreten entdeckt (FA-E-71) |
| `round.reset-stays` | „Entdeckt“ (`spotted`) setzt die eigene Runde zurück, ohne den Raum zu wechseln. Die Spielfigur stünde noch im Kreis und wäre sofort wieder entdeckt. Zwischensequenzen und Gespräche, die `spotted` startet, zählen mit (FA-E-71) |
| `round.look-steps` | `stepRound` unter dem Verb `look`. Ansehen ist frei (FA-E-71, FA-E-72) |
| `epilog.picture-missing` | Ein Schritt eines Epilogs nennt ein Bild, das nicht in `pictures` steht. Zur Laufzeit läuft nur der Text weiter (FA-E-79) |
| `epilog.recursive` | Ein Epilog startet sich in seinen Folgen selbst wieder, direkt, über eine Zwischensequenz oder einen anderen Epilog. Er endete nie (FA-E-79) |
| `dialog.node-unknown` | Verweis auf fehlenden Knoten |
| `dialog.unreachable` | Knoten nicht erreichbar |
| `dialog.no-end` | Knoten ohne Weg zu einem Ende |
| `dialog.end-conditional` | Knoten, an dem das Gespräch in einem möglichen Spielstand endlos im Kreis läuft, weil jeder Weg zum Ende an `if` oder `lockedIf` hängt (NF-V-01, FA-E-46). Abhilfe: eine Antwort zum Ende ohne beides |
| `dialog.option-duplicate` | Options-ID doppelt im Knoten |
| `walkthrough.step-invalid` | Schritt im aktuellen Zustand nicht ausführbar |
| `walkthrough.unsolvable` | Lösungsweg erreicht das Spielende nicht |
| `walkthrough.checkpoint-duplicate` | Checkpoint-ID doppelt, auch beim Setzen im Rekorder (FA-DEV-11) |
| `walkthrough.missing` | Abspieler: `walkthrough.json` fehlt im Inhaltsordner (FA-DEV-16) |
| `walkthrough.invalid` | Abspieler: `schemaVersion` oder die Liste `steps` fehlt |
| `walkthrough.content-invalid` | Abspieler: Startraum des Inhalts nicht ladbar |
| `walkthrough.checkpoint-invalid` | Rekorder: Checkpoint ohne aufgezeichneten Schritt oder ID verletzt das ID-Format (FA-DEV-11) |
| `walkthrough.not-at-rest` | Rekorder: Speichern abgelehnt, weil die Figur läuft (auch bei offenem Dialog) oder ein Skript läuft (FA-DEV-11) |
| `walkthrough.untracked` | Rekorder: Speichern abgelehnt, weil der Lösungsweg den Zustand nicht nachspielt, z. B. `setFlag` über den DEV-Testzugang, `combine` während des Laufens oder geänderter Inhalt per Hot Reload (FA-DEV-11) |
| `walkthrough.step-stuck` | Abspieler: Ein Schritt kommt nicht zur Ruhe, z. B. Dialog ohne Auswahl oder endlose Sequenz. Die Meldung nennt Schritt und Grund |
| `path.start-outside` | Laufzeit: Start der Wegsuche außerhalb der begehbaren Fläche (FA-E-08), auch beim Effekt `walkTo`, z. B. Nebenfigur außerhalb platziert (FA-E-20) |
| `path.goal-outside` | Laufzeit: Ziel der Wegsuche außerhalb der begehbaren Fläche, vorher auf die Fläche verschieben (FA-E-09) |
| `path.unreachable` | Laufzeit: Ziel liegt in der Fläche, aber kein Weg führt hin (FA-E-08). Beim Effekt `walkTo` bleibt die Figur stehen, die Liste läuft weiter (FA-E-20) |
| `command.invalid` | Laufzeit: Befehl unbekannt oder ungültig, z. B. über den DEV-Testzugang (FA-E-07) oder `combine` mit zweimal demselben Gegenstand (FA-E-15) |
| `command.busy` | Laufzeit: Befehl abgelehnt, weil ein Skript läuft (`runtime.busy`). Kein Fehler für den Spieler, die Darstellung zeigt ihn nicht an (FA-E-06) |
| `command.target-unknown` | Laufzeit: `interact` oder `useItem` auf ein Ziel, das es im aktuellen Raum nicht gibt oder das nicht sichtbar ist (FA-E-06, FA-E-14) |
| `command.exit-missing` | Laufzeit: `exit` auf ein Ziel, das kein Ausgang ist (FA-E-16) |
| `command.verb-unknown` | Laufzeit: `interact` mit einem Verb, das am Ziel nicht definiert ist (FA-E-06) |
| `command.no-dialog` | Laufzeit: `choose` ohne offenen Dialog. Der Zustand bleibt unverändert (FA-E-19) |
| `command.book-closed` | Laufzeit: `turnPage` oder `closeBook` ohne offenes Buch. Der Zustand bleibt unverändert (FA-E-78) |
| `command.board-closed` | Laufzeit: `place`, `turnPiece`, `confirmBoard` oder `closeBoard` ohne offenes Brett. Der Zustand bleibt unverändert (FA-E-68) |
| `command.timing-closed` | Laufzeit: `hit`, `call`, `flame`, `drop`, `leaveTiming`, `calmTiming` oder `recueTiming` ohne offenes Zeitspiel. Der Zustand bleibt unverändert (FA-E-63, FA-E-64, FA-E-66) |
| `command.option-unknown` | Laufzeit: `choose` mit einer Option, die der offene Dialog gerade nicht anbietet (unbekannt, Bedingung nicht erfüllt oder Zeilen laufen noch). Der Zustand bleibt unverändert (FA-E-19) |
| `command.option-locked` | Laufzeit: `choose` mit einer Option, die gerade zu sehen, aber gesperrt ist (`lockedIf` erfüllt). Der Zustand bleibt unverändert (FA-E-46) |
| `effect.unsupported` | Laufzeit: Für den Effekt-Typ gibt es noch keinen Handler. Der Effekt wird übersprungen, die Liste läuft weiter (FA-E-17) |
| `effect.speaker-missing` | Laufzeit: Sprecher von `say` gibt es nicht oder er steht nicht sichtbar im aktuellen Raum. Der Text entfällt, die Liste läuft weiter (FA-E-18) |
| `effect.dialog-missing` | Laufzeit: `startDialog` mit einem Dialog oder Knoten, den es nicht gibt, oder ein Knoten fehlt nach Hot Reload. Der Dialog startet nicht oder schließt, die Liste läuft weiter (FA-E-19) |
| `effect.dialog-open` | Laufzeit: `startDialog`, während schon ein Dialog offen ist, z. B. als Effekt einer Option. Der Effekt entfällt, der offene Dialog läuft weiter (FA-E-19) |
| `effect.loop` | Laufzeit: Mehr als 10 000 Effekte, ohne dass Spielzeit vergeht, vermutlich eine Schleife (z. B. `onEnter` mit `changeRoom` hin und zurück). Die Warteschlange wird verworfen, das Spiel läuft weiter (FA-E-16). Ebenso bei mehr als 50 Dialogstarts ineinander ohne Pause, z. B. ein Dialog, der den Raum wechselt, dessen `onEnter` ihn wieder startet: Der Dialog startet nicht (FA-E-19). Beim Vorspulen einer Zwischensequenz zählt ein wartender Effekt nicht als Pause, eine solche Schleife endet dort ebenfalls mit `effect.loop` (FA-E-20) |
| `effect.character-missing` | Laufzeit: `walkTo`, `face` oder `playAnimation` mit einer Figur, die es nicht gibt oder die nicht sichtbar im aktuellen Raum steht. Der Effekt entfällt, die Liste läuft weiter (FA-E-20) |
| `effect.character-resting` | Laufzeit: `walkTo` mit einer Figur, die auf einem Ruheplatz sitzt (`rest`). Sie bleibt sitzen, die Liste läuft weiter. Erst das Flag setzen, das einen Platz ohne `rest` gültig macht (FA-E-51) |
| `effect.hotspot-unknown` | Laufzeit: `walkTo` zu einem Hotspot, den es im aktuellen Raum nicht gibt (Schlüssel wie in `room.json`, z. B. `hotspot-kiste`). Die Liste läuft weiter (FA-E-20) |
| `effect.animation-unknown` | Laufzeit: `playAnimation` mit einem Namen, den `animations.json` der Figur nicht hat. Die Liste läuft weiter (FA-E-20) |
| `effect.cutscene-unknown` | Laufzeit: `startCutscene` mit einer Sequenz, die es nicht gibt. Die Liste läuft weiter (FA-E-20) |
| `effect.cutscene-recursive` | Laufzeit: `startCutscene` mit einer Sequenz, die schon läuft, direkt oder über andere Sequenzen. Sie startet nicht noch einmal, die Liste läuft weiter (FA-E-20) |
| `effect.counter-missing` | Laufzeit: `advance` oder `resetCounter` mit einem Handlungszähler, den es nicht gibt. Die Liste läuft weiter (FA-E-69) |
| `effect.scale-missing` | Laufzeit: `putOn`, `takeOff` oder `clearScale` mit einer Waage, die es nicht gibt. Die Liste läuft weiter (FA-E-67) |
| `effect.book-missing` | Laufzeit: `openBook` mit einem Buch, das es nicht gibt. Die Liste läuft weiter (FA-E-78) |
| `effect.clock-missing`, `effect.board-missing`, `effect.round-missing`, `effect.epilog-missing` | Laufzeit: Die Sanduhr (`startClock`, `stopClock`), das Brett (`openBoard`, `resetBoard`), die Schrittrunde (`startTask`, `stepRound`, `resetRound`) oder den Epilog (`startEpilog`) gibt es nicht. Die Liste läuft weiter (FA-E-65, FA-E-68, FA-E-71, FA-E-72, FA-E-79) |
| `effect.board-open` | Laufzeit: `openBoard`, solange schon ein Brett offen ist. Die Liste läuft weiter (FA-E-68) |
| `effect.timing-missing`, `effect.timing-open` | Laufzeit: `startTiming` mit einem Zeitspiel, das es nicht gibt, oder solange schon eines offen ist. Die Liste läuft weiter (FA-E-63, FA-E-64) |
| `timing.kind-mismatch` | Laufzeit: Der Befehl gehört zu einer anderen Art, z. B. `hit` in einem Rufspiel oder `drop` in einem Taktspiel. Der Zustand bleibt unverändert (FA-E-63, FA-E-64, FA-E-66) |
| `timing.effect-inside` | Eine Liste, die bei offenem Zeitspiel läuft, enthält einen Effekt, der dann nicht geht. Erlaubt sind dieselben wie am Brett (`board.effect-inside`). Nur `solved` ganz oben darf alles (FA-E-63, FA-E-64) |
| `timing.calm-missing` | Der Knoten einer Runde fehlt im Gespräch der ruhigen Fassung (FA-E-85) |
| `timing.call-unknown`, `timing.item-unknown`, `timing.flame-unknown` | Der Ruf einer Runde steht nicht in `calls`, ihre Zutat nicht in `tray`, oder eine Kennung kommt dort doppelt vor. `timing.item-unknown` auch, wenn eine Zutat zu zwei Runden gehört. Laufzeit: `call`, `drop` oder `flame` mit einem Ruf, einer Zutat oder einer Stufe, die das offene Zeitspiel nicht hat. Der Zustand bleibt unverändert (FA-E-64, FA-E-66) |
| `cutscene.step-invalid` | Entwicklungs-Build: `?cutscene=<id>&step=<n>` mit einem Schritt, der keine ganze Zahl von 0 bis Schrittzahl−1 ist. Die Sequenz startet nicht, das DEV-Overlay zeigt den Fehler (FA-DEV-14) |
| `effect.invalid` | Laufzeit: Effektliste von außen verletzt das Schema, z. B. über den DEV-Testzugang (FA-E-17) |
| `game.ended` | Laufzeit: Befehl nach dem Spielende (`endGame`). Der Zustand bleibt unverändert (FA-E-22) |
| `render.room-failed` | Laufzeit: Ausnahme beim Aufbau des Raums in der Darstellung, die Engine zeigt den Fehlerraum (NF-V-04) |
| `state.json-invalid` | Laufzeit: Gespeicherter Spielstand ist kein gültiges JSON. Nichts ändert sich (NF-V-03) |
| `state.schema` | Laufzeit: Spielstand verletzt das Zod-Schema des Zustandsformats, die Meldung nennt Feld und Erwartung. Nichts ändert sich (NF-V-03) |
| `state.ref-missing` | Zustand verweist auf fehlende ID, auch `save` im Fehlerraum eines ungültigen Raums. Der alte Spielstand bleibt (FA-E-21) |
| `state.quest-limit` | Zustand enthält mehr Exemplare als die Höchstmenge |
| `state.player-outside-walkable` | Spielfigur außerhalb der Fläche |
| `state.unknown` | Zustands-ID unbekannt (FA-DEV-04) |
| `save.busy` | Laufzeit: `save` außerhalb des Ruhezustands (Skript, Dialog, offenes Buch, Brett oder Zeitspiel, Epilog, Zwischensequenz, Laufweg oder vorgemerkte Aktion). Der alte Spielstand bleibt, ein Anlaufweg läuft weiter. Die Darstellung zeigt den Code an (FA-E-21) |
| `load.busy` | Laufzeit: `load` außerhalb des Ruhezustands. Nichts ändert sich, ein Anlaufweg läuft weiter (NF-V-03) |
| `load.missing` | Laufzeit: `load` ohne gespeicherten Spielstand (NF-V-03) |
| `load.failed` | Laufzeit: Der Speicherplatz lässt sich nicht lesen, z. B. `localStorage` gesperrt (NF-V-03) |
| `save.failed` | Laufzeit: Der Speicherplatz lässt sich nicht beschreiben, z. B. `localStorage` voll oder gesperrt. Der alte Spielstand bleibt (FA-E-21) |
| `scaffold.kind-unknown` | Gerüst: Typ unbekannt, erlaubt sind `room` und `character` (FA-DEV-09) |
| `scaffold.id-invalid` | Gerüst: ID verletzt das ID-Format (FA-DEV-09) |
| `scaffold.exists` | Gerüst: Ordner mit dieser ID gibt es schon, es wird nichts überschrieben (FA-DEV-09) |
| `scaffold.usage` | Gerüst: Aufruf ohne Typ und ID (FA-DEV-09) |
| `graph.usage` | Inhaltsgraph: unbekannte Option oder `--out` ohne Datei beim Aufruf von `npm run graph`, Exit-Code 2 (FA-DEV-12) |
| `graph.pickup-room-unknown` | Inhaltsgraph, Hinweis: `pickUp` außerhalb einer Raumdatei, welches `item.<raum>.<gegenstand>.taken` es setzt, entscheidet der Raum zur Laufzeit. Ändert den Exit-Code nicht (FA-DEV-12) |
| `dev.path-forbidden` | Schreibweg: Pfad liegt nicht im Inhaltsordner (`../`, absolut, ohne `content/`, Link nach außen) (FA-DEV-10) |
| `dev.type-forbidden` | Schreibweg: keine `.json`-Datei, SVG schreibt kein Werkzeug (FA-DEV-10) |
| `dev.not-found` | Schreibweg: Datei gibt es nicht, der Endpunkt legt keine an, außer `content/walkthrough.json` beim Schreiben (FA-DEV-10, FA-DEV-11) |
| `dev.json-invalid` | Schreibweg: Body ist kein gültiges JSON (FA-DEV-10) |
| `dev.content-type` | Schreibweg: Schreiben ohne `Content-Type: application/json` (FA-DEV-10) |
| `dev.method-not-allowed` | Schreibweg: andere Methode als GET oder PUT (FA-DEV-10) |
| `dev.origin-forbidden` | Schreibweg: Anfrage von einer fremden Website (FA-DEV-10) |
| `dev.body-too-large` | Schreibweg: Body größer als 1 MB (FA-DEV-10) |
| `dev.write-failed` | Schreibweg: Lesen oder Schreiben auf der Platte gescheitert (FA-DEV-10) |
| `dev.preserve-failed` | Schreibweg, intern: Der Scanner versteht den alten Dateitext nicht. Die Datei wird ganz neu geschrieben, Zeilenende und Dateiende bleiben. Keine Meldung an das Werkzeug (FA-DEV-26) |
| `dev.duplicate-key` | Schreibweg, intern: Ein Schlüssel steht in der alten Datei doppelt. Weiter wie bei `dev.preserve-failed` (FA-DEV-26) |
| `dev.unreachable` | Werkzeug im Browser: Dev-Server nicht erreichbar (FA-DEV-10) |
| `dev.room-invalid` | Raum-Overlay: `room.json` hat kein Objekt `walkable` (FA-DEV-10) |
| `dev.character-invalid` | Drehpunkte setzen: `character.json` hat kein Objekt `pivots` (FA-DEV-10) |
| `testraum.ref-unknown` | Testraum: URL nennt eine Figur, einen Gegenstand oder einen Raum, den es im Inhalt nicht gibt. Der Wert fällt weg, es gilt die Vorgabe (FA-DEV-17) |
| `testraum.param-invalid` | Testraum: URL-Parameter unlesbar, z. B. `at` ohne gültige Blickrichtung, `tiefe` mit nahY ≤ fernY oder Werkzeug-Abschnitt `w.<id>` ohne gültiges JSON. Der Wert fällt weg (FA-DEV-17) |
| `testraum.tool-invalid` | Testraum: `werkzeuge/<gruppe>/<werkzeug>/index.ts` exportiert kein Werkzeug als Default (FA-DEV-17) |
| `testraum.tool-duplicate` | Testraum: zwei Werkzeuge mit derselben `id`, das zweite fehlt (FA-DEV-17) |
| `testraum.tool-failed` | Testraum: Ein Werkzeug warf bei einem Zeigerereignis auf der Bühne. Die anderen Werkzeuge und der Klick laufen weiter (FA-DEV-17) |
| `testraum.werte-invalid` | Testraum, Werte: Einstellung `w.werte` in der URL hat die falsche Form (Figur → `height`, `speed`, `duration` je Animation, Zahlen größer 0 in den Grenzen, kein `__proto__`) oder nennt eine Animation, die die Figur nicht hat. Die Einstellung bzw. dieser Wert fällt weg (FA-DEV-22) |
| `testraum.werte-file-invalid` | Testraum, Werte: `character.json` oder `animations.json` ist beim Speichern kein Objekt oder die Animation fehlt darin. Keine Datei wird geschrieben (FA-DEV-22) |
| `testraum.werte-save-failed` | Testraum, Werte: Speichern scheiterte ohne eigenen Code (FA-DEV-22) |
| `testraum.zeit-invalid` | Testraum: Einstellung `w.zeit` der Zeitsteuerung ungültig, z. B. Tempo außerhalb 0,1 bis 2. Es gilt die Vorgabe, der Wert fällt weg (FA-DEV-20) |
| `testraum.zeit-gsap-busy` | Testraum: Eine zweite Uhr wollte GSAP übernehmen, während schon eine die Animationen treibt. Die zweite treibt keine Animation (FA-DEV-20) |
| `testraum.animation-invalid` | Testraum, Werkzeug „Animation auslösen“: Einstellung `w.animation` ist gültiges JSON, aber nicht `{"actor":"<akteur>","name":"<animation>"}`. Sie fällt weg, keine Schleife (FA-DEV-19) |
| `testraum.buehnenwahl-invalid` | Testraum: Einstellung `w.buehnenwahl` ist gültiges JSON, aber nicht `{"flags":["<flag>", …]}`. Die Statuszeile meldet es einmal, die Einstellung fällt aus dem Setup, es gilt keine Flag (FA-DEV-24) |
| `testraum.galerie-invalid` | Testraum, Asset-Galerie: `w.galerie` hat nicht die Form `{ open?, bg?, size?, q?, typ? }`. Die Einstellung fällt weg, es gilt die Vorgabe (FA-DEV-23) |
| `testraum.hilfslinien-invalid` | Testraum: `w.hilfslinien` ist keine Liste ohne Doppelte aus `flaeche`, `weg`, `fuss`, `drehpunkte`, `rahmen`, `tiefe`. Die Einstellung fällt aus dem Setup, keine Hilfe ist an (FA-DEV-21) |
| `render.frame-failed` | Testraum: Ausnahme in einem Frame, z. B. ein rohes Asset beim Zeichnen. Die Schleife läuft weiter, die Statuszeile meldet es einmal je Fehlerfolge (FA-DEV-17) |

