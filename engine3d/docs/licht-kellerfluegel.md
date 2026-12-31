# Licht im Kellerflügel

Ergänzt [Licht und Bild](licht-und-bild.md) um den Keller von Kapitel 2, den auch Kapitel 3 benutzt. Er ist fast schwarz: Man sieht Kanten und Umrisse, nie ganze Flächen. Trotzdem muss man an jeder Kreuzung erkennen, was dort steht.

## Ein Raum, viele Kreuzungen

Alle Kreuzungen spielen in derselben Hülle. Was wechselt, schalten `kreuzungsbild.json` (Teile) und `licht.json` (Lampen) nach dem Spielstand. Gewechselt wird nur, während das Bild schwarz ist.

| Baustein | Fassungen |
|---|---|
| Gang je Bogen | `a` läuft ins Schwarz, `b` führt Stufen hinab, `c` knickt ab |
| Einbau links | `l1` Fass und Kisten, `l2` Stützbalken, `l3` leeres Regal, `l4` Ketten und Haken |
| Einbau rechts | `r1` Fallrohr mit Handrad, `r2` zwei Fässer, `r3` Gerüst, `r4` Kalk und nasse Rinne |
| Vordergrund | `vorn-1` Pfeilerkante, `vorn-2` Bogenansatz, `vorn-3` Kette |
| Licht | `luft-a` von links, `luft-b` von rechts, `luft-c` flach von vorn |
| Ansicht | je Kreuzung eine feste in `cameras.json` |

Jede Fassung der Gänge kommt an jedem Bogen vor, und an jedem Bogen ist genau eine zu sehen. `src/world/kellerKreuzungen.test.ts` und `kellerLicht.test.ts` zählen nach.

## Lampen

| Lampe | Art | Wirkung |
|---|---|---|
| `streif-a`, `streif-b`, `streif-c` | gebacken, je eine Schicht | flaches Licht über Putz und Boden, immer genau eins |
| `grundfuell` | gebacken, immer an | hält Gewölbe und Ecken eben noch sichtbar |
| `vorlicht` | `sun` in Echtzeit, immer an | schwach und kühl von vorn. Zeichnet Einbauten, Eimer und Gänge |
| `mond` | Hauptlicht mit Schatten, Schicht `mond` | Strahl durch den Schacht. Er endet vor der Nische, innen bleibt es schwarz |
| `fackel`, `fackelschein` | nur in Kapitel 3 | `fackel` sitzt auf dem Platz des Monds (`seat`), beide brennen nie zugleich |
| `saum-a`, `saum-b`, `saum-mond` | nur für Figuren | Lichtkante von hinten, passend zur Seite des Lichts |

- **Warum `vorlicht` in Echtzeit rechnet:** Gebackene Lampen erreichen geschaltete Teile nicht. Ohne `vorlicht` waren Einbauten und Gänge schwarz auf schwarz. Es ist eine `sun`, also paralleles Licht, und steht genau vor der Mitte: So bekommen alle drei Bögen gleich viel.
- **`keller-tief`** in `stimmungen.json` macht das ganze Bild dunkler oder heller. Das geht ohne neues Backen, also zuerst dort drehen.
- **Der Grund der Tunnel ist gemaltes Schwarz** (Material `bild`). Dunkles Holz wurde im Streiflicht bläulich, der Gang sah dann wie zugestellt aus.
- **Die Bogensteine sind `putz` in dunklem Ton** (`kellerfluegel-huelle/stones.ts`), denn `stein` steht violett und hart vor der Wand. Kalk darauf hilft nicht, er wird fleckig.

## Kapitel 3

Das Kapitel setzt Lichtseite, Mond und Fackel unter `inheritedSignals` neu und bringt die Fackel als [Beigabe](vertrag/schicht.md#beigaben) mit.

- **Die Flamme ist ein eigenes Teil** (`part:k3-fackel-flamme`), vier Zungen, die sich mit `sway` um ihren Fuß wiegen. Sie geht mit der Lampe an und aus: Wer die Bedingung von `fackel` ändert, ändert auch die des Teils (`kellerLicht.test.ts`). Funken aus `emitters.json` darf eine Beigabe nicht haben.
- **Flamme und Lampe haben dieselbe Bedingung,** die Flamme in `room.json`, die Lampe in `effekte.json`. Wer eine ändert, ändert beide, ein Test vergleicht sie.

## Prüfen

Miss die Helligkeit im fertigen Bild, statt sie zu schätzen: Nimm das Bild einmal mit und einmal ohne den Einbau auf. Unterscheiden sich zu wenige Punkte, sieht man ihn nicht.
