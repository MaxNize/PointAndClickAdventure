# Klassendiagramm: Inhaltsmodell

Stand: `main` am 03.12.2026. Gegenstück: [Klassendiagramm: Laufzeit](klassendiagramm-laufzeit.md), [Klassendiagramm: Darstellung und Adapter](klassendiagramm-darstellung.md). Als Datenmodell mit Zielstand: [ER-Diagramm](er-diagramm-welt.md).

Der Code ist funktionales TypeScript. Bis auf die Error-Boundary `RoomBoundary` gibt es keine Klassen, nur Typen und Funktionen. Die Diagramme zeigen deshalb ein Typmodell in Klassendiagramm-Notation:

| Markierung | Bedeutung |
|---|---|
| `<<Zod>>` | Typ aus einem Zod-Schema in `src/engine/core/schema` (`z.infer`) |
| `<<type>>` | handgeschriebener TypeScript-Typ |
| `<<union>>` | Vereinigung mehrerer Typen |
| durchgezogene Raute | enthält |
| gestrichelter Pfeil „per ID“ | Verweis über einen ID-String, meist über Dateigrenzen hinweg |

Das Diagramm zeigt nur, was im Code steht. Die 14 einfachen Effekt-Typen (`say`, `setFlag`, `walkTo` usw.) stehen zusammengefasst als `Effect`. Das Format der Dateien regelt der [Asset-Vertrag](asset-vertrag/README.md).

`loadContent` in `src/engine/core/content/load.ts` baut aus den Dateien unter `content/` den `ContentIndex`.

```mermaid
classDiagram
    direction LR

    class ContentIndex {
        <<type>>
    }
    class Game {
        <<Zod>>
        title: string
        startRoom: id
        startSpawn: id
        player: id
        defaults
        text
    }
    class RoomEntry {
        <<type>>
        svg: string
        file: string
    }
    class Room {
        <<Zod>>
        id: id
        name: string
        walkable
        depth
        spawns
        layers
        parts
        onEnter: Effect[]
    }
    class Hotspot {
        <<Zod>>
        name: string
        walkTo: Position
        facing: Facing
        lookFromAfar: boolean
        exit
        verbs
        useItem
    }
    class CharacterPlacement {
        <<Zod>>
        character: id
        x, y: number
        facing: Facing
        rest
        lookFromAfar: boolean
        verbs
        give
    }
    class ItemPlacement {
        <<Zod>>
        item: id
        x, y: number
        lookFromAfar: boolean
        verbs
    }
    class RoomAnimation {
        <<Zod>>
        part: id
        duration: number
        delay: number
    }
    class CharacterEntry {
        <<type>>
        svg: string
        file: string
    }
    class Character {
        <<Zod>>
        id: id
        name: string
        unknown: Ersatzname bis until
        height, speed: number
        textColor: string
        pivots
    }
    class Animation {
        <<Zod>>
        loop: boolean
        duration: number
        views
    }
    class Keyframe {
        <<Zod>>
        t: number
        rotate: number
        x, y: number
        scale: number
        opacity: number
        ease
    }
    class ItemEntry {
        <<type>>
        worldSvg: string
        iconSvg: string
        file: string
    }
    class Item {
        <<Zod>>
        id: id
        name: string
        description: string
        type: alchemie, quest oder splitter
        maxCount: number
        combine
    }
    class Dialog {
        <<Zod>>
        id: id
        start: id
    }
    class DialogNode {
        <<Zod>>
        lines
    }
    class Cutscene {
        <<Zod>>
        id: id
    }
    class Effect {
        <<union>>
        type: string
    }
    class IfEffect {
        <<type>>
    }
    class Condition {
        <<union>>
    }

    ContentIndex "1" *-- "0..1" Game
    ContentIndex "1" *-- "*" RoomEntry : rooms
    ContentIndex "1" *-- "*" CharacterEntry : characters
    ContentIndex "1" *-- "*" ItemEntry : items
    ContentIndex "1" *-- "*" Dialog : dialogs
    ContentIndex "1" *-- "*" Cutscene : cutscenes
    ContentIndex "1" *-- "*" PropEntry : props
    PropEntry *-- Prop : def, svg, category
    ContentIndex "1" *-- "*" Recipe : recipes, je mit file
    RoomEntry *-- Room : def
    Room *-- "*" Hotspot : hotspots
    Room *-- "*" CharacterPlacement : characters
    Room *-- "*" ItemPlacement : items
    Room *-- "*" PropPlacement : props, mit flip und visibleIf
    Room *-- "*" RoomAnimation : animations
    RoomAnimation *-- "1..*" Keyframe

    CharacterEntry *-- Character : def
    CharacterEntry *-- "*" Animation : animations
    Animation *-- "*" Keyframe : tracks je Ansicht
    ItemEntry *-- Item : def
    Item *-- "*" Effect : combine
    Item ..> ItemEntry : combine-Schlüssel per ID

    Dialog *-- "*" DialogNode : nodes
    DialogNode *-- "*" Effect : effects
    DialogNode --> Condition : options mit if und lockedIf
    Cutscene *-- "1..*" Effect : steps
    Hotspot *-- "*" Effect : verbs
    Hotspot --> Condition : visibleIf

    Effect <|-- IfEffect
    IfEffect *-- "*" Effect : then, else
    IfEffect --> Condition : cond
    Condition *-- "*" Condition : not, all, any, atLeast
    Game ..> RoomEntry : startRoom per ID
    Game ..> CharacterEntry : player per ID
    Hotspot ..> RoomEntry : exit.room per ID
    CharacterPlacement ..> CharacterEntry : per ID
    ItemPlacement ..> ItemEntry : per ID
    Recipe ..> ItemEntry : result per ID
    PropPlacement ..> PropEntry : per ID
    Effect ..> Dialog : startDialog per ID
    Effect ..> Cutscene : startCutscene per ID
    <<type>> PropEntry
    <<Zod>> Prop
    <<Zod>> Recipe
    <<Zod>> PropPlacement
```
