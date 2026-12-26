# Licht im Professorenzimmer

Ergänzt [Licht und Bild](licht-und-bild.md) um das Zimmer von Professor Creta (Kapitel 1). Möbel, Fundorte, Wandschmuck und die Tür zum Gang sind noch Graukästen.

**Das geklebte Fenster** ist die Idee des Raums. Er hat kein Fenster nach draußen. Alles kühle Licht kommt von `lagerlampe`, die im Materiallager hinter der Rückwand hängt, höher als die Decke des Zimmers. Sie scheint durch ein Bogenfenster aus Scherben, und dessen Leimnähte werfen ihre Schatten als Netz auf den Boden. Geht die Lagertür auf, fällt dieselbe Lampe zusätzlich durch die Öffnung.

| Schicht | Lampen | An |
|---|---|---|
| Ruhe | `lagerlampe`, `fensterschein`, `netzschein`, `raumluft` | immer |
| `feuer` | `oellampe-links`, `oellampe-rechts` | immer |
| `spalt` | `tuerspalt`, `schluessellicht` | solange die Lagertür zu ist |
| `lager-offen` | `lagerschein` | solange sie offen steht |

- **Je Schicht nur eine Sorte Licht,** Silber oder Feuer. Ein Test wacht darüber. Warm sind nur Öllampen, Türspalt, Schlüsselloch und die Nähte im Durchlicht.
- **Die Wand zum Lager ist nur 12 cm dick** (`THIN` in `professorenzimmer-huelle/measures.ts`). Eine tiefe Laibung schnitte das Licht oben ab, und das Netz reichte nur halb so weit.
- **Die Nische ist zur Lampe hin doppelt gebaut:** Einseitige Flächen werfen nur mit ihrer Rückseite Schatten. Fehlt die zweite Wand, scheint die Lampe über die Mauer.
- **Die Schattenkarte zieht nach,** während das Türblatt schwenkt, auch bei einem `spot`.
- **Flaschen und trübe Scherben sind mit `bild` gemalt.** Sie leuchten im Durchlicht und kosten keinen gebackenen Punkt.
- **Farben** stehen an je einer Stelle: Putz in `weather` (`professorenzimmer-huelle/walls.ts`), Glas in `GLASS` (`professor-fenster/index.ts`), Flaschen in `BOTTLES` (`professor-lager/index.ts`), Grundlicht in `look.baked.ambient`. Das Auge trägt die Seelenfarbe des Professors, kein Licht färbt sie um.

## Regeln für alles, was hier dazukommt

1. Die zwei Fundorte eines Möbels sind dasselbe Netz, gleich gedreht und gleich hell, in der Standardansicht höchstens Faktor 1,25. Nichts daran ist vorher zu sehen.
2. Regal, Sessel, Globus, Kiste und Teppich gibt es je genau einmal. Nichts anderes sieht so aus.
3. Kein Spiegel, keine Spiegelschrift, keine Pfeile, kein spiegelnder Boden, kein Möbel als Spiegelbild eines anderen.
4. Das Schlüsselloch ist ein neutrales Loch mit Schlitz nach unten. Kein Schlüssel ist gezeichnet.
5. Fundorte liegen frei und heben sich vom Boden ab. Nähte dürfen auf keinen sichtbar zulaufen.
6. Vor dem Bogenfenster hängt nichts, der Lichtweg bleibt frei. Zwischen Kamera und Schlüsselloch steht auf dem Werktisch (x 4,55 bis 4,95) nichts höher als 40 cm.
