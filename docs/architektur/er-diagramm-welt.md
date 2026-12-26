# ER-Diagramm: Welt

Stand: `main` am 03.12.2026. Gegenstück: [ER-Diagramm: Ablauf und Spielstand](er-diagramm-ablauf.md). Begleitend: [Klassendiagramm: Inhaltsmodell](klassendiagramm-inhalte.md), [Klassendiagramm: Laufzeit](klassendiagramm-laufzeit.md), [Klassendiagramm: Darstellung und Adapter](klassendiagramm-darstellung.md).

Das Spiel hat keine Datenbank. Seine Daten sind die JSON- und SVG-Dateien unter `content/` und der Spielstand. Die beiden ER-Diagramme zeigen, welche Dinge es darin gibt, woran man sie erkennt und wie sie sich verweisen.

Anders als die Klassendiagramme zeigen sie das **Zielmodell** aus dem [Asset-Vertrag](asset-vertrag/README.md), nicht nur den heutigen Code:

| Stand | Entitäten |
|---|---|
| Zod-Schema in `src/engine/core/schema` | `GAME`, `ROOM` mit allem, was `room.json` enthält, `CHARACTER`, `ANIMATION`, `DIALOG` mit Knoten, Zeilen und Optionen, `CUTSCENE`, `EFFECT`, `CONDITION`, `ITEM`, `ITEM_COMBINATION`, `RECIPE`, `PROP`, `PROP_PLACEMENT` |
| nur Vertragsentwurf, noch ohne Schema | `WALKTHROUGH_STEP`, `STATE`, `INVENTORY_ENTRY` ([Lösungsweg und Zustand](asset-vertrag/ablauf.md)) |
| ohne eigene Datei | `FLAG` |

## Lesart

| Element | Bedeutung |
|---|---|
| `PK` | Schlüssel. Bei Dateien die ID aus dem Ordner- oder Dateinamen, bei eingebetteten Einträgen der Schlüssel des Eltern-Eintrags plus Name oder Listenposition |
| `FK` | Verweis über einen ID-String |
| `UK` | eindeutig, ohne Schlüssel zu sein |
| durchgezogene Linie | steht in derselben Datei wie der Eltern-Eintrag |
| gestrichelte Linie | Verweis per ID, meist über Dateigrenzen hinweg. Prüft der Content-Validator, soweit die Prüfung schon existiert (z. B. `content.ref-missing`, `dialog.node-unknown`) |

Die Entitätsnamen sind die englischen Typnamen aus dem Code. `ROOM_PART` und `MID_LAYER` verbinden `room.json` mit Gruppen im `room.svg`. Grafik ohne Spielbedeutung, etwa Figurteile mit `data-part`, fehlt.

**Flags** stehen in keiner Datei. Ein Flag entsteht, sobald ein Effekt `setFlag` es nennt. Trotzdem verbindet es Rätsel, Rezepte und Spielstand, deshalb steht es als eigene Entität im Diagramm. Die Engine setzt zusätzlich `item.<raum-id>.<gegenstand-id>.taken` beim Aufnehmen.

**Effekte und Bedingungen** stehen jeweils als eine Entität. Welche Felder die einzelnen Effekt-Typen haben, steht in [Aktionen](asset-vertrag/aktionen.md#effekte).

## Diagramm

Spiel, Räume, Figuren, Gegenstände, Props und Rezepte. Effekte, Dialoge, Flags und Spielstand zeigt das [zweite Diagramm](er-diagramm-ablauf.md).

```mermaid
erDiagram
    GAME {
        string title
        id startRoom FK
        id startSpawn FK
        id player FK
    }
    ROOM {
        id id PK
        string name
    }
    SPAWN {
        id room PK, FK
        id name PK
        Facing facing
    }
    MID_LAYER {
        id room PK, FK
        string group PK "layer-mid-*"
        number baseline
    }
    ROOM_PART {
        id room PK, FK
        id part PK "data-part im SVG"
    }
    ROOM_ANIMATION {
        id room PK, FK
        int index PK
        id part FK
    }
    HOTSPOT {
        id room PK, FK
        string svgId PK "hotspot-*"
        string name
        id exitRoom FK
        id exitSpawn FK
    }
    ITEM_PLACEMENT {
        id room PK, FK
        id item PK, FK "je Raum höchstens einmal"
    }
    CHARACTER_PLACEMENT {
        id room PK, FK
        int index PK
        id character FK
    }
    PROP_PLACEMENT {
        id room PK, FK
        int index PK "derselbe Prop darf mehrfach stehen"
        id prop FK
        boolean flip
    }
    CHARACTER {
        id id PK
        string name
        number height
        number speed
    }
    ANIMATION {
        id character PK, FK
        string name PK "idle, walk, talk"
    }
    ITEM {
        id id PK
        string name
        string description
        string type "alchemie, quest oder splitter"
        int maxCount "nur bei quest und splitter"
    }
    ITEM_COMBINATION {
        id item PK, FK "trägt den Eintrag"
        id partner PK, FK
    }
    PROP {
        id id PK "eindeutig über alle Kategorien"
        string category "Ordnername"
        string name
    }
    RECIPE {
        id id PK
        string name
        id result UK, FK "nur alchemie"
        string unlockedBy FK "Flag"
        string summary "Wirkung"
        int page UK "Seite im Buch"
    }

    GAME |o..|| ROOM : "startRoom"
    GAME |o..|| SPAWN : "startSpawn"
    GAME |o..|| CHARACTER : "player"
    ROOM ||--|{ SPAWN : "spawns"
    ROOM ||--o{ MID_LAYER : "layers"
    ROOM ||--o{ ROOM_PART : "parts"
    ROOM_PART ||--o{ ROOM_ANIMATION : "animations"
    ROOM ||--o{ HOTSPOT : "hotspots"
    HOTSPOT }o..o| ROOM : "exit.room"
    HOTSPOT }o..o| SPAWN : "exit.spawn"
    ROOM ||--o{ ITEM_PLACEMENT : "items"
    ITEM ||..o{ ITEM_PLACEMENT : "item"
    ROOM ||--o{ CHARACTER_PLACEMENT : "characters"
    CHARACTER ||..o{ CHARACTER_PLACEMENT : "character"
    ROOM ||--o{ PROP_PLACEMENT : "props"
    PROP ||..o{ PROP_PLACEMENT : "prop"
    CHARACTER ||--o{ ANIMATION : "animations.json"
    ITEM ||--o{ ITEM_COMBINATION : "combine"
    ITEM ||..o{ ITEM_COMBINATION : "Partner"
    ITEM ||..o| RECIPE : "result"
```

`ANIMATION` darf bis zur Figurenanimation (FA-E-12) ganz fehlen, danach sind `idle`, `walk` und `talk` Pflicht. Eine Kombination steht nur bei einem der beiden Gegenstände (`item.combine-duplicate`).

