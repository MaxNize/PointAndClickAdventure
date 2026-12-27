# Gegenstand

Ein Gegenstand ist etwas, das die Spieler mitnehmen: ein Zahnrad, ein Siegel, eine Ölkanne. Was man damit tun kann, steht wie bisher in `item.json` des Spielkerns. Neu ist nur das Modell.

## Ein Modell für alles

Das Asset heißt wie der Gegenstand: Zu `items/quest/oelkanne/item.json` gehört `assets-src/oelkanne/`. Dasselbe Modell erscheint an vier Stellen:

| Stelle | Was dort gilt |
|---|---|
| im Raum | steht am Platz aus `room.json` |
| in der Hand | liegt mit dem Ursprung in der Hand der Figur |
| im Inventarfach | die Engine zeichnet das Bild selbst aus dem Modell. Ein `icon.svg` als Bild braucht niemand |
| in der Nahansicht | dreht sich vor der Kamera |

## Regeln

Es gelten alle Regeln für ein [Asset](asset.md). Dazu kommt:

| Regel | Prüfung |
|---|---|
| Ständer, Schale oder Sockel, die nur im Raum zu sehen sind, stecken in `part:halter`. In Hand, Fach und Nahansicht blendet die Engine sie aus | im Betrachter ansehen |
| Ein Klickkörper `hotspot:` am selben Modell gilt nur im Raum. In Fach und Nahansicht blendet die Engine ihn aus | Test in `src/ui/items/turntable.test.ts` |
| Der Gegenstand hat sichtbare Netze | `items.empty` im Spiel |
| Liegt er in einem Raum, gibt es `assets-src/<id>/index.ts`. Bis dahin steht dort ein grauer Körper mit Namen | `item3d.asset-missing` (offen) |
| Im Fach ist er bei 64 Bildpunkten zu erkennen | selbst ansehen |
| Flaches wie Zettel oder Buch steht aufrecht, die Schauseite nach +Z. Langes wie ein Schlüssel steht schräg. Fach und Nahansicht drehen um die senkrechte Achse, Liegendes wäre dort nur ein Strich | selbst ansehen |

Ein klarer Umriss hilft im Fach mehr als viele Einzelheiten. Zwei Gegenstände, die sich ähneln, brauchen einen deutlichen Unterschied in Form **oder** Farbe. Beispiel: Das trockene Zahnrad ist matt und staubig, das geölte dunkel und glänzend.

## Kommt noch

- Ein Griffpunkt `anchor:griff`, wenn die Hand nicht am Ursprung zufassen soll.
- `world.svg` und `icon.svg` verlangt der Spielkern heute noch. Für neue Gegenstände erzeugt die Engine sie später selbst als unsichtbaren Ersatz.
