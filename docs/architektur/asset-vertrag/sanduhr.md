# Asset-Vertrag: Sanduhr

Teil des [Asset-Vertrags](README.md), **Status: Entwurf**. Die Effekte `startClock` und `stopClock` stehen auch in der Liste der [Effekte](aktionen.md#effekte).

## Aufbau

`content/clocks/<id>.json` (FA-E-65). Eine Sanduhr gibt dem Spieler eine feste Zeit für etwas. Sie zählt in Echtzeit, und wenn sie abläuft, geschieht etwas.

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `schemaVersion`, `id` | – | ja | – |
| `seconds` | ganze Zahl 5 bis 3600 | ja | Zeit in Sekunden |
| `elapsed` | Effektliste, mindestens ein Effekt | ja | läuft, wenn sie abgelaufen ist, genau einmal je Start |

```json
{
  "schemaVersion": 1,
  "id": "eieruhr",
  "seconds": 90,
  "elapsed": [{ "type": "say", "text": "Zu spät. Das Ei ist hart." }]
}
```

- **`{ "type": "startClock", "clock": "eieruhr" }`** beginnt mit voller Zeit und löscht die alten Zehntel. Läuft sie schon, geschieht nichts.
- **`{ "type": "stopClock", "clock": "eieruhr" }`** hält sie endgültig an, der Rest bleibt sichtbar. Steht sie, geschieht nichts. Stell ihn an die Stelle, an der der Spieler es geschafft hat. Eine Uhr, die niemand anhält, meldet der Validator als Warnung `clock.never-stopped`.

**Der Stand sind Flags,** die der Kern selbst setzt. Bedingungen lesen sie wie jedes andere Flag, und sie stehen im Spielstand.

| Flag | gilt |
|---|---|
| `clock.eieruhr.on` | vom Start, bis sie angehalten oder abgelaufen ist. Dieses Flag liest du in Bedingungen |
| `clock.eieruhr.runs` | solange der Sand rinnt, in Gesprächen und Zwischensequenzen also nicht. **Nur für Bild und Klang** |
| `clock.eieruhr.1` bis `.10` | sobald so viele Zehntel vergangen sind. Sie sammeln sich an, nach der Hälfte gelten `1` bis `5`. `10` heißt abgelaufen |

## Wann Zeit vergeht

| Zustand | Uhr |
|---|---|
| gehen, überlegen, Kontextmenü, Gegenstand in der Hand | läuft |
| Effekt `wait`, Wege und Animationen in einer Handlung | läuft |
| offenes [lesbares Buch](buch.md) oder [Brett](brett.md) | läuft |
| Gespräch, Zwischensequenz, [Epilog](epilog.md) | steht |
| einzelner Satz (`say`) | steht, `runs` bleibt an: Der Sand rieselt im Bild weiter |
| Pause, Hilfe, Grafik, Rezeptbuch und Türfahrt der 3D-Fassung | steht |
| offenes [Zeitspiel](zeitspiel.md) | läuft. Ohne Fensterfokus steht sie, und von einem Bild über 250 ms zählen nur 50 ms |
| verdeckter Browser-Tab | steht. Danach zählt das erste Bild höchstens 50 ms |
| Spiel zu Ende | steht |

- Die Uhr gehört zum Spielstand, nicht zum Raum. Sie läuft in jedem Raum weiter, und `elapsed` wirkt dort, wo der Spieler gerade ist. Soll sie nur in einem Raum gelten, sperr den Ausgang oder ruf vorher `stopClock`. Der Validator prüft Raumwechsel in `elapsed` nur ab dem Raum, in dem die Uhr beginnt.
- Startet eine Zwischensequenz oder ein Gespräch die Uhr, beginnt der Sand erst danach zu rinnen. Überspringen verbraucht keine Zeit.
- Mit [`lookFromAfar`](raum.md#roomjson) kostet der Weg zum Ansehen keine Zeit mehr (FA-E-89). Bedenke das, wenn das Umsehen Teil des Zeitdrucks ist.
- Die 2D-Fassung hält die Zeit beim Rezeptbuch nicht an.

## Wenn sie abläuft

1. Ist der Sand durch, während die Spielfigur zu einem Ziel geht, geschieht die Handlung dort nicht mehr, der Kern meldet dafür `approachDropped`. Ein offenes Buch, Brett oder Zeitspiel schließt sich.
2. Was gerade geschieht, kommt zu Ende. Neue Befehle lehnt der Kern so lange mit `command.busy` ab.
3. **Hält diese Handlung die Uhr noch an, gewinnt sie:** `elapsed` läuft dann nicht. So gibt es immer genau ein Ende.
4. Sonst bleibt die Spielfigur stehen, `clock.<id>.10` gilt, `on` und `runs` nicht mehr, und `elapsed` läuft.

Mehrere Uhren laufen unabhängig. Enden zwei zugleich, kommt die mit der alphabetisch ersten Kennung zuerst, und ihr `elapsed` darf die andere noch anhalten. `elapsed` darf auch dieselbe Uhr neu starten. Endet das Spiel in `elapsed`, liegt der letzte gesicherte Stand kurz vor dem Ablauf: Beim Laden bleibt dann höchstens ein Zehntel der Zeit.

**Laden:** Im Spielstand stehen nur die Flags. Nach dem Laden läuft die Uhr sofort weiter, und ein angebrochenes Zehntel gilt als unverbraucht. Bei 90 s schenkt das höchstens 9 s. `seconds` darfst du nach einer Veröffentlichung ändern: Ein laufender Rest behält seinen Anteil.

**Im Lösungsweg** wartet der Schritt [`wait`](ablauf.md#lösungsweg) auf den Ablauf.

**In 3D** folgt der Sand dem Rest mit einer Bewegung `gauge` auf `clock.<id>`, stufenlos von 1 (voll) bis 0 ([3D-Vertrag](../../../engine3d/docs/vertrag/messwert.md)).

| Prüfung | Fehlercode |
|---|---|
| Die Uhr und alle Ziele in `elapsed` gibt es | `content.ref-missing` |
| Kein Effekt setzt oder löscht ein Flag, das mit `clock.` beginnt | `content.flag-reserved` |
| Gelesene Flags der Uhr kann ein `startClock` setzen | `content.flag-never-set` |
| Wer eine Uhr startet, hält sie irgendwo auch an (nur Warnung) | `clock.never-stopped` |
| Laufzeit: `startClock` oder `stopClock` mit einer Uhr, die es nicht gibt | `effect.clock-missing` |
