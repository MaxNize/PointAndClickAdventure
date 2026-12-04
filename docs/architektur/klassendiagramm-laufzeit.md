# Klassendiagramm: Laufzeit

Stand: `main` am 04.12.2026 mit FA-E-17 und FA-E-18, dazu FA-G-07 und FA-G-09 (Höchstmenge, `pickUp`) sowie FA-E-05 und FA-E-06 (`interact`, Anlaufweg) und FA-E-16 (`changeRoom`, `onEnter`, `exit`). Zeitgeber, Szene und React-Komponenten stehen im [Klassendiagramm: Darstellung und Adapter](klassendiagramm-darstellung.md). Markierungen und Pfeile wie im [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md), dazu:

| Markierung | Bedeutung |
|---|---|
| `<<nur DEV>>` | nur im Entwicklungs-Build (`window.__engine`) |
| `..\|>` | erfüllt den Typ strukturell, ohne `implements` |

`createRuntime`, `createEventBus`, `createWorld`, `createEffectRunner`, `createApproach` und `loadContent` sind Fabrikfunktionen, keine Konstruktoren. Das Diagramm zeigt nur den heutigen Stand: `walkTo`, `skip` und `interact` sind die einzigen Befehle, `EngineEvents` nennt alle heutigen Ereignisse, `Clock` (im Diagramm der Darstellung) ist der einzige Port. Die übrigen Befehle, Ereignisse und die Ports `ContentSource` und `SaveStore` beschreibt das [Engine-Konzept](engine-konzept.md) als Ziel.

Reine Funktionsmodule wie Wegsuche, Geometrie, SVG-Prüfungen, Validator und Keyframe-Player haben kaum eigene Typen und fehlen deshalb.

```mermaid
classDiagram
    direction TB

    class Runtime {
        <<type>>
        state: GameState
        events: EventBus~EngineEvents~
        content: ContentIndex
        busy: boolean
        dispatch(command) CommandResult
        tick(dtMs)
        start()
        runEffects(effects)
        setFlag(flag, on?)
        speak(actor, durationMs)
        replaceContent(content, loadErrors?)
    }
    class GameState {
        <<type>>
        room: string
        flags: Set~string~
        inventory: Map
        speaking: Map
        speech?: SpeechLine, ended: boolean
    }
    class SpeechLine {
        <<type>>
        actor: string
        character: string
        text: string
        durationMs: number
        textColor: string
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
        partVisibilityChanged
        say: SpeechLine
        sayEnded, gameEnded
        error: RuntimeError
    }
    class World {
        <<type>>
        setFlag(flag, on?)
        addItem(item) lehnt über maxCount ab
        removeItem(item)
    }
    class MaxCountOf {
        <<Funktion>>
        call(item) number oder undefined
    }
    class EffectRunner {
        <<type>>
        busy: boolean
        run(effects)
        tick(dtMs)
        skip()
    }
    class Blocker {
        <<type>>
        advance(dtMs) number
        skip?()
    }
    class EffectHandlers {
        <<Registry>>
        if, setFlag, clearFlag, addItem, removeItem, pickUp, wait, say, endGame, changeRoom
    }
    class changeRoom {
        <<Handler>>
        core/effects/room/changeRoom.ts
        onEnterOf(content, room)$
    }
    class pickUp {
        <<Handler>>
        core/effects/items/pickUp.ts
    }
    class Command {
        <<Zod>>
        type: walkTo, skip, interact oder exit
        point: Point, bei interact target und verb, bei exit target
    }
    class CommandContext {
        <<type>>
        content, state, effects: skip
        busy, approach, runEffects(effects)
    }
    class Approach {
        <<type>>
        pending: boolean
        start(goal, then), cancel(), arrive()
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
    class ContentIndex {
        <<type>>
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
    Runtime ..> CommandContext : je Befehl
    CommandContext ..> ALLOWED_WHILE_BUSY : busy, sonst command.busy, Liste skip, mit FA-E-19 choose
    Runtime *-- Approach : arrive im tick, cancel bei roomEntered und gameEnded
    CommandContext o-- Approach : interact, cancel je Befehl
    Runtime ..> CommandResult
    Runtime *-- World : einziger Weg für Flags und Inventar
    Runtime *-- EffectRunner : runEffects, tick, skip über dispatch
    EffectRunner ..> EffectHandlers : ein Handler je Effekt-Typ
    EffectHandlers ..> World
    EffectHandlers *-- pickUp
    EffectHandlers *-- changeRoom
    changeRoom ..> GameState : room, Spawn, roomEntered, danach onEnter
    pickUp ..> World : addItem, danach taken-Flag
    World ..> MaxCountOf : Höchstmenge (FA-G-07)
    Runtime ..> MaxCountOf : maxCount aus aktuellem Inhalt
    EffectRunner o-- Blocker : höchstens einer wartet, skip beendet ihn
    EffectHandlers ..> Blocker : say startet eine Uhr
    GameState *-- SpeechLine : laufender Sprechtext
    EngineEvents ..> SpeechLine
    GameState *-- PlayerState : player
    GameState ..|> WorldState : erfüllt strukturell
    GameState ..> StateSnapshot : snapshotState
    EventBus ..> EngineEvents : typisiert durch
    EngineEvents ..> RuntimeError
    CommandResult ..> RuntimeError

    EngineTestHandle --> Runtime : window.__engine
```
