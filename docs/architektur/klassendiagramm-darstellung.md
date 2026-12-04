# Klassendiagramm: Darstellung und Adapter

Stand: `main` am 04.12.2026 mit FA-E-18 (Textblase), FA-G-10 (Inventar) und FA-E-16 (Raumwechsel). Fortsetzung des [Klassendiagramms: Laufzeit](klassendiagramm-laufzeit.md): Zeitgeber, Szene und React-Komponenten rund um die Laufzeit. Markierungen und Pfeile wie im [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md), dazu:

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
    class ContentIndex {
        <<type>>
    }
    class Actor {
        <<type>>
        key: string
        kind: character oder item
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

    rafClock ..|> Clock
    Clock ..> Runtime : runLoop ruft tick

    Actor ..> ContentIndex : sceneActors
    Actor ..> WorldState : Sichtbarkeit
    BuiltRoom ..> Actor : buildRoomSvg
    BuiltRoom ..> Runtime : bindRoom, Klick wird walkTo oder skip

    Game ..> Runtime : useRuntime
    Game ..> currentRoom : aktueller Raum (FA-E-16)
    currentRoom ..> Runtime : roomEntered, state.room, Pose der Spielfigur
    currentRoom ..> BuiltRoom : baut bei jedem roomEntered neu
    Game --> RoomView
    Game --> ErrorRoom
    Game --> Inventory
    Inventory ..> InventorySource : useSyncExternalStore
    InventorySource ..> Runtime : state.inventory, inventoryChanged
    Inventory ..> ContentIndex : Name und icon.svg
    BuiltRoom ..> WorldState : bindItems entfernt aufgenommene Gegenstände
    Game --> SpeechBubble
    SpeechBubble ..> Runtime : say, sayEnded, actorMoved
    SpeechBubble ..> ContentIndex : speechPoint
    RoomView ..> BuiltRoom
    Component <|-- RoomBoundary
    RoomBoundary --> ErrorRoom : bei Ausnahme
```
