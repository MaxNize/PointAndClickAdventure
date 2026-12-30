# Klassendiagramm: Effekte

Stand: `main` am 04.12.2026 mit FA-E-20 (Zwischensequenz). Fortsetzung des [Klassendiagramms: Laufzeit](klassendiagramm-laufzeit.md): Effekt-Läufer, wartende Effekte, Handler je Effekt-Typ und der eine Weg für Flags und Inventar (`core/effects/`, `core/state/world.ts`, `core/speech/`, `core/dialog/`, `core/effects/figures/`, `core/effects/cutscene/`). Markierungen und Pfeile wie im [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md).

`Runtime` und `GameState` stehen hier nur als Anker, ihre Felder zeigt das Diagramm der Laufzeit. Wie Effektlisten ablaufen, beschreibt der [Asset-Vertrag: Aktionen](asset-vertrag/aktionen.md#ablauf-zur-laufzeit). Neue Handler kommen in die Registry und, wenn sie eine eigene Datei haben, als Klasse dazu.

```mermaid
classDiagram
    direction TB

    class Runtime {
        <<type>>
    }
    class GameState {
        <<type>>
    }
    class SpeechLine {
        <<type>>
        actor: string
        character: string
        text: string
        durationMs: number
        textColor: string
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
        runTask(task) z. B. Sequenz ab Schritt
        tick(dtMs) übrige Zeit oder undefined
        skip(line) mit line nur der Satz
        fastForward() Vorspulen
    }
    class Blocker {
        <<type>>
        advance(dtMs) number
        skip?(line)
        finish?() Endergebnis beim Vorspulen
    }
    class EffectHandlers {
        <<Registry>>
        if, setFlag, clearFlag, addItem, removeItem, pickUp, wait, say, endGame, changeRoom, startDialog
        walkTo, face, playAnimation, startCutscene, startClock, stopClock
        Handler(ctx, effect, spawn)
    }
    class figures {
        <<Handler>>
        core/effects/figures/: walkTo, face, playAnimation
        resolveFigure, moveFigures, finishWalk
    }
    class startCutscene {
        <<Handler>>
        core/effects/cutscene/cutscene.ts
        playCutscene, clickSkips
        cutsceneAt, cutsceneStartError (FA-DEV-14)
    }
    class board {
        <<Modul>>
        core/board/board.ts: openBoard, resetBoard (FA-E-68)
        core/board/rules.ts: place, turn, judge, keepPrefix
    }
    class epilog {
        <<Handler>>
        core/epilogs/epilog.ts: startEpilog, readEpilog, shutEpilog (FA-E-79)
    }
    class timing {
        <<Modul>>
        core/timing/startTiming.ts: startTiming (FA-E-63, FA-E-64, FA-E-66)
        core/timing/session.ts: Ablauf, calm, recue, leave
        core/timing/kinds.ts: was je Art anders ist
        core/timing/beat.ts, call.ts, heat.ts, brew.ts: Regeln
    }
    class round {
        <<Handler>>
        core/effects/round/round.ts: startTask, stepRound, resetRound (FA-E-71)
        core/effects/round/walkAll.ts: alle Figuren gehen zugleich
        core/rounds/: openWalk, stepWalk, openPost, stepPost, spots
    }
    class clock {
        <<Handler>>
        core/effects/clock/clock.ts: startClock, stopClock (FA-E-65)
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
    class startDialog {
        <<Handler>>
        core/dialog/startDialog.ts
        startDialogAt, dialogAt, dialogStartError (FA-DEV-13)
    }
    class DialogSession {
        <<Blocker>>
        core/dialog/session.ts, openDialog
        innerer EffectRunner
        choose(option) über chooseOption
    }

    Runtime *-- World : einziger Weg für Flags und Inventar
    Runtime *-- EffectRunner : runEffects, tick, skip über dispatch
    EffectRunner ..> EffectHandlers : ein Handler je Effekt-Typ
    EffectHandlers ..> World
    EffectHandlers *-- pickUp
    EffectHandlers *-- changeRoom
    EffectHandlers *-- startDialog
    EffectHandlers *-- figures
    EffectHandlers *-- startCutscene
    EffectHandlers *-- clock
    EffectHandlers *-- board
    EffectHandlers *-- round
    EffectHandlers *-- epilog
    EffectHandlers *-- timing
    figures ..> GameState : player, figures, animating, actorMoved
    figures ..> Blocker : walkTo bis Ankunft, playAnimation eine duration
    startCutscene ..|> Blocker : skip und finish spulen den inneren Läufer vor
    startCutscene *-- EffectRunner : innerer Läufer über spawn, state.cutscenes
    startDialog ..> DialogSession : wartet bis Dialogende, endet er sofort, kein Warten
    DialogSession ..|> Blocker : skip überspringt nur die laufende Zeile
    DialogSession *-- EffectRunner : über spawn, Zeilen als say, Effekte von Knoten und Option, finish bis zur Auswahl
    DialogSession ..> GameState : state.dialog, schließt bei roomEntered und endGame
    changeRoom ..> GameState : room, Spawn, roomEntered, danach onEnter
    clock ..> GameState : state.clocks und Flags der Uhr
    board ..> GameState : state.board und Flags des Bretts
    epilog ..> GameState : state.epilog
    epilog ..> Blocker : wartet auf skip, mit line ein Bild weiter, danach die Effekte after
    timing ..> GameState : state.timing und Flags des Zeitspiels
    timing ..> Blocker : startTiming, bis es zu ist und solved fertig
    round ..> World : Flags der Runde, neue vor alten
    round ..> Blocker : stepRound bis alle Figuren da sind
    pickUp ..> World : addItem, danach taken-Flag
    World ..> MaxCountOf : Höchstmenge (FA-G-07)
    Runtime ..> MaxCountOf : maxCount aus aktuellem Inhalt
    EffectRunner o-- Blocker : höchstens einer wartet, skip reicht an ihn weiter
    EffectHandlers ..> Blocker : say startet eine Uhr
    GameState *-- SpeechLine : laufender Sprechtext
```
