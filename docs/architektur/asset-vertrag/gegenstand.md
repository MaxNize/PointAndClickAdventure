# Asset-Vertrag: Gegenstand und Rezept

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**.

## Gegenstand

Ein Ordner je Gegenstand. Begriffe und Anforderungen: [Gegenstände](../../creative/story/game/gegenstaende.md) (FA-G-01 bis FA-G-08). Der Validator prüft `item.json` mit dem Zod-Schema [`item.ts`](../../../src/engine/core/schema/item.ts) und die Regeln unten (FA-G-11). Ohne gültige `item.json` gibt es den Gegenstand nicht, auch wenn `world.svg` vorhanden ist.

| Datei | Inhalt |
|---|---|
| `item.json` | siehe Tabelle unten |
| `world.svg` | Darstellung im Raum mit genau einem `data-part="anchor"` (Fehler `item.anchor-missing`). Gezeichnet in Raumeinheiten bei Skalierung 1. Entfällt bei Gegenständen, die nie im Raum liegen (z. B. nur herstellbare Alchemiegegenstände). |
| `icon.svg` | Inventar-Icon, viewBox `0 0 128 128`. Pflicht für jeden Gegenstand, auch wenn er nie im Raum liegt (Fehler `item.icon-missing`). |

**Ordner nach Typ** (FA-G-12 bis FA-G-14): Ein Gegenstand liegt entweder flach unter `content/items/<id>/` oder im Typordner `content/items/quest/<id>/` bzw. `content/items/alchemie/<id>/`. Beide Formen gelten nebeneinander, `demo/` und die Testinhalte bleiben flach. Die Dateien im Ordner sind dieselben. Im Typordner muss `type` zum Ordnernamen passen (`item.type-folder-mismatch`). Der Ordner spiegelt `type`, er ersetzt das Feld nicht. Eine ID gibt es über alle drei Orte nur einmal (`item.id-duplicate`). Es gilt die erste Datei in alphabetischer Pfadreihenfolge, die doppelte wird nicht geladen. `quest` und `alchemie` sind direkt unter `items/` immer Typordner: Eine `item.json` direkt darin ist `content.unknown-file`. Als Gegenstands-ID sind diese beiden Namen nicht möglich, weder flach noch im Typordner (`content.unknown-file`). Verweise in Räumen, Dialogen, Effekten und Rezepten bleiben reine IDs ohne Pfad, ein Umzug zwischen flach und Typordner ändert keinen Verweis.

**item.json**

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id`, `name`, `description` | – | ja | `description` ist der Text bei „Ansehen“ |
| `type` | `alchemie`, `quest` oder `splitter` | ja | Alchemiegegenstand (herstellbar, unbegrenzt), Questgegenstand (nicht herstellbar, begrenzt) oder [Splitter](#splitter) |
| `maxCount` | ganze Zahl ≥ 1 | bei `quest` und `splitter` ja, bei `alchemie` verboten | Höchstmenge im Inventar (FA-G-07) |
| `combine` | Objekt `Gegenstand-ID → Effektliste` | nein | Erlaubte Kombinationen |
| `book` | Buch-ID | nein | [Lesbares Buch](buch.md): Das Menü im Inventar zeigt „Lesen“ (FA-E-78) |

**Kombinationen:** Eine Kombination steht nur bei einem der beiden Gegenstände. Die Engine findet sie in beiden Reihenfolgen (`combine(a, b)`, FA-E-15). Beide Gegenstände müssen im Inventar liegen und verschieden sein. Was mit ihnen passiert, legt die Effektliste fest. Steht dasselbe Paar bei beiden, meldet der Validator `item.combine-duplicate`. Jede nicht definierte Kombination lehnt die Engine ab: Alle Gegenstände bleiben unverändert, es erscheint `defaults.combine` (FA-G-04; Rückmeldung ist eine Annahme bis zur Antwort von Creative).

**Einsatzorte** sind die `useItem`-Einträge an Hotspots und die `give`-Einträge an Figuren. Ein Rätsel setzt dort ein Flag (FA-G-02), eine Information erscheint per `say` (FA-G-08). Ob ein Gegenstand beim Einsetzen verbraucht wird, legt jeder Einsatzort selbst mit `removeItem` fest. Ohne Eintrag erscheint `defaults.useItem` bzw. `defaults.give` (FA-E-14, [Aktionen](aktionen.md#ablauf-zur-laufzeit)). Platzierte Gegenstände sind keine Einsatzorte. Auf einer [Waage](waage.md) liegt er nur vorübergehend: `putOn` nimmt ihn aus dem Inventar, `takeOff` gibt ihn zurück (FA-E-67).

**Menge:** Das Inventar führt je Gegenstand eine Anzahl. `addItem` und `pickUp` erhöhen sie um 1. Bei einem Questgegenstand, der seine Höchstmenge erreicht hat, lehnt die Engine das ab (Ereignis `error` mit Code `inventory.quest-limit`), der Bestand bleibt bei `maxCount`, und der Raumgegenstand bleibt liegen. Jeder Erhalt läuft über `world.addItem` in `core/state/world.ts`, dort steht die Prüfung (FA-G-07). Annahme bis zur Antwort von Creative: Die Höchstmenge gilt für den aktuellen Bestand, nicht für alle je erhaltenen Exemplare.

**Inventar-Anzeige (FA-G-10):** Je Gegenstand mit Anzahl ≥ 1 ein Eintrag mit dem inline eingebetteten `icon.svg` (IDs mit Präfix `inventar-<gegenstand-id>--`), dem `name` als zugänglichem Text und der Anzahl ab 2. Die Einträge stehen in der Reihenfolge, in der die Gegenstände ins Inventar kamen.

```json
{
  "schemaVersion": 1,
  "id": "wuerfel",
  "name": "Würfel",
  "description": "Ein roter Würfel.",
  "type": "quest",
  "maxCount": 1,
  "combine": {
    "kugel": [{ "type": "removeItem", "item": "wuerfel" }, { "type": "removeItem", "item": "kugel" }, { "type": "addItem", "item": "kegel" }]
  }
}
```

| Prüfung | Fehlercode |
|---|---|
| `quest` oder `splitter` ohne `maxCount` | `item.quest-max-missing` |
| Höchstens ein Gegenstand mit `type: "splitter"` je Spiel (FA-G-16) | `item.splitter-duplicate` |
| Kein Eintrag in `combine` mit dem Splitter, weder bei ihm noch bei einem anderen Gegenstand (FA-G-16) | `item.splitter-combine` |
| `alchemie` mit `maxCount` | `item.alchemie-max-forbidden` |
| Ein Gegenstand, der in einem Raum platziert ist, hat `world.svg` | `item.world-missing` |
| Dasselbe Paar steht in `combine` bei beiden Gegenständen | `item.combine-duplicate` |
| Schlüssel und Effekte in `combine` verweisen auf vorhandene IDs | `content.ref-missing` |
| Jeder Gegenstand hat `icon.svg` | `item.icon-missing` |
| `icon.svg` hat die viewBox `0 0 128 128` | `svg.viewbox` |
| Im Typordner passt `type` zum Ordnernamen, flache Gegenstände sind ausgenommen (FA-G-13) | `item.type-folder-mismatch` |
| Eine Gegenstands-ID an höchstens einem der drei Orte (FA-G-14) | `item.id-duplicate` |

## Splitter

`type: "splitter"` ist die dritte Art (FA-G-16). Je Spiel gibt es höchstens einen solchen Gegenstand, mit `maxCount` und flach unter `content/items/<id>/`, einen Typordner hat er nicht. Er liegt wie jeder Gegenstand im Spielstand unter `inventory`, `hasItem`, `addItem`, `removeItem`, `useItem` und `give` gelten unverändert. Unterschiede:

- **Anzeige:** Seine Anzahl steht in einem eigenen Feld oben rechts, auch bei 1. Im Inventar erscheint er nicht. Ohne Splitter gibt es das Feld nicht.
- **Menü:** Rechtsklick auf das Feld zeigt „Ansehen“ und „Benutzen mit …“. „Kombinieren mit …“ fehlt, und bei anderen Gegenständen steht er dort nicht zur Wahl. Einträge unter `combine` mit einem Splitter erreicht also niemand, der Validator meldet sie (`item.splitter-combine`). Bei „Gegenstand benutzen …“ und „Geben …“ am Ziel steht er in der Liste.
- **Rezepte** erzeugen ihn nie (`recipe.result-quest`).

## Rezept

`content/recipes/<id>.json`, eine Datei je Rezept (FA-G-01, FA-G-03, FA-G-05, FA-G-06). Schema: [`recipe.ts`](../../../src/engine/core/schema/recipe.ts).

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `name` | Text, höchstens 24 Zeichen | ja | Überschrift der Buchseite |
| `result` | Gegenstands-ID | ja | Erzeugter Gegenstand, muss `type: "alchemie"` haben |
| `unlockedBy` | Flag | ja | Meilenstein, der das Rezept freischaltet |
| `ingredients` | 1 bis 4 Texte, je höchstens 28 Zeichen | ja | Zutaten, nur zur Anzeige |
| `summary` | Text, höchstens 80 Zeichen | ja | Wirkung in einem Satz (FA-G-15) |
| `page` | ganze Zahl von 1 bis 40 | ja | Feste Seite im Buch, je Seite ein Rezept. Neue Rezepte verschieben die alten so nicht |
| `note` | Text, höchstens 60 Zeichen | nein | Randnotiz |

`summary` ist nicht `description` aus `item.json`: Das ist der Satz der Spielfigur beim Ansehen und darf davon abweichen.

**Meilenstein** ist ein Flag. Damit freigeschaltete Rezepte verfügbar bleiben (FA-G-03), darf kein Effekt es wieder löschen. Der Spielstand speichert nur Flags, keine Rezepte: Wer ein Meilenstein-Flag nach einer Veröffentlichung umbenennt, sperrt das Rezept in alten Spielständen.

**Neues Rezept in einer schon gespielten Szene:** Hängt es an einem neuen Flag, erreicht es alte Spielstände nie, denn die Szene läuft dort nicht noch einmal. Nimm das Flag, das die Szene schon setzt, oder setze das neue Flag zusätzlich an einer Stelle, die auch ein alter Stand noch erreicht, z. B. im `onEnter` des nächsten Raums. Dort steht es nur unter der Bedingung der Szene (`if` mit dem Flag, das sie schon immer setzt), sonst bekommt das Rezept auch, wer sie nie gespielt hat.

**Nicht im selben Atemzug den Raum neu betreten:** Folgt auf das `setFlag` ohne `wait` ein `changeRoom` in denselben Raum, hält die Anzeige das für das Laden eines Spielstands. Das Buch öffnet sich dann nicht von selbst, und das Rezept gilt nicht als neu.

**Seiten:** `core/recipes/book.ts` liefert der Anzeige die freigeschalteten Rezepte als Doppelseiten bis zur höchsten freigeschalteten Seite, ungerade links, gerade rechts, je mit dem Bestand im Inventar. Die Seite eines gesperrten Rezepts ist leer wie eine ohne Rezept, sonst verriete das Buch, was noch kommt.

**Zutaten** sind keine Inventargegenstände. Sie sind unbegrenzt da, Herstellen verbraucht nichts (FA-G-06).

**Herstellen (FA-G-01):** Der Befehl `craft { recipe }` (`core/interaction/items/craft.ts`) legt `result` ins Inventar, in jedem Raum und beliebig oft, und meldet danach `crafted { recipe, item }`. Ein unbekanntes Rezept meldet `recipe.unknown`, ein gesperrtes `recipe.locked`, beides ändert nichts. Läuft die Spielfigur gerade, läuft sie weiter, auch eine vorgemerkte Aktion bleibt. Eine Anzeige zeigt das Ergebnis erst bei `crafted`, nicht schon bei `ok` des Befehls.

```json
{
  "schemaVersion": 1,
  "id": "trank-blau",
  "name": "Blauer Trank",
  "result": "trank-blau",
  "unlockedBy": "kiste-offen",
  "ingredients": ["Wasser", "Blaue Blüte"],
  "summary": "Färbt alles blau, was er berührt.",
  "page": 1,
  "note": "Handschuhe tragen."
}
```

| Prüfung | Fehlercode |
|---|---|
| `result` ist weder Questgegenstand noch Splitter (FA-G-05, FA-G-16, NF-V-01) | `recipe.result-quest` |
| `result` existiert | `content.ref-missing` |
| `unlockedBy` wird irgendwo gesetzt | `content.flag-never-set` |
| Höchstens ein Rezept je Ergebnis | `recipe.result-duplicate` |
| Höchstens ein Rezept je Seite | `recipe.page-duplicate` |
| Kein `clearFlag` auf ein `unlockedBy`-Flag | `recipe.unlock-cleared` |
