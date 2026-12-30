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
| `near` | freiwillig: macht sie zur [nahen Ansicht](#nahe-ansicht) des Raums |

## Standardansicht

Jeder Raum bekommt eine eigene `cameras.standard`. Sie zeigt den Raum im Format 16:9. Fehlt sie, nimmt die Engine eine Vorgabe, die selten passt.

- `follow.center` ist die Mitte, um die sie steht. Bis `deadZone` Meter daneben bleibt sie stehen, danach gleitet sie mit `factor` mit.
- Mit `ahead` fährt sie auch in die Tiefe mit.
- Alle wichtigen Ziele sind in der Ruhe zu sehen.
- Vor der Kamera steht nichts, was die Spielfigur verdeckt. Lässt es sich nicht vermeiden, bekommt das Asset `fade`.

## Nahe Ansicht

Mit `near` löst eine Ansicht die Standardansicht ab, solange im freien Spiel etwas Kleines wichtig ist. Die Kamera fährt von selbst ruhig heran und wieder zurück. Beispiel: der Tisch in der Semesterprüfung.

```json fragment
{ "schemaVersion": 1,
  "cameras": {
    "werkbank": {
      "position": [5.1, 2.8, 7], "target": [5.25, 1.15, 2.55], "fov": 16,
      "near": {
        "when": { "all": [{ "flag": "werkbank.begonnen" }, { "not": { "flag": "werkbank.fertig" } }] },
        "at": ["hotspot-schale", "hotspot-brenner"] } } } }
```

| Feld | Bedeutung |
|---|---|
| `near.when` | Pflicht: Bedingung wie in `room.json` |
| `near.at` | Hotspots, an denen sie gilt. Ohne `at` gilt sie im ganzen Raum |

- Es zählt, wohin die Spielfigur geht, sonst wo sie steht: höchstens 45 cm neben einem Laufziel aus `at`. Ein Klick auf etwas anderes wirkt sofort. Nach einem Klick auf den Boden bleibt die Kamera nah, bis die Figur mehr als 1 m weg ist. Nach einem Fehlklick bleibt also etwa eine Sekunde, um zurückzuklicken, danach fährt sie zurück.
- Zeig alles, was die Aufgabe braucht. Was daneben liegt, erreicht man erst nach der Rückfahrt: Lass `when` enden, sobald die Figur dorthin muss.
- Gut geht es aus 4 bis 9 m Abstand mit kleinem `fov`. Von ganz nah kommt die Kamera nicht mehr ruhig zurück.
- Führt `changeRoom` in denselben Raum und gilt danach eine andere Ansicht, schneidet die Kamera sofort dorthin. Unter einer schwarzen Bildstimmung zählt auch ein Flag, das erst danach kommt, im hellen Bild sieht man den Schnitt.
- Ändert sich nur `near`, muss das Licht nicht neu gerechnet werden.

## Gespräche

Jeder Dialog braucht je Sprecher eine Ansicht. Der Name ist `gespraech-<dialog>-<sprecher>`. Das gilt auch für das Gespräch ohne Zeitdruck eines Zeitspiels, das man bei einer Figur beginnt.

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

Andere Namen sind frei, etwa für eine nahe Ansicht oder für die Kamera eines Anbaus. `closeup` an einem Hotspot nennt auch eine Ansicht, ist aber ohne Wirkung.

## Regeln

| Regel | Prüfung |
|---|---|
| Ansichten sind vollständig | `room3d.invalid` |
| Genannte Ansichten gibt es | `room3d.ref-missing` (offen) |
| Je Dialog und Sprecher gibt es eine Ansicht | Test `dialog.test.ts` |
| Keine Kamera in Wand oder Möbel, Gesicht frei, kein Achsensprung | Test `dialog.test.ts` |
| In Kapitel 1 steht in keinem Gespräch jemand vor dem Sprecher, kein Kopf ist oben abgeschnitten, und in jeder Szene ist zu sehen, wer spricht | Test `kapitel1Gespraeche.test.ts` |
| Fahrten durch Türen stoßen nirgends an | Test `doorRide.test.ts` |
| `near` steht nicht an `standard`, `einfahrt`, `gespraech-…`, an der Ansicht eines Anbaus oder neben `follow` | `room3d.near-view` |
| Zwei nahe Ansichten gelten nie zugleich | `room3d.near-overlap` |
| `near.when` fragt nur den Spielstand, nie eine laufende Szene (`szene.<id>`) oder ihre Marke (`szene.<id>.<marke>`): Dort gälte sie nie. Setz dafür im Ablauf ein eigenes Flag | `room3d.invalid` |
| Die Fahrt dorthin, zurück und von einer nahen Ansicht des Raums direkt zur anderen dauert ruhig höchstens 6 s, auch der Bildwinkel ändert sich langsam | `room3d.near-jerky` |
| Hotspots in `at` gibt es | `room3d.hotspot-unknown` |
| Jedes Ziel aus `at` liegt ganz im Bild, nichts steht davor, und es ist mindestens 24 Bildpunkte groß (bei 1920 × 1080, nach seinem `grey`-Kasten) | `room3d.near-target` |
| Etwas im Inhalt setzt die Flags in `near.when` | `room3d.flag-never` (offen) |
| Am Prüfungstisch verdeckt die Spielfigur keins der Ziele | Test `pruefungTischKamera.test.ts` |
| Nur ein Anbau darf eine Kamera haben, die bis hinter die Rückwand folgt | `room3d.invalid` |

## Kommt noch

- Die Prüfungen für Gespräche werden Regeln mit Code: fehlende Ansicht (`camera.dialog-missing`), Kamera in Wand, Möbel oder Figur (`camera.blocked`), Achsensprung (`camera.axis`). Heute kennen die Tests nur die Möbel der Demo.
- Ein Werkzeug, das Ansichten für Gespräche aus den Standplätzen vorschlägt.
- Kameras von Zwischensequenzen als Daten, siehe [szene.md](szene.md#stand).
