# Klassendiagramm: Laufzeit und Schichten

Stand: `main` am 04.12.2026 mit FA-E-17. Markierungen und Pfeile wie im [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md), dazu:

| Markierung | Bedeutung |
|---|---|
| `<<port>>`, `<<adapter>>` | Port im Kern und seine Umsetzung im Browser ([Engine-Konzept: Schichten](engine-konzept.md#schichten)) |
| `<<React-Komponente>>` | Funktionskomponente in `src/engine/render` |
| `<<nur DEV>>` | nur im Entwicklungs-Build (`window.__engine`) |
| `..\|>` | erfüllt den Typ strukturell, ohne `implements` |

`createRuntime`, `createEventBus`, `createWorld`, `createEffectRunner` und `loadContent` sind Fabrikfunktionen, keine Konstruktoren. Das Diagramm zeigt nur den heutigen Stand: `walkTo` ist der einzige Befehl, `EngineEvents` nennt alle heutigen Ereignisse, `Clock` ist der einzige Port. Die übrigen Befehle, Ereignisse und die Ports `ContentSource` und `SaveStore` beschreibt das [Engine-Konzept](engine-konzept.md) als Ziel.

Reine Funktionsmodule wie Wegsuche, Geometrie, SVG-Prüfungen, Validator und Keyframe-Player haben kaum eigene Typen und fehlen deshalb.

```mermaid
classDiagram
    direction TB

    class Runtime {
        <<type>>
        state: GameState
        events: EventBus~EngineEvents~
        busy: boolean
        dispatch(command) CommandResult
        tick(dtMs)
        start()
        runEffects(effects)
        setFlag(flag, on?)
        speak(actor, durationMs)
        replaceContent(content)
    }
    class GameState {
        <<type>>
        room: string
        flags: Set~string~
        inventory: Map
        speaking: Map, ended: boolean
    }
    class PlayerState {
        <<type>>
        x: number
        y: number
        facing: Facing
        path: Point[]
    }
    class WorldState {
        <<type>>
        flags: ReadonlySet~string~
        inventory: ReadonlyMap
    }
    class StateSnapshot {
        <<type>>
        room: string
        player
        flags: string[]
        inventory
    }
    class EventBus~E~ {
        <<type>>
        on(type, listener)
        emit(type, payload)
    }
    class EngineEvents {
        <<type>>
        actorMoved
        actorActivityChanged
        roomEntered
        flagChanged
        inventoryChanged
        partVisibilityChanged, gameEnded
        error: RuntimeError
    }
    class World {
        <<type>>
        setFlag(flag, on?)
        addItem(item)
        removeItem(item)
    }
    class EffectRunner {
        <<type>>
        busy: boolean
        run(effects)
        tick(dtMs)
    }
    class EffectHandlers {
        <<Registry>>
        if, setFlag, clearFlag, addItem, removeItem, wait, endGame
    }
    class Command {
        <<Zod>>
        type: walkTo
        point: Point
    }
    class CommandResult {
        <<type>>
        ok: boolean
        error: RuntimeError
    }
    class RuntimeError {
        <<type>>
        code: string
        message: string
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
    class EngineTestHandle {
        <<nur DEV>>
        getState() StateSnapshot
        dispatch(command) CommandResult
        runEffects(effects) CommandResult
        setFlag(flag, on?)
        speak(actor, durationMs)
        ended() boolean, errors() RuntimeError[]
    }

    Runtime *-- GameState
    Runtime *-- EventBus
    Runtime ..> ContentIndex : createRuntime liest
    Runtime ..> Command : dispatch prüft
    Runtime ..> CommandResult
    Runtime *-- World : einziger Weg für Flags und Inventar
    Runtime *-- EffectRunner : runEffects, tick
    EffectRunner ..> EffectHandlers : ein Handler je Effekt-Typ
    EffectHandlers ..> World
    GameState *-- PlayerState : player
    GameState ..|> WorldState : erfüllt strukturell
    GameState ..> StateSnapshot : snapshotState
    EventBus ..> EngineEvents : typisiert durch
    EngineEvents ..> RuntimeError
    CommandResult ..> RuntimeError

    rafClock ..|> Clock
    Clock ..> Runtime : runLoop ruft tick

    Actor ..> ContentIndex : sceneActors
    Actor ..> WorldState : Sichtbarkeit
    BuiltRoom ..> Actor : buildRoomSvg
    BuiltRoom ..> Runtime : bindRoom, Klick wird walkTo

    Game ..> Runtime : useRuntime
    Game ..> BuiltRoom : baut
    Game --> RoomView
    Game --> ErrorRoom
    RoomView ..> BuiltRoom
    Component <|-- RoomBoundary
    RoomBoundary --> ErrorRoom : bei Ausnahme

    EngineTestHandle --> Runtime : window.__engine
```
