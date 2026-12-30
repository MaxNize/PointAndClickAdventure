# Engine-Konzept

Vorgabe der Architektur (PR-03), eingegangen 2026-11-17, ausgebaut 2026-11-19. Die Anforderungen daraus stehen mit neuen IDs in [Anforderungen](../voranalyse/03-anforderungen.md). Die Zuordnung steht in [Architektur-IDs](architektur-ids.md).

Das Format der Inhaltsdateien regelt der [Asset-Vertrag](asset-vertrag/README.md). Wie Creative daraus ein Spiel baut, beschreibt der [Autoren-Workflow](autoren-workflow.md). Die Reihenfolge der Umsetzung steht im [Umsetzungsplan](umsetzungsplan.md).

Alle hier genannten Anforderungs-IDs stehen im [Katalog](../voranalyse/03-anforderungen.md). Offene Vorschläge ohne ID stehen in den [Anforderungsvorschlägen](anforderungs-vorschlaege.md).

## Überblick

Das Spiel ist eine Webanwendung mit React, TypeScript und Vite. Jeder Raum wird als einzelnes `<svg>` gerendert (viewBox 1920×1080, 16:9 skalierend). Eine JSON-Raumdefinition beschreibt den Raum vollständig und wird mit Zod validiert. Sie gehört zu genau einer Raum-SVG mit benannten Ebenen-Gruppen und enthält:

- das Polygon der begehbaren Fläche,
- die Tiefenskalierung,
- die Ausgänge,
- die Hotspot-Aktionen,
- die platzierten Figuren und Gegenstände.

| Baustein | Umsetzung |
|---|---|
| Hotspots | SVG-Elemente mit ID-Präfix `hotspot-` in der Gruppe `hotspots` |
| Bewegung | A*-Wegsuche auf dem Sichtbarkeitsgraphen der begehbaren Fläche |
| 2,5D-Effekt | Skalierung nach y-Position, Zeichenreihenfolge nach Basislinie |
| Figuren | Eine SVG je Figur mit drei Ansichten und benannten Teilen (`data-part`), animiert mit GSAP |
| Spiellogik | reines TypeScript in `src/engine/core`, besitzt Zustand und Zeit |
| Darstellung | React stellt nur dar. Eingaben gehen als Befehle an den Kern, Ereignisse kommen über einen typisierten Event-Bus zurück. |
| Erweiterung | Neue Räume, Figuren, Gegenstände, Animationen, Dialoge und Zwischensequenzen kommen ausschließlich über SVG- und JSON-Dateien unter `content/` ins Spiel, ohne Codeänderung. |

## Schichten

| Schicht | Ort | Aufgabe | Darf nicht |
|---|---|---|---|
| Kern | `src/engine/core` | Zustand, Regeln, Befehle, Zeit, Wegsuche, Tiefe, Zeichenreihenfolge, Dialog- und Sequenz-Ablauf, Zod-Schemas, Spielstand (de)serialisieren | `react`, `react-dom`, `gsap`, Browser-Globals importieren oder nutzen (NF-W-02) |
| Ports | Interfaces im Kern | `ContentSource` liefert Inhalte, `SaveStore` speichert Spielstände, `Clock` liefert Zeit | – |
| Browser-Adapter | `src/engine/adapters` | `import.meta.glob` über `content/**` außer `walkthrough.json` (JSON und SVG als `?raw`, JSON parst der Adapter selbst, kaputtes JSON wird `content.json-invalid`), `localStorage`, `requestAnimationFrame` | Spiellogik enthalten |
| Darstellung | `src/engine/render` | SVG einbetten, Hit-Test über das DOM, Kontextmenü, Inventar, Rezeptbuch, Textblasen, Dialogauswahl, GSAP für Teil-Animationen | Zustand ändern, außer über Befehle |
| Entwicklungsmodus | `src/engine/dev` | Testzustände, Overlays, Werkzeuge aus dem [Autoren-Workflow](autoren-workflow.md) | im Produktions-Build enthalten sein (FA-DEV-06) |
| Werkzeuge | `tools/` (Node) | Content-Validator, Gerüst-Generator, Inhaltsgraph, Lösungsweg-Lauf | – |

Der Kern läuft in Node und im Browser gleich. Der Content-Validator und der Lösungsweg-Test (NF-V-02) nutzen dieselben Zod-Schemas und denselben Kern wie das Spiel.

**Inhalte finden:** Der Browser-Adapter sammelt alle Dateien unter `content/` per `import.meta.glob`, außer `content/walkthrough.json`. Ein neuer Raum braucht deshalb keinen Eintrag im Code (NF-W-01). Den Lösungsweg liest der Browser nie, der Rekorder schreibt ihn nur. Läge er im Glob, änderte jedes Anlegen und Löschen das Adapter-Modul, und Vite lüde die Seite neu (#294). Der Node-Adapter liest dieselben Dateien vom Dateisystem.

## Befehle und Ereignisse

Die Darstellung übersetzt Klicks in **semantische Befehle**. Der Kern kennt keine Bildschirmkoordinaten außer dem Zielpunkt beim Laufen.

| Befehl | Bedeutung |
|---|---|
| `walkTo(point)` | Spielfigur läuft zum Punkt (viewBox-Einheiten) |
| `interact(target, verb)` | Verb auf ein Interaktionsziel anwenden (Hotspot, platzierte Figur, platzierter Gegenstand) |
| `exit(target)` | Ausgang benutzen: hinlaufen, dann Raumwechsel |
| `useItem(item, target)` | Inventar-Gegenstand auf ein Interaktionsziel anwenden (bei Figuren: geben) |
| `combine(a, b)` | Zwei Inventar-Gegenstände kombinieren |
| `inspect(item)` / `read(item)` | Inventar-Gegenstand ansehen: Die Spielfigur sagt seine Beschreibung. Buch aus dem Inventar aufschlagen (FA-E-78) |
| `turnPage(by)` / `closeBook()` | im offenen Buch blättern, es schließen (FA-E-78) |
| `place(piece, place)` / `turnPiece(piece, by)` | Stück auf dem offenen Brett legen (`null`: daneben), um einen Schritt drehen (FA-E-62, FA-E-68) |
| `confirmBoard()` / `closeBoard()` | die Lage auf dem Brett werten, das Brett weglegen (FA-E-68) |
| `hit(after)` / `call(call, after)` | im offenen Zeitspiel schlagen oder rufen. `after`: Millisekunden seit dem letzten `tick` (−250 bis 300), damit die Bildrate nicht mitzählt (FA-E-63, FA-E-64). Beim Brauen `flame(to)`, `drop(item)` und `leaveTiming()`: Flamme stellen, Zutat hineingeben, zurücktreten (FA-E-66) |
| `calmTiming()` / `recueTiming()` | das offene Zeitspiel ohne Zeitdruck weiterführen (als Gespräch, beim Brauen am selben Kessel), nach einer Pause oder einem Ruckler ohne Fehler neu einsteigen (FA-E-63, FA-E-64, FA-E-85) |
| `craft(recipe)` | Alchemiegegenstand aus einem freigeschalteten Rezept herstellen (FA-G-01) |
| `choose(option)` | Dialogoption wählen |
| `skip(line?)` | Sprechtext, Zwischensequenz oder Epilog überspringen. Mit `line: true` endet auch in einer Zwischensequenz nur der laufende Sprechtext, ein Epilog zeigt sein nächstes Bild (FA-E-79) |
| `save()` / `load()` | Spielstand speichern (FA-E-21) oder aus dem Speicherplatz laden (NF-V-03), beides nur im Ruhezustand |

Der Kern meldet Änderungen als Ereignisse über den Event-Bus, z. B. `roomEntered`, `actorMoved`, `say`, `flagChanged`, `inventoryChanged`, `crafted`, `dialogOpened`, `cutsceneStarted`, `gameEnded`, `error`, `startedAt` (Start an einer Stelle im Inhalt: Sequenz ab Schritt n, FA-DEV-14, oder Dialog am Knoten, FA-DEV-13). Jedes Ereignis hat einen Typ im Kern.

Der [Lösungsweg](asset-vertrag/ablauf.md#lösungsweg) besteht aus denselben Befehlen. Deshalb kann ihn ein Test ohne Browser abspielen (NF-V-02).

## Zeitmodell

Der Kern besitzt die Zeit. `tick(dtMs)` bewegt Figuren entlang ihres Pfads, zählt Textdauern herunter und schaltet Effektlisten und Schritte von Zwischensequenzen weiter. Effekte wie `walkTo`, `say` oder `wait` sind fertig, wenn der Kern es nach seiner eigenen Zeit entscheidet, nicht wenn die Darstellung es meldet. `runtime.runEffects(effects)` startet eine Effektliste, `runtime.busy` zeigt, ob noch eine läuft ([Ablauf zur Laufzeit](asset-vertrag/aktionen.md#ablauf-zur-laufzeit), FA-E-17).

- Die Darstellung ruft `tick` pro Frame auf und liest danach die Positionen. Sie setzt Transforms direkt über Refs, ohne React-Re-Render pro Frame (NF-E-02).
- GSAP animiert nur Teile: die einer Figur (`idle`, `walk`, `talk`) und Raumteile (Raumanimationen, FA-E-24). Die Position der Figur im Raum kommt immer aus dem Kern.
- Der Keyframe-Player in `src/engine/render/animation/` spielt Keyframes auf Teile (`data-part`) ab, für Figuren und Raumteile gleich (FA-DEV-15). GSAP treibt nur die Zeit, das `transform` um den Drehpunkt schreibt der Player selbst.
- Tests ticken in großen Schritten. Der Ablauf ist deterministisch.
- Eine [Sanduhr](asset-vertrag/sanduhr.md) (FA-E-65) zählt in demselben `tick`, am Ende und nur, wenn sie am Anfang des Ticks schon lief und dazwischen weder Gespräch noch Zwischensequenz noch Satz offen war (`core/runtime/clocks.ts`). Läuft sie ab, wartet `elapsed`, bis der Effekt-Läufer ruht. Der genaue Rest steht flüchtig in `state.clocks`, im Spielstand stehen nur Flags je Zehntel.
- Nach einem verdeckten Browser-Tab bekommt der Kern für das erste sichtbare Bild höchstens 50 ms (`adapters/hiddenTab.ts`), in 2D und in 3D.

**Laufzeit (FA-E-07):** `createRuntime(content, { room, spawn }, loadErrors?, saveStore?)` in `src/engine/core/runtime/runtime.ts` liefert `state` (`GameState`: Raum, Spielfigur mit Fußpunkt, Blickrichtung und Weg, Flags, Inventar, flüchtig `speaking`, `speech`, `dialog`, `figures` (Pose bewegter Nebenfiguren, FA-E-20), `animating` und `cutscenes`, `ended` nach `endGame`), `events`, `content` (aktueller Inhalt, nur lesen), `dispatch(command)`, `tick(dtMs)`, `start()` (meldet `roomEntered`, danach läuft `onEnter` des Startraums), `setFlag(flag, on?)` sowie `runEffects(effects)` und `busy` (FA-E-17). Befehle prüft ein Zod-Schema in `commands.ts`, ein Handler je Typ. Bisher gibt es `{ type: "walkTo", point: [x, y] }`, `{ type: "skip", line? }` (FA-E-18, FA-E-20), `{ type: "interact", target, verb }` (FA-E-06), `{ type: "exit", target }` (FA-E-16), `{ type: "choose", option }` (FA-E-19), `{ type: "useItem", item, target }`, `{ type: "inspect", item }` (FA-E-14), `{ type: "combine", a, b }` (FA-E-15), `{ type: "craft", recipe }` (FA-G-01), `{ type: "save" }` (FA-E-21) und `{ type: "load" }` (NF-V-03). Ereignisse (`events.ts`): `actorMoved`, `actorActivityChanged`, `roomEntered`, `error`, `partVisibilityChanged`, `flagChanged`, `inventoryChanged`, `crafted`, `say`, `sayEnded`, `gameEnded`, `dialogOpened`, `dialogOptions`, `dialogClosed`, `cutsceneStarted`, `cutsceneEnded`, `approachDropped` (FA-E-65). `tick` läuft mit `speed` mal Tiefenskalierung. Der Port `Clock` (`clock.ts`) liefert Frames, im Browser über `adapters/rafClock.ts`. Der Port `SaveStore` (`core/save/saveStore.ts`) hält einen Spielstand als JSON-Text, im Browser über `adapters/localStorageSave.ts`, ohne Angabe im Arbeitsspeicher. Die Knöpfe dazu zeigt `render/SaveControls/` (FA-E-21, [Asset-Vertrag: Zustand](asset-vertrag/ablauf.md#zustand)). In der Darstellung ruft `render/useRuntime.ts` je Frame `tick`, `render/bindRoom.ts` macht aus Linksklicks `walkTo` (auf ein Interaktionsziel zu dessen `walkTo`-Punkt, auf einen Ausgang `exit`, `clickCommand` in `core/interaction/menu.ts`), während eines Sprechtexts oder einer Zwischensequenz `skip` (`leftClickAction` mit `clickSkips`, auch mit Gegenstand in der Hand), und setzt bei `actorMoved` Transform und Ansicht, auch für Nebenfiguren. Das Inventar zeigt `render/Inventory/` (FA-G-10): je Gegenstand das eingebettete `icon.svg` (ID-Präfix `inventar-<gegenstand-id>--`), Stand aus `state.inventory`, aktualisiert über `inventoryChanged`.

**Hot Reload (FA-DEV-08):** Speichern unter `content/` führt `Game.tsx` per Fast Refresh neu aus, ohne Neuladen der Seite. `useRuntime` hält die Laufzeit in einem Ref, das den Refresh überlebt, und ruft nur `replaceContent(content, loadErrors)`: Die Definitionen und Ladefehler wechseln, der Zustand bleibt, `onEnter` läuft nicht erneut. Ist der aktuelle Raum ungültig oder fehlt er, zeigt die Darstellung den Fehlerraum und die Figur steht, bis der Raum wieder gültig ist.

**Raumwechsel (FA-E-16):** Der Effekt `changeRoom { room, spawn }` (`core/effects/room/changeRoom.ts`) setzt `state.room`, stellt die Spielfigur an den Spawn, leert Weg und `speaking` und meldet `roomEntered`. Danach läuft `onEnter` des Zielraums an seiner Stelle, also vor dem Rest der Liste. Er ist ohne Übergangsanimation sofort fertig. Fehlt der Raum ganz oder fehlt der Spawn, meldet er `content.ref-missing` und ändert nichts. Ist der Raum ungültig (Ladefehler in seinem Ordner, deshalb die Ladefehler in `createRuntime`), wird er betreten: Die Figur behält ihre Position, `onEnter` entfällt, die Darstellung zeigt den Fehlerraum. Die Darstellung baut bei jedem `roomEntered` den aktuellen Raum aus dem Zustand neu auf (`render/current-room/currentRoom.ts`: `useRoomEntry`, `resolveShownRoom`, `buildRoomScene`). Der Befehl `exit(target)` (`core/effects/room/exit.ts`) lässt die Spielfigur über den Anlaufweg zum `walkTo`-Punkt des Ausgang-Hotspots laufen und startet dann `changeRoom` mit `exit.room` und `exit.spawn`, bei nicht erfüllter `exit.if`-Bedingung stattdessen `exit.else`. Unbekanntes Ziel: `command.target-unknown`, Ziel ohne Ausgang: `command.exit-missing`. Startet der Effekt-Läufer mehr als 10 000 Effekte ohne wartenden Effekt (z. B. zwei Räume, die sich per `onEnter` gegenseitig zurückschicken), meldet er `effect.loop` und verwirft die Warteschlange.

**Figurenzustand (FA-E-12):** `actorActivity(state, actor)` in `runtime.ts` liefert `walk` (Spielfigur oder Nebenfigur hat einen Weg), sonst den Namen einer Animation aus `playAnimation` (FA-E-20), sonst `talk` (Akteur spricht noch) oder `idle`. `runtime.speak(actor, ms)` lässt einen Akteur ohne Text sprechen, `tick` zählt herunter, nur für Tests über den DEV-Testzugang. Beim Effekt `say` gibt dessen Blocker die Restdauer vor (FA-E-18). Wechsel meldet `actorActivityChanged`. `render/actorAnimation.ts` spielt je Figur die gleichnamige Animation in der gezeigten Ansicht, fehlt sie dort, `idle`. `data-animation` am Akteur nennt die laufende. Nur der Testraum (FA-DEV-19) erzwingt mit `ActorAnimator.force(name, { loop })` eine Animation vor dem Zustand, auch über Wechsel der Ansicht hinweg, markiert mit `data-animation-forced`, bis `force(undefined)` an den Zustand zurückgibt.

## DEV-Testzugang

Im Entwicklungs-Build hängt die Engine die Laufzeit als `window.__engine` an, für E2E-Tests und Werkzeuge:

- `getState()` liefert den Zustand als JSON-Kopie (`StateSnapshot` in `core/runtime/state.ts`, Flags als sortierte Liste, Inventar als Objekt).
- `dispatch(command)` schickt einen Befehl wie die Darstellung und liefert `{ ok: true }` oder `{ ok: false, error: { code, message } }`. `runEffects(effects)` führt eine Effektliste aus wie eine Aktion im Spiel und antwortet genauso (FA-E-17).
- Der Zugang liegt in `src/engine/dev/testHandle.ts`. `render/useRuntime.ts` lädt ihn dynamisch, nur bei `import.meta.env.DEV`. Der Produktions-Build enthält ihn nicht (FA-DEV-06). Tests warten auf ihn (`waitForEngine` in `e2e/helpers/raum.ts`). `setFlag(flag, on?)` setzt oder löscht ein Flag (FA-E-23). `ended()` sagt, ob das Spiel beendet ist, `errors()` liefert alle `error`-Ereignisse seit dem Laden (FA-E-22). `getRecording()` liefert den aufgezeichneten Lösungsweg mit Zustand, `atRest` und `untracked` (FA-DEV-11, [Rekorder](asset-vertrag/ablauf.md#lösungsweg)). `save()` und `load()` speichern und laden wie die Knöpfe (FA-E-21, NF-V-03). Neue Funktionen kommen in `EngineTestHandle` dazu.
- URL-Parameter für Autoren liest `src/engine/dev/urlStart.ts`, ebenso dynamisch aus `useRuntime` geladen, nach `start()` und einmal je Laufzeit: `?cutscene=<id>&step=<n>` (FA-DEV-14), `?dialog=<id>&node=<knoten>` (FA-DEV-13). Die Laufzeit-Methoden `startCutsceneAt` und `startDialogAt` liegen in `core/runtime/startAt.ts`. Fehler zeigt das DEV-Overlay mit Code.

## Eingabe

| Eingabe | Ziel | Wirkung |
|---|---|---|
| Linksklick | begehbare Fläche | Spielfigur läuft zum Punkt |
| Linksklick | außerhalb der begehbaren Fläche | Spielfigur läuft zum nächstgelegenen Punkt der Fläche |
| Linksklick | Ausgang-Hotspot | `exit`: hinlaufen zum `walkTo`-Punkt, dann Raumwechsel |
| Linksklick | Hotspot ohne Ausgang, Figur, Gegenstand | Spielfigur läuft zum `walkTo`-Punkt des Ziels |
| Linksklick | irgendwo, während eines Sprechtexts | `skip`: Text endet sofort, die Effektliste läuft weiter (FA-E-18) |
| Linksklick | irgendwo, während einer Zwischensequenz | `skip`: der Rest der Sequenz gilt sofort (FA-E-20). In der 3D-Darstellung beendet der Klick nur den Satz oder blendet ihn aus, übersprungen wird durch [Gedrückthalten](../../engine3d/docs/kamera.md#überspringen) |
| Rechtsklick | Hotspot, Figur, Gegenstand im Raum | Kontextmenü, während eines Sprechtexts oder einer Zwischensequenz `skip`, solange sonst ein Skript läuft nichts (FA-E-19, FA-E-20) |
| Linksklick | Option in der Dialogauswahl | `choose`: Option wählen (FA-E-19) |
| Rechtsklick | Gegenstand im Inventar | Kontextmenü: Ansehen, Lesen (nur Bücher), Kombinieren mit …, Benutzen mit …, während eines Sprechtexts oder einer Zwischensequenz `skip`, solange sonst ein Skript läuft nichts (`render/input/rightClick.ts`) |
| Linksklick | Ziel im Raum, Gegenstand in der Hand („Benutzen mit …“) | `useItem` auf das Ziel, auch auf einen Ausgang (kein `exit`). Klick ins Leere, Escape, Rechtsklick, Raumwechsel, Dialog- oder Sequenzstart legen den Gegenstand zurück, die Figur läuft nicht. In Sprechtext oder Sequenz schickt der Klick `skip` (`leftClickAction`) |

**Kontextmenü:** „Ansehen“ steht immer im Menü. Dazu kommen die Verben, die das Ziel im JSON definiert. „Gegenstand benutzen …“ (bei Figuren „Geben …“) steht immer im Menü, sobald das Inventar nicht leer ist. So verrät das Menü keine Lösung (P-02). Gibt es für eine Kombination keine Aktion, erscheint der Standardtext aus `game.json`. Vor jeder Aktion läuft die Spielfigur zum `walkTo`-Punkt des Ziels und dreht sich in die angegebene Richtung. Ausnahme: „Ansehen“ an einem Ziel mit `lookFromAfar` läuft sofort, die Spielfigur bleibt stehen (FA-E-89, [Vertrag](asset-vertrag/raum.md#roomjson)).

**Interaktion (FA-E-05, FA-E-06):** Die Darstellung findet das Ziel per Hit-Test im DOM (`render/input/targetAt.ts`): `hotspot-<name>`, Figur-ID oder Gegenstands-ID. Titel und Einträge liefert `menuFor` im Kern (`core/interaction/`), `render/ContextMenu/` zeigt sie und schickt `interact`. Den Anlaufweg regelt `approach.ts`: Die Aktion ist vorgemerkt und läuft bei Ankunft im `tick`, steht die Figur schon dort, sofort. Ansehen aus der Ferne (`looksFromAfar` in `targets.ts`) merkt nichts vor. Der Anlaufweg zählt nicht als busy. Jeder angenommene Befehl außer `skip`, `choose`, `craft`, `save` und `load`, jedes `roomEntered` und `gameEnded` verwerfen die vorgemerkte Aktion. Nach dem Spielende schicken Rechtsklick und Menü nichts mehr (FA-E-22). FA-E-16 nutzt denselben Mechanismus für `exit`.

**Gegenstände anwenden und kombinieren (FA-E-14, FA-E-15):** Die Befehle stehen in `core/interaction/items/`. `useItem` läuft über denselben Anlaufweg wie `interact` und startet dann den Eintrag des Einsatzorts (`useItem` am Hotspot, `give` an der Figur) oder den Standardtext. `combine` und `inspect` starten sofort. Die Menüs liefern reine Funktionen: `inventoryMenu` (Ansehen, Kombinieren mit … ab zwei Gegenständen, Benutzen mit …), `itemPicks` (Gegenstands-Auswahl in Inventar-Reihenfolge) und `heldClickCommand` (Klick mit Gegenstand in der Hand). „Gegenstand benutzen …“ und „Kombinieren mit …“ tauschen die Einträge im selben Menü gegen die Auswahl mit Icon. `render/ItemActions/` hält das Inventar-Menü und den Gegenstand in der Hand (`data-held` am Inventar-Eintrag).

Solange ein Skript läuft (`runtime.busy`), lehnt der Kern jeden Befehl außer denen in `ALLOWED_WHILE_BUSY` (`skip`, `choose`, `turnPage`, `closeBook`, `place`, `turnPiece`, `confirmBoard`, `closeBoard`, `hit`, `call`, `flame`, `drop`, `leaveTiming`, `calmTiming`, `recueTiming`) mit `command.busy` ab. Die Darstellung zeigt das nicht als Fehler an. `save` und `load` prüfen den Ruhezustand selbst (`CHECK_REST_THEMSELVES`) und melden `save.busy` bzw. `load.busy`, das zeigt die Darstellung an (FA-E-21, NF-V-03).

**Sprechtext (FA-E-18):** Der Effekt `say` (`core/speech/`) meldet `say { actor, character, text, durationMs, textColor }` und hält die Effektliste für max(`text.minMs`, Zeichenzahl × `text.msPerChar`) an. Eine Uhr: Nur der Blocker zählt die Restdauer herunter, daraus enden Liste, `talk` und Textblase im selben `tick` (`sayEnded { actor }`). `render/SpeechBubble/` zeigt die Blase über dem Kopf (Fußpunkt minus `height` mal Tiefenskalierung, `speechPoint` im Kern), ohne eigenen Timer. Ein Linksklick während des Texts schickt `skip`: Der Läufer ruft `Blocker.skip()` und macht sofort weiter.

**Zwischensequenz (FA-E-20):** `startCutscene` gibt einen Blocker zurück, der die Schritte in einem eigenen Effekt-Läufer abspielt (`playCutscene` in `core/effects/cutscene/`, Handler bekommen dafür `spawn`). `skip` ruft dessen `Blocker.skip()`, das spult den inneren Läufer vor (`fastForward`): Jeder Blocker stellt mit `finish()` sein Endergebnis her und bekommt unbegrenzte Zeit. `skip` mit `line: true` reicht die Sequenz stattdessen an ihren inneren Läufer weiter: Nur ein laufender Sprechtext endet, auch in einem Dialog oder einer verschachtelten Sequenz, sonst passiert nichts. Das nutzt die 3D-Darstellung für den kurzen Klick, die 2D-Darstellung schickt `skip` ohne `line`. Figuren-Effekte liegen in `core/effects/figures/`. Ein Dialog in der Sequenz hält das Vorspulen an seiner Auswahl an (sein Blocker wartet nach `finish` weiter), der Schleifenzähler zählt nur verstrichene Zeit als Pause, also weder Vorspulen noch Effekte, die sofort fertig sind. Der Dialog bekommt seinen inneren Läufer ebenfalls über `spawn`. Nebenfiguren bewegt `tick` nach der Spielfigur (`moveFigures`), ihre Pose steht flüchtig in `state.figures` und fällt bei `roomEntered` weg. Bewegte Nebenfiguren wandern in der Zeichenreihenfolge mit wie die Spielfigur (FA-E-02). Ab Schritt n (FA-DEV-14) reiht `runtime.startCutsceneAt` eine Aufgabe in den Läufer (`runTask`, kein Effekt aus dem Vertrag), `playCutscene` spult darin die Schritte 0 bis n−1 mit `fastForward` vor und hängt den Rest erst danach an.

**Dialog (FA-E-19):** Der Effekt `startDialog` (`core/dialog/`) liefert einen Blocker, der die Effektliste bis zum Dialogende anhält. Darin läuft eine Zustandsmaschine mit eigenem Effekt-Läufer: Zeilen eines Knotens als `say` (dieselbe Uhr, Textblase und `skip`), dann die Effekte des Knotens, dann bietet der Kern die Optionen mit erfüllter Bedingung an (`dialogOptions`). `choose` führt die Effekte der Option aus und folgt `next` oder beendet bei `end` (`dialogClosed`). Der offene Dialog steht flüchtig in `state.dialog`. `render/DialogChoices/` zeigt das Angebot als Liste am unteren Rand und schickt `choose`, ohne eigenen Spielzustand. Die Regeln im Einzelnen stehen im [Asset-Vertrag](asset-vertrag/aktionen.md#dialog-zur-laufzeit).

**Rezeptbuch (FA-G-01, FA-G-03, FA-G-15):** `render/RecipeBook/` zeigt `bookSpreads` als aufgeschlagenes Buch, in 2D und 3D dieselbe Komponente. Knopf und Taste `R` gibt es ab dem ersten freigeschalteten Rezept. `bookControl.ts` hält ohne Browser, ob das Buch offen ist, welche Seite aufliegt und was in dieser Sitzung neu ist. Beim allerersten Rezept öffnet es sich von selbst, sobald kein Skript läuft, und meldet erst dann, was neu ist. Was der Startraum beim Betreten freischaltet oder ein geladener Spielstand mitbringt, gilt als gelesen. „Herstellen“ schickt `craft`, gezeigt wird das Ergebnis erst bei `crafted`. Raumwechsel, Laden, Dialog, Zwischensequenz und Spielende schließen das Buch. Mit `hold` hält die 3D-Fassung solange die Uhr an.

**Spielende (FA-E-22):** Nach `endGame` lehnt der Kern jeden Befehl mit `game.ended` ab, auch `skip`, `tick` ändert nichts mehr. Die Darstellung zeigt den Endbildschirm über dem Raum und schickt keine Befehle mehr.

## Raum, Koordinaten und Tiefe

**Koordinaten:** Alle Raumkoordinaten sind viewBox-Einheiten des Raums (0–1920 × 0–1080). Auch Toleranzen in Akzeptanzkriterien (z. B. FA-E-07) meinen diese Einheiten. Figur- und Gegenstands-SVGs haben eigene Koordinaten, die die Engine über den Anker umrechnet.

**Tiefe:** Die Skalierung einer Figur folgt linear ihrer y-Position zwischen `depth.far` und `depth.near`. Außerhalb dieses Bereichs wird sie geklemmt. Die Größe bei Skalierung 1 legt `height` in der Figurdefinition fest.

**Wegsuche:** A* auf dem Sichtbarkeitsgraphen aus Start, Ziel und den konkaven Ecken der begehbaren Fläche (Außenrand plus Löcher). Ein Weg verlässt die Fläche nie. Liegt das Ziel außerhalb, wird es vorher auf den nächstgelegenen Randpunkt verschoben.

**Ansicht:** Ist die horizontale Bewegung größer als die vertikale, zeigt die Figur die Seitenansicht, nach links gespiegelt. Sonst zeigt sie die Vorder- oder Rückansicht. Die Blickrichtung (`left`, `right`, `front`, `back`) steht im Zustand.

## Zeichenreihenfolge

DOM-Reihenfolge im Raum-`<svg>`:

1. `layer-background`
2. `hotspots` (unsichtbar, von der Engine mit `pointer-events: all` klickbar gemacht)
3. Akteure, sortiert nach Basislinie, aufsteigend: Figuren (Fußpunkt y), platzierte Gegenstände und Props (Platzierung y, FA-E-30; ein Prop ist nur hier ein Akteur, im Spiel keiner, siehe [Asset-Vertrag: Begriffe](asset-vertrag/README.md#begriffe)) und Mittelebenen `layer-mid-*` (Basislinie aus `room.json`, `pointer-events: none`)
4. `layer-foreground` (`pointer-events: none`)

Figuren und Gegenstände liegen damit über den Hotspots und fangen deren Klicks ab. Props (`pointer-events: none`, FA-E-28), Mittelebenen und Vordergrund blockieren keine Klicks.

Bei gleicher Basislinie liegt die Mittelebene hinter dem Akteur. Akteure untereinander behalten die Reihenfolge des Aufbaus: Spielfigur, dann Figuren, Gegenstände und Props wie in `room.json`. Die Reihenfolge gilt jederzeit, nicht nur beim Raumaufbau: Überquert ein Akteur beim Laufen eine Basislinie, verschiebt die Darstellung sein Element an die Stelle, die `drawnAfter` im Kern nach derselben Regel bestimmt. Das Element wird nicht neu erzeugt, Animationen und Klickziele bleiben erhalten.

## SVG einbetten und ID-Namensraum

Raum, Figuren und Gegenstände liegen inline im selben DOM.

- Das **Raum-SVG** bleibt unverändert. Es ist immer nur ein Raum im DOM, und die `hotspot-`-IDs bleiben für FA-E-05, FA-DEV-05 und NF-V-01 direkt zählbar.
- **Figuren und Gegenstände** präfixt die Engine beim Einbetten: Jede ID wird zu `<instanz>--<id>`, Verweise in `url(#…)` und `href` werden umgeschrieben.
- Der Vertrag verbietet `<style>`-Elemente, weil CSS-Klassen über Dateien hinweg kollidieren würden.
- **Raumteile** (`data-part` im Raum-SVG) blendet die Engine über `display` ein und aus und animiert sie mit GSAP. Sonst bleibt das Raum-SVG unverändert ([Asset-Vertrag: Raum](asset-vertrag/raum.md)). Welche Teile sichtbar sind, berechnet `partVisibility` in `core/scene/parts.ts`. Ändert sich ein Flag oder das Inventar, meldet die Laufzeit `partVisibilityChanged { part, visible }` je wechselndem Teil. `render/roomParts.ts` setzt danach `display` (FA-E-23). Raumanimationen laufen nur auf sichtbaren Teilen: `runningAnimations` (ebenda) wählt sie, `render/roomAnimation.ts` startet und stoppt sie (FA-E-24). Aufgenommene Gegenstände (Flag `item.<raum-id>.<gegenstand-id>.taken`) nimmt `render/items/roomItems.ts` beim Einhängen und bei `flagChanged` aus dem DOM (FA-G-09).

## Fehlerbehandlung

- Der Content-Validator prüft im Gate-Lauf alle Regeln des [Asset-Vertrags](asset-vertrag/README.md) (NF-V-01).
- Zur Laufzeit prüft der Kern jede geladene Definition erneut mit Zod. Bei einem Verstoß zeigt die Engine den Fehlerraum mit Fehlercode und läuft weiter (NF-V-04). Die Darstellung zeigt den aktuellen Raum über `resolveRoom` im Kern: den geprüften Raum oder den ersten Fehler seiner Dateien. Das gilt beim Start, nach einem Raumwechsel in einen ungültigen Raum und bei Hot Reload. Aus dem Fehlerraum heraus funktioniert `changeRoom` weiter.
- Wirft der Aufbau des Raums in der Darstellung eine Ausnahme, fängt sie eine Error-Boundary ab und zeigt den Fehlerraum mit `render.room-failed`. Die Konsole meldet das als Warnung, nicht als Fehler.
- Fehlercodes folgen dem Muster `<bereich>.<grund>`. Die Liste steht im [Asset-Vertrag](asset-vertrag/fehlercodes.md).

## Modulschnitt

NF-W-04 (Komplexität ≤ 10) und NF-W-05 (≤ 200 Zeilen) bestimmen den Schnitt:

- Effekte und Bedingungen laufen über eine Registry mit einem Handler je Typ, nicht über ein großes `switch`. Effekt-Handler stehen in `core/effects/handlers.ts`, größere in eigenen Dateien darunter (z. B. `core/effects/items/pickUp.ts`, `core/effects/room/changeRoom.ts`). Flags und Inventar ändert nur `core/state/world.ts`. Jeder Erhalt läuft über `world.addItem`, dort gilt die Höchstmenge (FA-G-07).
- Zod-Schemas liegen je Asset-Typ in eigenen Dateien.
- Wegsuche, Polygon-Geometrie und Tiefe sind getrennte Module.

## Inhalte einbinden

Die Formate im Detail regelt der [Asset-Vertrag](asset-vertrag/README.md).

| Inhalt | Dateien | Verknüpfung |
|---|---|---|
| Spiel | `content/game.json` (Startraum, Spielfigur, Standardtexte) | – |
| Raum | `room.svg` mit Ebenen-Gruppen und Hotspots, `room.json` (begehbare Fläche, Tiefe, Ausgänge, Hotspot-Aktionen, Basislinien, platzierte Figuren und Gegenstände) | – |
| Figur | `character.svg` mit den Ansichten `view-side`, `view-front`, `view-back`, Teilen per `data-part` und Anker, `character.json` (Name, Größe, Geschwindigkeit, Drehpunkte), `animations.json` | Raumdefinition platziert die Figur per ID |
| Gegenstand | Ordner je Gegenstand: `item.json` (Name, Beschreibung, Typ `alchemie`, `quest` oder `splitter`, Höchstmenge, Kombinationen), `world.svg`, `icon.svg` | Raumdefinition platziert per ID. Beim Aufnehmen setzt die Engine das Flag `item.<raum-id>.<gegenstand-id>.taken` und meldet `inventoryChanged`. Das Inventar führt Mengen und lehnt Questgegenstände über der Höchstmenge ab: Ereignis `error` mit `inventory.quest-limit`, der Raumgegenstand bleibt liegen (FA-G-07). `pickUp` meldet `item.not-in-room` oder `item.already-taken` (FA-G-09). |
| Rezept | `content/recipes/<id>.json` (erzeugter Alchemiegegenstand, freischaltendes Flag, Zutaten, Wirkung, Seite) | `bookSpreads` (`core/recipes/book.ts`) liefert die Seiten mit den freigeschalteten Rezepten, `craft` legt den Gegenstand ins Inventar (FA-G-01, FA-G-03) |
| Handlungszähler | `content/counters/<id>.json` (Stationen, Figur, Effekte an der letzten Station) | Effekt `advance` am Ende einer zählenden Handlung (`core/effects/counter/`). Den Stand halten Flags `counter.<id>.<n>`, die der Kern setzt (`core/state/counters.ts`, FA-E-69) |
| Waage | `content/scales/<id>.json` (Zielwert, Werte der Gegenstände, Effekte bei Gleichstand und bei zu viel) | Effekte `putOn`, `takeOff` und `clearScale` (`core/effects/scale/`). Den Stand halten Flags `scale.<id>.…`, die der Kern setzt (`core/state/scales.ts`, FA-E-67). Die Summe liest die Darstellung mit `readGauge` (`core/state/gauges.ts`) |
| Lesbares Buch | `content/books/<id>.json` (Titel, Startseite, Seiten mit Text), dazu `book` in `item.json` | Effekt `openBook`, Befehle `read`, `turnPage` und `closeBook` (`core/books/book.ts`, FA-E-78). Anzeige: `render/ReadingBook/` |
| Brett | `content/boards/<id>.json` (Stücke, Plätze, Lösung, Effekte für richtig, falsch und gescheitert), mit `rule: "plan"` eine Karte (Figuren, Stationen, Effekte je Station) | Effekte `openBoard` und `resetBoard`, Befehle `place`, `turnPiece`, `confirmBoard` und `closeBoard` (`core/board/`, FA-E-62, FA-E-68, FA-E-70, FA-E-74). Den Stand halten Flags `board.<id>.…`, die der Kern setzt (`core/state/boards.ts`). Anzeige: `render/Board/` |
| Schrittrunde | `content/rounds/<id>.json` (Weg oder Wächter mit Kreisen, Aufgaben, Effekte) | Effekte `startTask`, `stepRound` und `resetRound` (`core/effects/round/`), Regeln ohne Laufzeit in `core/rounds/`, Entdecken in `core/runtime/watch.ts` (FA-E-71, FA-E-72). Den Stand halten Flags `round.<id>.…`, die der Kern setzt (`core/state/rounds.ts`). Die Plätze der Figuren ergänzt das Laden (`core/content/roundPlaces.ts`) |
| Zeitspiel | `content/timings/<id>.json` (Runden, Fenster, Frist oder Hitzebereich, Effekte, Fassung ohne Zeitdruck) | Effekt `startTiming`, Befehle `hit`, `call`, `flame`, `drop`, `leaveTiming`, `calmTiming` und `recueTiming` (`core/timing/`, FA-E-63, FA-E-64, FA-E-66, FA-E-85). Regeln ohne Laufzeit in `beat.ts`, `call.ts` und `heat.ts`, was je Art anders ist in `kinds.ts`. Den Stand halten Flags `timing.<id>.…`, die der Kern setzt (`core/state/timings.ts`), was gerade läuft, steht in `state.timing` |
| Sanduhr | `content/clocks/<id>.json` (Zeit, Effekte beim Ablauf) | Effekte `startClock` und `stopClock` (`core/effects/clock/`), Zeit und Ablauf in `core/runtime/clocks.ts` (FA-E-65) |
| Epilog | `content/epilogs/<id>.json` (Bilder mit Schatten je Bedingung, Schritte mit Text, auch sie je Bedingung, Effekte danach) | Effekt `startEpilog` (`core/epilogs/epilog.ts`, FA-E-79, FA-E-90). Weiter und überspringen mit dem Befehl `skip` |
| Animation | `animations.json` je Figur, mindestens `idle`, `walk`, `talk`. Keyframes wenden Rotation, Verschiebung, Skalierung und Deckkraft auf benannte Teile an. | GSAP spielt sie ab |
| Dialog | `content/dialogs/<id>.json` | Effekt `startDialog` |
| Zwischensequenz | `content/cutscenes/<id>.json` | Effekt `startCutscene` |
| Lösungsweg | `content/walkthrough.json` | NF-V-02, FA-DEV-02 |
