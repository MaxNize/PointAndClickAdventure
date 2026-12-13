# Asset-Vertrag: Prop

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**.

**Stand:** Der Validator lädt und prüft Props und ihre Platzierungen (FA-E-25 bis FA-E-27). Das Spiel zeigt jede Platzierung an ihrer Position, gespiegelt mit `flip` und ein- und ausgeblendet nach `visibleIf` (FA-E-28), skaliert nach der Tiefe (FA-E-29) und nach Basislinie zwischen Mittelebenen und Akteuren einsortiert (FA-E-30).

Ein Prop ist wiederverwendbare Deko, z. B. ein Möbel, eine Pflanze, ein Gerät oder eine Lampe. `room.json` platziert ihn, in beliebig vielen Räumen und beliebig oft im selben Raum. Ein Prop hat keine Verben, kommt nie ins Inventar und ist kein Interaktionsziel. Was der Spieler ansehen, benutzen oder aufnehmen soll, ist ein Hotspot, eine Figur oder ein [Gegenstand](gegenstand.md). Herkunft: Issue #269, [Entscheidungen](../../entscheidungen.md) vom 2026-12-08.

## Dateien

```
content/props/<kategorie>/<prop-id>/prop.json
content/props/<kategorie>/<prop-id>/prop.svg
```

Jeder Ordnername nach der ID-Regel ist eine Kategorie. Die Engine führt keine feste Liste, Creative legt die Kategorien fest (Vorschlag: `moebel`, `pflanzen`, `geraete`, `licht`, `deko`). Die Kategorie steht nur im Pfad, nicht in `prop.json`. Eine Prop-ID gibt es über alle Kategorien nur einmal, Verweise nennen nur die ID. Ein Umzug in eine andere Kategorie ändert deshalb keinen Raum.

| Datei | Inhalt |
|---|---|
| `prop.json` | siehe unten |
| `prop.svg` | Grafik mit genau einem `data-part="anchor"` am Fußpunkt. Gezeichnet in Raumeinheiten bei Skalierung 1, wie `world.svg` eines Gegenstands. Es gelten die [SVG-Regeln für alle Dateien](README.md#svg-regeln-für-alle-dateien). |

## prop.json

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id`, `name` | – | ja | `name` erscheint im Spiel nicht, er dient der Übersicht und der Asset-Galerie (FA-DEV-25) |
| `tags` | Liste von Texten | nein | Suchbegriffe, z. B. Ort, Material, Kapitel. Die Asset-Galerie zeigt sie (FA-DEV-25, [Testraum](../testraum.md#fa-dev-25-props-in-der-galerie)), das Spiel wertet sie nicht aus. |

```json
{
  "schemaVersion": 1,
  "id": "stuhl-holz",
  "name": "Holzstuhl",
  "tags": ["lehrsaal", "holz"]
}
```

## Platzierung im Raum

`room.json` bekommt die Liste `props` mit Einträgen `{ prop, x, y, flip?, visibleIf? }` (FA-E-27). Flags in `visibleIf` zählen für `content.flag-never-set`.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `prop` | Prop-ID | ja | Der Prop muss existieren (`content.ref-missing`, FA-E-27). |
| `x`, `y` | Zahl | ja | Position des Ankers in Raumeinheiten. Darf außerhalb der begehbaren Fläche liegen, z. B. an der Wand. `y` ist die Basislinie. |
| `flip` | Wahrheitswert | nein | `true` spiegelt den Prop waagerecht um seinen Anker, Vorgabe `false` (FA-E-28). So dient derselbe Stuhl nach links und nach rechts. |
| `visibleIf` | Bedingung | nein | Prop nur sichtbar, solange die Bedingung erfüllt ist. Die Anzeige folgt dem Spielzustand ohne Raumwechsel wie bei Raumteilen (FA-E-28). |

```json
{
  "props": [
    { "prop": "stuhl-holz", "x": 640, "y": 860 },
    { "prop": "stuhl-holz", "x": 900, "y": 980, "flip": true },
    { "prop": "vase-scherben", "x": 1500, "y": 900, "visibleIf": { "flag": "vase-zerbrochen" } }
  ]
}
```

**Darstellung:**

- **Größe:** Der Anker steht auf `x`, `y`. Die Skalierung folgt `depth` des Raums an `y`, wie bei Figuren und Gegenständen (FA-E-29).
- **Verdeckung:** Props werden mit Mittelebenen und Akteuren nach ihrer Basislinie sortiert gezeichnet (FA-E-30, Regel aus FA-E-02). Steht die Figur mit dem Fußpunkt unter der Basislinie eines Props, liegt sie vor ihm.
- **Klicks:** Ein Prop fängt keine Klicks ab, auch wenn `prop.svg` selbst `pointer-events` setzt: Die Engine entfernt das beim Einbetten. Ein Klick auf ihn wirkt wie ein Klick auf die Stelle darunter, also auf einen Hotspot oder den Boden.
- **Mehrfach:** Derselbe Prop darf im selben Raum mehrmals stehen. Im Spiel ist jede Platzierung eine eigene Gruppe `data-actor="prop-<index>"` (Index in `props`) mit `data-prop="<prop-id>"`, ohne `data-character` und `data-item`. Die IDs ihres SVG bekommen dieses Präfix, damit Verläufe und Masken nicht kollidieren. Ausgeblendete Props bleiben an ihrer Stelle im DOM, mit `display: none`.

**Bewusst nicht vorgesehen:**

- **Eigene Skalierung je Platzierung:** Ein Prop ist in Raumeinheiten gezeichnet und wird nur über die Tiefe skaliert. So passt derselbe Stuhl in jedem Raum zur Größe der Figuren. Ein größerer Stuhl ist ein eigener Prop.
- **Verben, `walkTo`, Inventar:** Dafür gibt es Hotspots und Gegenstände.
- **Animation:** Props sind vorerst unbewegt. Was sich bewegt, ist ein Raumteil mit [Raumanimation](raum.md#roomjson).

## Prüfungen

| Prüfung | Fehlercode |
|---|---|
| Kategoriename folgt dem ID-Format (FA-E-25) | `prop.category-invalid` |
| `prop.json` besteht das Schema, `id` gleicht dem Ordnernamen (FA-E-25) | `content.schema`, `content.id-mismatch` |
| `prop.svg` liegt neben `prop.json` (FA-E-25) | `prop.svg-missing` |
| `prop.svg` hat genau einen `data-part="anchor"` (FA-E-25) | `prop.anchor-missing` |
| Eine Prop-ID in höchstens einer Kategorie, die doppelte Datei wird nicht geladen (FA-E-26) | `prop.id-duplicate` |
| `props[].prop` in `room.json` verweist auf einen vorhandenen Prop (FA-E-27) | `content.ref-missing` |
