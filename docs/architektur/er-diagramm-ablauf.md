# ER-Diagramm: Ablauf und Spielstand

Stand: `main` am 03.12.2026. Gegenstück: [ER-Diagramm: Welt](er-diagramm-welt.md), dort stehen auch Lesart, Stand der Entitäten und die Rolle der Flags.

Effekte, Bedingungen, Dialoge, Zwischensequenzen, Lösungsweg und Zustand. Entitäten aus der Welt (`ROOM`, `HOTSPOT`, `CHARACTER`, `ITEM` usw.) stehen hier ohne Attribute.

```mermaid
erDiagram
    FLAG {
        string name PK "z. B. kiste-offen"
    }
    EFFECT {
        string type "say, setFlag, if und weitere"
        id ref FK "je nach type"
    }
    CONDITION {
        string kind "flag, hasItem, not, all, any, atLeast"
        string ref FK
    }
    DIALOG {
        id id PK
        id start FK
    }
    DIALOG_NODE {
        id dialog PK, FK
        id node PK
    }
    DIALOG_LINE {
        id dialog PK, FK
        id node PK, FK
        int index PK
        id speaker FK "Figur oder player"
    }
    DIALOG_OPTION {
        id dialog PK, FK
        id node PK, FK
        id option PK
        id next FK "oder end"
    }
    CUTSCENE {
        id id PK
    }
    WALKTHROUGH_STEP {
        int index PK
        string do "interact, exit, craft und weitere"
        id checkpoint UK, FK
    }
    STATE {
        id id PK "Checkpoint oder Spielstand"
        id room FK
        Facing facing
    }
    INVENTORY_ENTRY {
        id state PK, FK
        id item PK, FK
        int count
    }

    ROOM ||--o{ EFFECT : "onEnter"
    HOTSPOT ||--|{ EFFECT : "verbs, useItem, exit.else"
    CHARACTER_PLACEMENT ||--|{ EFFECT : "verbs, give"
    ITEM_COMBINATION ||--|{ EFFECT : "Ergebnis"
    DIALOG_NODE ||--o{ EFFECT : "effects"
    DIALOG_OPTION ||--o{ EFFECT : "effects"
    CUTSCENE ||--|{ EFFECT : "steps"
    EFFECT |o--o{ EFFECT : "if: then, else"
    EFFECT |o--o| CONDITION : "if.cond"
    HOTSPOT |o--o| CONDITION : "visibleIf, exit.if"
    DIALOG_OPTION |o--o| CONDITION : "if, lockedIf"
    CONDITION |o--o{ CONDITION : "not, all, any, atLeast"

    EFFECT }o..o| FLAG : "setFlag, clearFlag"
    CONDITION }o..o| FLAG : "flag"
    RECIPE }o..|| FLAG : "unlockedBy"
    EFFECT }o..o| ITEM : "addItem, removeItem, pickUp"
    CONDITION }o..o| ITEM : "hasItem"
    EFFECT }o..o| ROOM : "changeRoom"
    EFFECT }o..o| CHARACTER : "speaker, character"
    EFFECT }o..o| DIALOG : "startDialog"
    EFFECT }o..o| CUTSCENE : "startCutscene"

    DIALOG ||--|{ DIALOG_NODE : "nodes"
    DIALOG |o..|| DIALOG_NODE : "start"
    DIALOG_NODE ||--|{ DIALOG_LINE : "lines"
    DIALOG_NODE ||--o{ DIALOG_OPTION : "options"
    DIALOG_OPTION }o..o| DIALOG_NODE : "next"
    DIALOG_LINE }o..o| CHARACTER : "speaker"

    WALKTHROUGH_STEP |o..o| STATE : "checkpoint"
    WALKTHROUGH_STEP }o..o| HOTSPOT : "target"
    WALKTHROUGH_STEP }o..o| RECIPE : "craft"
    STATE }o..|| ROOM : "room"
    STATE ||--o{ INVENTORY_ENTRY : "inventory"
    INVENTORY_ENTRY }o..|| ITEM : "item"
    STATE }o..o{ FLAG : "flags"
```

Auch `ITEM_PLACEMENT` (`verbs`) und `ROOM_PART` (`visibleIf`) haben Effekte oder Bedingungen. Sie fehlen im Bild, damit es lesbar bleibt. `target` im Lösungsweg kann auch eine platzierte Figur oder ein platzierter Gegenstand sein.

`STATE` folgt dem Format aus dem Vertrag: Das Inventar ist eine Liste `{ item, count }` in Anzeigereihenfolge, die Spielfigur steht mit `x`, `y` und `facing` darin. Das Zod-Schema dazu steht in `core/schema/state.ts`. Der `StateSnapshot` des DEV-Testzugangs hält das Inventar dagegen als Objekt. Testzustände unter `content/states/` entstehen aus Checkpoints des Lösungswegs (FA-DEV-02), Spielstände aus `save` (FA-E-21), `load` stellt sie wieder her (NF-V-03).
