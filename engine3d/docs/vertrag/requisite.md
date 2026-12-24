# Requisite

Eine Requisite ist Deko, die in beliebig vielen Räumen und beliebig oft stehen kann: ein Stuhl, ein Bücherstapel, eine Lampe. Man kann sie nicht anklicken und nicht mitnehmen.

**Status:** Die Regeln stehen fest, die Engine kann es noch nicht. Bis dahin gilt [Heute](#heute).

## Heute

- Ein Asset darf in mehreren Räumen stehen. Trag es in jedem Raum unter `assets` ein.
- In **einem** Raum darf dasselbe Asset nur einmal stehen (`room3d.duplicate-key`). Brauchst du drei gleiche Kisten, baust du ein Asset `kisten` mit drei Kisten darin.

## Kommt noch

Requisiten bekommen einen eigenen Abschnitt `props` in `base.json`. Jeder Platz hat einen festen Namen, wie eine Lampe unter `lights`:

```json kommt-noch
{ "props": {
  "stuhl-fenster": { "asset": "stuhl-holz", "at": [640, 860], "rotationY": 15 },
  "stuhl-ofen": { "asset": "stuhl-holz", "at": [820, 850], "rotationY": -40, "visibleIf": { "flag": "saal.besetzt" } }
} }
```

Der Schlüssel (`stuhl-fenster`) ist eine ID und im Raum einmalig. Er benennt den Platz, nicht das Asset. Über ihn findet die Engine das gebackene Licht des Platzes und schaltet ihn. Benenn ihn deshalb nicht ohne Grund um.

| Feld | Pflicht | Bedeutung |
|---|---|---|
| `asset` | ja | ID des Assets |
| `at` | ja | Ort im Grundriss, in Einheiten |
| `rotationY` | nein | Drehung in Grad |
| `elevation` | nein | Höhe über dem Boden in Metern, etwa auf einem Tisch |
| `visibleIf` | nein | Bedingung, wie im Spielkern |
| `tint` | nein | hellerer oder dunklerer Ton |

Eine Größe gibt es nicht. Ein Stuhl ist überall gleich groß. Brauchst du einen kleineren, bau ein eigenes Asset.

| Regel | Fehlercode |
|---|---|
| Das Asset gibt es | `prop3d.asset-missing` |
| Das Asset ist als Requisite gekennzeichnet, mit `category` und `tags` für die Galerie | `prop3d.not-a-prop` |
| Eine Requisite hat keine Klickkörper und keine Teile, die ein Raum bewegt | `prop3d.interactive` |

- Der Ursprung liegt immer auf der Standfläche oder an der Wandberührung, nie am Raumpunkt (0, 0).
- Gleiche Requisiten eines Raums zeichnet die Engine zusammen. Viele gleiche sind also billig.
- **Entwurf, noch nicht erprobt:** Kleine Requisiten bekommen ihr Licht wie Figuren aus Messpunkten im Raum. Große bekommen je Platz eigenes gebackenes Licht. Die Grenze liegt vorläufig bei 80 cm Kantenlänge und kann sich noch ändern.

## Requisite, Gegenstand oder Teil des Raums?

| Man kann es … | Dann ist es |
|---|---|
| nur ansehen, und es steht öfter herum | eine Requisite |
| mitnehmen | ein [Gegenstand](gegenstand.md) |
| anklicken, oder es bewegt sich | ein Asset des [Raums](raum.md) mit Hotspot oder Raumteil |
