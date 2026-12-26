# Kamera

Kameras stehen als **Ansichten** unter `cameras`: die Standardansicht in `base.json`, alle anderen in `world3d/<raum>/cameras.json`. Wie die Kamera sich im Spiel bewegt, erklärt [Kamera](../kamera.md).

## Ansicht

```json fragment
{ "schemaVersion": 1,
  "cameras": {
    "gespraech-gaertnerin-gaertnerin": { "position": [7.36, 1.5, 4.81], "target": [7.6, 1.27, 2.76], "fov": 30 },
    "gespraech-gaertnerin-player": { "position": [8.4, 1.5, 3.1], "target": [6.6, 1.36, 3.3], "fov": 32 } } }
```

| Feld | Bedeutung |
|---|---|
| `position` | wo die Kamera steht, in Metern im Raum |
| `target` | wohin sie schaut |
| `fov` | Bildwinkel in Grad. Kleiner holt näher heran |
| `focus` | freiwillig: Abstand der Schärfe in Metern. Vorgabe ist `target` |
| `follow` | nur für die Standardansicht und Anbauten: folgt der Spielfigur |

## Standardansicht

Jeder Raum bekommt eine eigene `cameras.standard`. Sie zeigt den Raum im Format 16:9. Fehlt sie, nimmt die Engine eine Vorgabe, die selten passt.

- `follow.center` ist die Mitte, um die sie steht. Bis `deadZone` Meter daneben bleibt sie stehen, danach gleitet sie mit `factor` mit.
- Mit `ahead` fährt sie auch in die Tiefe mit.
- Alle wichtigen Ziele sind in der Ruhe zu sehen.
- Vor der Kamera steht nichts, was die Spielfigur verdeckt. Lässt es sich nicht vermeiden, bekommt das Asset `fade`.

## Gespräche

Jeder Dialog braucht je Sprecher eine Ansicht. Der Name ist `gespraech-<dialog>-<sprecher>`.

- Die Spielfigur heißt `player` und braucht **immer** eine Ansicht. Die Auswahl der Antworten zeigt sie.
- Eine einzelne Antwort darf eine eigene Ansicht haben: `gespraech-<dialog>-knoten-<knoten>`.
- `target` liegt knapp unter dem Gesicht, etwa 20 cm zum Zuhörer hin.
- Die Kamera steht 0,7 bis 1 m hinter und gut 1 m neben dem Zuhörer.
- Alle Ansichten eines Gesprächs liegen auf derselben Seite, auf der Seite der Standardansicht. Sonst tauschen die Figuren im Bild die Plätze („Achsensprung“).

Steht jemand woanders als vorgesehen, bleibt das Spiel in der Standardansicht.

## Besondere Namen

| Name | Bedeutung |
|---|---|
| `standard` | Ansicht des Raums |
| `einfahrt` | hier endet die Fahrt durch die Tür, danach gleitet die Kamera zur Standardansicht. Mit „Bewegung verringern“ kommt sie nicht ins Bild |
| `gespraech-…` | Gespräche, siehe oben |

Andere Namen sind frei, etwa für `closeup` an einem Hotspot oder für die Kamera eines Anbaus.

## Regeln

| Regel | Prüfung |
|---|---|
| Ansichten sind vollständig | `room3d.invalid` |
| Genannte Ansichten gibt es | `room3d.ref-missing` (offen) |
| Je Dialog und Sprecher gibt es eine Ansicht | Test `dialog.test.ts` |
| Keine Kamera in Wand oder Möbel, Gesicht frei, kein Achsensprung | Test `dialog.test.ts` |
| In Kapitel 1 steht in keinem Gespräch jemand vor dem Sprecher, kein Kopf ist oben abgeschnitten, und in jeder Szene ist zu sehen, wer spricht | Test `kapitel1Gespraeche.test.ts` |
| Fahrten durch Türen stoßen nirgends an | Test `doorRide.test.ts` |
| Nur ein Anbau darf eine Kamera haben, die bis hinter die Rückwand folgt | `room3d.invalid` |

## Kommt noch

- Die Prüfungen für Gespräche werden Regeln mit Code: fehlende Ansicht (`camera.dialog-missing`), Kamera in Wand, Möbel oder Figur (`camera.blocked`), Achsensprung (`camera.axis`). Heute kennen die Tests nur die Möbel der Demo.
- Ein Werkzeug, das Ansichten für Gespräche aus den Standplätzen vorschlägt.
- Kameras von Zwischensequenzen als Daten, siehe [szene.md](szene.md#stand).
