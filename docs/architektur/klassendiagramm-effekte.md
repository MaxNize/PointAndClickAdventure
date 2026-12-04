# Klassendiagramm: Effekte

Stand: `main` am 04.12.2026. Fortsetzung des [Klassendiagramms: Laufzeit](klassendiagramm-laufzeit.md): Effekt-Läufer, wartende Effekte, Handler je Effekt-Typ und der eine Weg für Flags und Inventar (`core/effects/`, `core/state/world.ts`, `core/speech/`). Markierungen und Pfeile wie im [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md).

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
```
