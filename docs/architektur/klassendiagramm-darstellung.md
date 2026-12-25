# Klassendiagramm: Darstellung und Adapter

Stand: `main` am 04.12.2026 mit FA-E-18 (Textblase), FA-G-10 (Inventar), FA-E-22 (Endbildschirm), FA-E-06 (Kontextmenü), FA-E-16 (Raumwechsel), FA-E-19 (Dialogauswahl), FA-E-14 (Gegenstand anwenden), FA-E-15 (Kombinieren) FA-E-20 (Zwischensequenz) FA-E-21 (Speichern) und NF-V-03 (Laden), am 25.12.2026 ergänzt um FA-G-01 und FA-G-03 (Rezeptbuch). Fortsetzung des [Klassendiagramms: Laufzeit](klassendiagramm-laufzeit.md): Zeitgeber, Szene und React-Komponenten rund um die Laufzeit. Markierungen und Pfeile wie im [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md), dazu:

| Markierung | Bedeutung |
|---|---|
| `<<port>>`, `<<adapter>>` | Port im Kern und seine Umsetzung im Browser ([Engine-Konzept: Schichten](engine-konzept.md#schichten)) |
| `<<React-Komponente>>` | Funktionskomponente in `src/engine/render` |
| `..\|>` | erfüllt den Typ strukturell, ohne `implements` |

`Runtime`, `ContentIndex` und `WorldState` stehen hier nur als Anker, ihre Felder zeigt das Diagramm der Laufzeit.

```mermaid
classDiagram
    direction TB

    class Runtime {
        <<type>>
    }
    class WorldState {
        <<type>>
    }
    class Clock {
        <<port>>
        start(onFrame)
    }
    class rafClock {
        <<adapter>>
    }
    class SaveStore {
        <<port>>
        read() string oder undefined
        write(text)
    }
    class localStorageSave {
        <<adapter>>
        SAVE_KEY
    }
    class SaveControls {
        <<React-Komponente>>
    }
    class ContentIndex {
        <<type>>
    }
    class Actor {
        <<type>>
        key: string
        kind: character, item oder prop
        ref: string
        x: number
        y: number
        facing: Facing
        baseline: number
    }
    class BuiltRoom {
        <<type>>
        element: SVGSVGElement
        errors: ContentError[]
        layout()
        place(actor, pose)
    }
    class Game {
        <<React-Komponente>>
    }
    class currentRoom {
        <<Modul>>
        useRoomEntry(runtime) string
        resolveShownRoom(content, errors, runtime) RoomResult
        buildRoomScene(content, entry, runtime) RoomScene
    }
    class RoomView {
        <<React-Komponente>>
    }
    class RoomBoundary {
        <<class>>
        state: State
        getDerivedStateFromError(e)$
        getDerivedStateFromProps(props, state)$
        render()
    }
    class Component {
        <<React>>
    }
    class ErrorRoom {
        <<React-Komponente>>
    }
    class Inventory {
        <<React-Komponente>>
        onItemContextMenu(item, event)
        held: string
    }
    class ItemActions {
        <<React-Komponente>>
    }
    class ItemIcon {
        <<React-Komponente>>
    }
    class InventorySource {
        <<type>>
        subscribe(onChange)
        getSnapshot() InventoryEntry[]
    }
    class SpeechBubble {
        <<React-Komponente>>
        room: SVGSVGElement
        runtime: Runtime
        content: ContentIndex
    }
    class ContextMenu {
        <<React-Komponente>>
        menu: OpenMenu
        onSelect(entry)
        onClose()
    }
    class targetAt {
        <<Funktion>>
        call(element) Ziel-ID oder undefined
    }
    class EndScreen {
        <<React-Komponente>>
    }
    class DialogChoices {
        <<React-Komponente>>
        data-dialog, data-node (FA-DEV-13)
    }
    class RecipeBook {
        <<React-Komponente>>
        ready, hold (nur 3D)
    }
    class BookControl {
        <<type>>
        subscribe(onChange)
        getSnapshot() BookView
        connect(), check() je Bild
        toggle(), close(), turn(by), turnTo(page), craft(recipe)
    }
    class ChoicesSource {
        <<type>>
        subscribe(onChange)
        getSnapshot() DialogChoice[]
    }
    class rightClickAction {
        <<Funktion>>
        call(runtime) menu, skip oder none
        leftClickAction(runtime) command, skip oder none
    }

    rafClock ..|> Clock
    localStorageSave ..|> SaveStore
    Game ..> localStorageSave : useRuntime gibt ihn createRuntime
    Runtime ..> SaveStore : save schreibt den Spielstand als JSON-Text, load liest ihn
    Clock ..> Runtime : runLoop ruft tick

    Actor ..> ContentIndex : sceneActors
    Actor ..> WorldState : Sichtbarkeit
    BuiltRoom ..> Actor : buildRoomSvg, Zeichenreihenfolge (drawOrder)
    BuiltRoom ..> rightClickAction : bindRoom, Linksklick nach leftClickAction, Befehl über clickCommand
    BuiltRoom ..> Runtime : actorMoved für Spielfigur und Nebenfiguren, state.figures beim Binden
    BuiltRoom ..> Runtime : place setzt Pose und führt die Zeichenreihenfolge nach (drawnAfter)
    BuiltRoom ..> targetAt : Hit-Test im DOM

    Game ..> Runtime : useRuntime
    Game ..> currentRoom : aktueller Raum (FA-E-16)
    currentRoom ..> Runtime : roomEntered, state.room, Pose der Spielfigur
    currentRoom ..> BuiltRoom : baut bei jedem roomEntered neu
    Game --> RoomView
    Game --> ErrorRoom
    Game --> ItemActions
    ItemActions --> Inventory : onItemContextMenu, held
    ItemActions --> ContextMenu : Inventar-Menü, inventoryMenu und itemPicks
    ItemActions ..> Runtime : useHeldItem, Klick mit Gegenstand in der Hand wird useItem (heldClickCommand), in Sprechtext oder Sequenz skip
    ItemActions ..> Runtime : dialogOpened und cutsceneStarted legen zurück und schließen das Inventar-Menü
    ItemActions ..> rightClickAction : Inventar-Rechtsklick, inventoryRightClick
    ContextMenu --> ItemIcon : Gegenstands-Auswahl
    Inventory ..> InventorySource : useSyncExternalStore
    InventorySource ..> Runtime : state.inventory, inventoryChanged
    Inventory ..> ContentIndex : Name und icon.svg
    BuiltRoom ..> WorldState : bindItems entfernt aufgenommene Gegenstände
    Game --> SpeechBubble
    SpeechBubble ..> Runtime : say, sayEnded, actorMoved
    SpeechBubble ..> ContentIndex : speechPoint, Nebenfigur an ihrer Pose aus state.figures
    Game --> EndScreen
    EndScreen ..> Runtime : state.ended, gameEnded
    Game --> DialogChoices
    Game --> RecipeBook
    RecipeBook ..> BookControl : useSyncExternalStore
    BookControl ..> Runtime : bookSpreads, craft, hört auf crafted
    Game --> SaveControls
    SaveControls ..> Runtime : Klick wird save oder load, Rückmeldung mit Fehlercode, z. B. save.busy
    DialogChoices ..> ChoicesSource : useSyncExternalStore
    ChoicesSource ..> Runtime : state.dialog, dialogOptions, dialogClosed, gameEnded
    DialogChoices ..> Runtime : Klick wird choose, nach dem Ende nichts
    RoomView ..> BuiltRoom
    RoomView --> ContextMenu : useContextMenu, Rechtsklick
    RoomView ..> targetAt : Hit-Test im DOM
    ContextMenu ..> Runtime : menuFor, Auswahl wird interact, useItem, combine oder inspect
    ContextMenu ..> rightClickAction : Menü nur ohne Skript, in Sprechtext oder Sequenz skip (clickSkips), nach dem Ende nichts
    Component <|-- RoomBoundary
    RoomBoundary --> ErrorRoom : bei Ausnahme
```
