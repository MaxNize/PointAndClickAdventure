# Asset-Vertrag: Lösungsweg und Zustand

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**.

## Lösungsweg

`content/walkthrough.json` beschreibt einen vollständigen Weg vom Start bis zum Ende mit semantischen Befehlen. Der Gate-Lauf spielt ihn ohne Browser ab (NF-V-02) und erzeugt daraus die Testzustände (FA-DEV-02).

| `do` | Felder |
|---|---|
| `interact` | `target`, `verb` |
| `exit` | `target` |
| `useItem` | `item`, `target` |
| `combine` | `a`, `b` |
| `craft` | `recipe` |
| `choose` | `option` (Options-ID, die der offene Dialog gerade anbietet, FA-E-19) |
| `walkTo` | `x`, `y` |
| `inspect` | `item` (Ansehen im Inventar) |
| `skip` | – (überspringt Sprechtext oder spult eine laufende Zwischensequenz vor) |

Jeder Schritt kann `"checkpoint": "<id>"` tragen. Nach diesem Schritt wird `content/states/<id>.json` erzeugt.

```json
{
  "schemaVersion": 1,
  "steps": [
    { "do": "interact", "target": "hotspot-kiste", "verb": "open", "checkpoint": "kiste-offen" },
    { "do": "exit", "target": "hotspot-tuer" }
  ]
}
```

| Prüfung | Fehlercode |
|---|---|
| Jeder Schritt ist im jeweiligen Zustand ausführbar | `walkthrough.step-invalid` |
| Nach dem letzten Schritt ist das Spiel beendet (`endGame`) | `walkthrough.unsolvable` |
| Checkpoint-IDs sind eindeutig | `walkthrough.checkpoint-duplicate` |

Der Abspieler `tools/content/demoPlay.mjs` spielt einen Lösungsweg ohne Browser gegen den Kern ab (FA-DEV-16), bisher für das Demo-Paket unter `demo/`. Er kennt `craft` und `checkpoint` noch nicht: `craft` lehnt er mit `walkthrough.step-invalid` ab, `checkpoint` ignoriert er. Zusätzliche Fehlercodes des Abspielers: `walkthrough.missing`, `walkthrough.invalid`, `walkthrough.content-invalid`, `walkthrough.step-stuck`.

## Zustand

Ein Format für Spielstand (NF-V-03, FA-E-21), Testzustände (FA-DEV-01, FA-DEV-02) und Export (FA-DEV-03).

| Feld | Typ |
|---|---|
| `schemaVersion` | `1` |
| `room` | Raum-ID |
| `player` | `{ x, y, facing }` |
| `inventory` | Liste `{ item, count }`, Reihenfolge wie im Inventar |
| `flags` | Liste gesetzter Flags |

Zwei Regeln halten das Format klein:

- Gespeichert wird nur im Ruhezustand, also nicht während eines Skripts (`runtime.busy`), eines Dialogs, einer Zwischensequenz, einer Laufbewegung oder mit vorgemerkter Aktion (Anlaufweg). Ein Versuch liefert `save.busy`.
- Nebenfiguren stehen nach dem Laden an ihrer Platzierung aus der Raumdefinition. Dauerhafte Änderungen laufen über Flags und `visibleIf`. Bewegt oder dreht ein Effekt eine Nebenfigur (`walkTo`, `face`, FA-E-20), gilt ihre neue Pose nur bis zum nächsten Betreten eines Raums und steht nicht in diesem Format.

**Speichern (FA-E-21):** Der Befehl `save` (Knopf „Speichern“ in `render/SaveControls/`) schreibt den Zustand in diesem Format als JSON-Text in den einen Speicherplatz, den Port `SaveStore`. Im Browser ist das `localStorage` unter dem Schlüssel `point-and-click-adventure.spielstand` (`adapters/localStorageSave.ts`). Das Zod-Schema steht in `core/schema/state.ts`. Das Inventar steht in der Reihenfolge, in der die Gegenstände ins Inventar kamen, die Flags sortiert. Ein abgelehnter Versuch (`save.busy`) bricht einen Anlaufweg nicht ab, der alte Spielstand bleibt. Vor dem Schreiben prüft der Kern den Stand mit den Prüfungen unten (`core/save/checkState.ts`). Würde das Laden ihn ablehnen, z. B. im Fehlerraum eines ungültigen Raums, kommt dessen Code (`state.ref-missing` usw.) und der alte Spielstand bleibt. Scheitert das Schreiben, kommt `save.failed`. Nach dem Spielende lehnt der Kern `save` wie jeden Befehl mit `game.ended` ab.

**Laden (NF-V-03):** Der Befehl `load` (Knopf „Laden“) liest den Speicherplatz, auch nach dem Neuladen der Seite. Er gilt wie `save` nur im Ruhezustand, sonst `load.busy`. Der Kern prüft erst alles (JSON, Schema, die Prüfungen unten, erneut, weil sich der Inhalt geändert haben kann) und übernimmt dann Raum, Spielfigur, Flags und Inventar in der gespeicherten Reihenfolge. Flags und Inventar ersetzen den bisherigen Stand, sie werden nicht zusammengeführt. Ein abgelehnter Spielstand ändert nichts. Flüchtiges endet wie beim Raumwechsel: kein Weg, niemand spricht, Nebenfiguren an ihrer Platzierung. `onEnter` läuft nicht, sonst wiche der Zustand vom gespeicherten ab. Der Kern meldet `flagChanged` und `inventoryChanged` je Wechsel (beim Inventar auch einen Platzwechsel) und zuletzt `roomEntered`. Wie beim Raumwechsel kommt kein `partVisibilityChanged`: Die Darstellung baut den Raum bei `roomEntered` nach dem Zustand neu auf. Ohne Spielstand kommt `load.missing`, ist der Speicher nicht lesbar `load.failed`, nach dem Spielende `game.ended`.

„Beendet“ (nach `endGame`, FA-E-22) und der offene Dialog (`state.dialog`, FA-E-19) sind keine Felder dieses Formats. Die Laufzeit hält sie nur im Spielzustand. Ist ein Dialog offen, gilt kein Ruhezustand.

Zustand nach dem Checkpoint `kiste-offen` aus dem Lösungsweg oben:

```json
{
  "schemaVersion": 1,
  "room": "testraum",
  "player": { "x": 600, "y": 800, "facing": "back" },
  "inventory": [{ "item": "wuerfel", "count": 1 }],
  "flags": ["kiste-offen"]
}
```

| Prüfung | Fehlercode |
|---|---|
| Text ist gültiges JSON | `state.json-invalid` |
| Zustand besteht das Schema (`core/schema/state.ts`) | `state.schema` |
| Alle IDs im Zustand existieren (Raum, Gegenstände) | `state.ref-missing` |
| Keine Anzahl über der Höchstmenge eines Questgegenstands | `state.quest-limit` |
| Spielfigur steht in der begehbaren Fläche | `state.player-outside-walkable` |
| Unbekannte Zustands-ID bei `?state=` | `state.unknown` |

