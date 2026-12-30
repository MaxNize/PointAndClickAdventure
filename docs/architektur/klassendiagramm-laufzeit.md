# Klassendiagramm: Laufzeit

Stand: `main` am 04.12.2026 mit FA-E-17 und FA-E-18, dazu FA-G-07 und FA-G-09 (Höchstmenge, `pickUp`) sowie FA-E-05 und FA-E-06 (`interact`, Anlaufweg) FA-E-16 (`changeRoom`, `onEnter`, `exit`), FA-E-19 (`choose`, offener Dialog) sowie FA-E-14 und FA-E-15 (`useItem`, `combine`, `inspect`) FA-E-21 (`save`) und NF-V-03 (`load`). Effekt-Läufer, Handler und `World` stehen im [Klassendiagramm: Effekte](klassendiagramm-effekte.md), Zeitgeber, Szene und React-Komponenten stehen im [Klassendiagramm: Darstellung und Adapter](klassendiagramm-darstellung.md). Markierungen und Pfeile wie im [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md), dazu:

| Markierung | Bedeutung |
|---|---|
| `<<nur DEV>>` | nur im Entwicklungs-Build (`window.__engine`) |
| `..\|>` | erfüllt den Typ strukturell, ohne `implements` |

`createRuntime`, `createEventBus`, `createWorld`, `createEffectRunner`, `createApproach` und `loadContent` sind Fabrikfunktionen, keine Konstruktoren. Das Diagramm zeigt nur den heutigen Stand: `walkTo`, `skip`, `interact`, `exit`, `choose`, `useItem`, `combine`, `inspect`, `save` und `load` sind die einzigen Befehle, `EngineEvents` nennt alle heutigen Ereignisse, `Clock` und `SaveStore` (im Diagramm der Darstellung) sind die einzigen Ports. Die übrigen Befehle, Ereignisse und den Port `ContentSource` beschreibt das [Engine-Konzept](engine-konzept.md) als Ziel.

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
        approaching: boolean
        dispatch(command) CommandResult
        tick(dtMs)
        start()
        runEffects(effects)
        setFlag(flag, on?)
        startCutsceneAt(cutscene, step) CommandResult, aus startAt.ts
        startDialogAt(dialog, node?) CommandResult, starts, aus startAt.ts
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
        dialog?: OpenDialog
        figures: Map Akteur zu FigureState
        animating: Map Akteur zu Animation
        cutscenes: string[]
        clocks: Map Sanduhr zu ClockRun, flüchtig
        board?: OpenBoard, flüchtig (FA-E-68)
        timing?: OpenTiming, flüchtig (FA-E-63)
        spotted?: Schrittrunde, flüchtig (FA-E-71)
    }
    class clocks {
        <<Funktion>>
        core/runtime/clocks.ts, Zeit und Ablauf der Sanduhren (FA-E-65)
    }
    class watch {
        <<Funktion>>
        core/runtime/watch.ts, Entdecken in der Schrittrunde (FA-E-71)
    }
    class OpenDialog {
        <<type>>
        dialog: string
        node: string
        options: DialogChoice[] mit id, text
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
    class SavedState {
        <<Zod>>
        schemaVersion: 1
        room: string
        player: x, y, facing
        inventory: Liste item, count
        flags: string[]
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
        crafted: recipe, item (FA-G-01)
        partVisibilityChanged
        say: SpeechLine
        sayEnded, gameEnded
        dialogOpened, dialogOptions, dialogClosed
        cutsceneStarted, cutsceneEnded mit skipped
        approachDropped, bookOpened, pageTurned, bookClosed
        boardOpened, boardClosed, timingOpened, timingJudged, timingClosed
        startedAt: start (FA-DEV-13, FA-DEV-14)
        error: RuntimeError
    }
    class Command {
        <<Zod>>
        type: walkTo, skip, interact, exit, choose, useItem, combine, inspect, craft, read, turnPage, closeBook, place, turnPiece, confirmBoard, closeBoard, hit, call, flame, drop, leaveTiming, calmTiming, recueTiming, save, load
        point: Point, bei interact target und verb, bei exit target, bei choose option
        useItem item und target, combine a ≠ b, inspect item, craft recipe
    }
    class InventoryCommands {
        <<Modul core/interaction/items>>
        Befehle useItem, combine, inspect
        Menüs inventoryMenu, itemPicks, heldClickCommand
    }
    class InteractionTarget {
        <<type>>
        id, kind, name, walkTo, facing?, lookFromAfar?, verbs, exit
        itemEffects?: useItem am Hotspot, give an der Figur
    }
    class CommandContext {
        <<type>>
        content, state, effects: skip
        busy, approach, runEffects(effects), halt()
        saveStore: SaveStore, events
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
        save() CommandResult, load() CommandResult
        getRecording() Recording
    }

    Runtime *-- GameState
    Runtime ..> clocks : am Ende von tick
    Runtime ..> watch : nach jeder Bewegung und Änderung
    Runtime *-- EventBus
    Runtime ..> ContentIndex : createRuntime liest
    Runtime ..> Command : dispatch prüft
    Runtime ..> CommandContext : je Befehl
    CommandContext ..> ALLOWED_WHILE_BUSY : busy, sonst command.busy, Liste skip, choose, Befehle an Buch, Brett und Zeitspiel
    CommandContext ..> SavedState : save prüft Ruhezustand (sonst save.busy) und Inhalt (checkSavedState, state.*), schreibt in saveStore
    GameState ..> SavedState : toSavedState, Inventar in Inventar-Reihenfolge
    CommandContext ..> SavedState : load im Ruhezustand, sonst load.busy, prüft (state.*), übernimmt, meldet zuletzt roomEntered
    Runtime *-- Approach : arrive im tick, cancel bei roomEntered und gameEnded
    CommandContext o-- Approach : interact, cancel je Befehl außer skip, choose, save und load
    CommandContext ..> InventoryCommands : useItem über Approach, combine und inspect sofort
    InventoryCommands ..> InteractionTarget : findTarget, Eintrag oder Standardtext
    Runtime ..> CommandResult
    Runtime *-- World : einziger Weg für Flags und Inventar
    Runtime *-- EffectRunner : runEffects, tick, skip über dispatch
    GameState *-- SpeechLine : laufender Sprechtext
    GameState *-- OpenDialog : offener Dialog, flüchtig, kein Ruhezustand
    CommandContext ..> OpenDialog : choose (chooseOption), sonst command.no-dialog, command.option-unknown oder command.option-locked
    EngineEvents ..> OpenDialog : dialogOptions meldet options
    EngineEvents ..> SpeechLine
    GameState *-- PlayerState : player
    GameState *-- PlayerState : figures, Nebenfiguren nach walkTo/face, flüchtig, leer nach roomEntered (FA-E-20)
    GameState ..|> WorldState : erfüllt strukturell
    GameState ..> StateSnapshot : snapshotState
    EventBus ..> EngineEvents : typisiert durch
    EngineEvents ..> RuntimeError
    CommandResult ..> RuntimeError

    EngineTestHandle --> Runtime : window.__engine
```
