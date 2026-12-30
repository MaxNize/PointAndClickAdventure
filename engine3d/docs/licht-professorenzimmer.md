# Licht im Professorenzimmer

Ergänzt [Licht und Bild](licht-und-bild.md) um das Zimmer von Professor Creta (Kapitel 1). Was dort klingt, steht in [Partikel, Physik, Klang](partikel-physik-klang.md).

**Das geklebte Fenster** ist die Idee des Raums. Er hat kein Fenster nach draußen. Alles kühle Licht kommt von `lagerlampe`, die im Materiallager hinter der Rückwand hängt, höher als die Decke des Zimmers. Sie scheint durch ein Bogenfenster aus Scherben, und dessen Leimnähte werfen ihre Schatten als Netz auf den Boden. Geht die Lagertür auf, fällt dieselbe Lampe zusätzlich durch die Öffnung.

| Schicht | Lampen | An |
|---|---|---|
| Ruhe | `lagerlampe`, `fensterschein`, `netzschein`, `wandschein-*`, `randschein-*`, `teppichschein`, `raumluft` | immer |
| `feuer` | `oellampe-links`, `oellampe-rechts`, `leimschein` | immer |
| `spalt` | `tuerspalt`, `schluessellicht` | solange die Lagertür zu ist |
| `lager-offen` | `lagerschein` | solange sie offen steht |

- **In Kapitel 2 färbt die Engine den Raum um** (`look.palette` ist `albedo`). Das kühle Licht trägt dafür die Rolle `dunst`, nicht `himmel` oder `sonne`: Die ändern sich im Frühling von Kapitel 1, der Raum hier nicht.
- **Je Schicht nur eine Sorte Licht,** Silber oder Feuer. Ein Test wacht darüber. Warm sind nur Öllampen, Türspalt, Schlüsselloch und die Nähte im Durchlicht.
- **Die Öllampen sind kleine Inseln** (Reichweite 2,6 m). Die Wand dazwischen bekommt ihr Silber von `wandschein-links` und `-rechts`. Beide stehen vor der Mitte von Regal und Sessel. Die türnahen Fundorte bekommen dazu Licht von Fenster und Türspalt, und vor ihnen steht mehr Dunst. Beides gleicht `randschein-*` neben den äußeren aus. Rechts ist er stärker, weil der Dunst dort heller vor dem Sessel steht. Nachmessen lässt sich das nur im Bild, kein Test kennt den Dunst. `teppichschein` hebt die Ecke, die das Netz etwas stärker beschattet.
- **Die äußeren Fundorte liegen weiter von `lagerlampe` weg** und bekämen bei gleichem Netz ein Fünftel weniger Licht. Die Saat des Fensters (`SEED` in `professor-fenster/index.ts`) gleicht das aus, `netLight` rechnet Netz, Abstand und Winkel zusammen, ein Test erlaubt 10 %. Der Buchdeckel (`COVER`) ist dicht und liegt deshalb neben allen Bahnen zu den Fundorten. Wer Lampe, Fenster oder Saat ändert, sucht eine neue.
- **Fenster, Strahlen und Lichtfleck gehören zusammen:** Jede Scherbe schickt einen eigenen Strahl in ihrer Farbe durch den Dunst, dazwischen stehen die Schatten der Nähte. `lagerlampe` nennt dafür das Fenster als [`glass`](vertrag/licht.md#buntes-glas). Durch die offene Tür fällt ihr Licht ungefärbt. `look.shaft` gibt es hier nicht: Es kennt die Scherben nicht und zeichnete gerade Bahnen neben den Fleck.
- **Silber bleibt der Hauptton,** dazu Honig, Rauch und Grün, matter als jede Seelenfarbe, kein Rot. Scherben, die aus der Standardkamera im selben Strahl liegen, haben oft dieselbe Farbe (`FAN` in `professor-fenster/glass.ts`), sonst mischen sich alle zu Grau.
- **Glasfarben stehen nur in `glass.ts`.** Modell, Farbbild und der Test der Fundorte fragen dort. Beide Fundorte von Globus, Kiste und Teppich bekommen gleich helles und gleich gefärbtes Licht, der Test erlaubt je Farbe 10 %. Wer Bruch, Lampe, Fundorte, Farben oder Schlieren ändert, sucht eine neue Saat (`TINTS`). Regal und Sessel liegen neben dem Fleck.
- **`leimschein` gehört zum Leimtopf:** Er hängt 40 cm über dem Tisch, neben dem Topf zur Tischmitte hin, und macht das Leder und was darauf liegt lesbar. Als Quelle liest man den leuchtenden Leim. Seine Reichweite (1,4 m) endet vor jedem Fundort, ein Test wacht darüber.
- **Leim an Tür und Wand ist `papier`,** nicht `messing`: Metall ohne Spiegelbild bleibt im Dunkeln schwarz.
- **Die Wand zum Lager ist nur 12 cm dick** (`THIN` in `professorenzimmer-huelle/measures.ts`). Eine tiefe Laibung schnitte das Licht oben ab, und das Netz reichte nur halb so weit.
- **Die Nische ist zur Lampe hin doppelt gebaut:** Einseitige Flächen werfen nur mit ihrer Rückseite Schatten. Fehlt die zweite Wand, scheint die Lampe über die Mauer.
- **Die Schattenkarte zieht nach,** während das Türblatt schwenkt, auch bei einem `spot`.
- **Flaschen und trübe Scherben sind mit `bild` gemalt.** Sie leuchten im Durchlicht und kosten keinen gebackenen Punkt.
- **Farben** stehen an je einer Stelle: Putz in `weather` (`professorenzimmer-huelle/walls.ts`), Glas in `GLASS` (`professor-fenster/glass.ts`), Flaschen in `BOTTLES` (`professor-lager/index.ts`), Grundlicht in `look.baked.ambient`. Das Auge trägt die Seelenfarbe des Professors, kein Licht färbt sie um.
- **Von den Dingen des Professors leuchtet nur der Leim im Topf** auf dem Werktisch (`leuchten-orange`). Alle anderen Nähte sind `papier` und glänzen nur, wo Licht hinfällt. Weil das Leuchten zum Klicken lockt, reicht der Klickkörper des Tischs dort über den Topf samt Pinsel.
- **Die Vögel hängen neben und über dem Lichtkegel,** links bis x 2,8, rechts ab x 6,9. So wandert kein Schatten über die Fundorte, wenn sie sich drehen.

## Regeln für alles, was hier dazukommt

1. Die zwei Fundorte eines Möbels sind dasselbe Netz, gleich gedreht und gleich hell, in der Standardansicht höchstens Faktor 1,25. Nichts daran ist vorher zu sehen.
2. Regal, Sessel, Globus, Kiste und Teppich gibt es je genau einmal. Nichts anderes sieht so aus.
3. Nichts im Raum deutet eine Lösung an: keine Pfeile, keine lesbare Schrift, keine glänzenden Flächen, kein Möbel in zweiter Ausführung.
4. Das Schlüsselloch ist ein neutrales Loch mit Schlitz nach unten. Kein Schlüssel ist gezeichnet.
5. Fundorte liegen frei und heben sich vom Boden ab. Nähte dürfen auf keinen sichtbar zulaufen.
6. Vor dem Bogenfenster hängt nichts, der Lichtweg bleibt frei. Zwischen Kamera und Schlüsselloch steht auf dem Werktisch (x 4,55 bis 4,95) nichts höher als 40 cm.
7. Der krumme Schlüssel sieht nach jeder falschen Antwort gleich aus. Sein Bart steckt in Leim und zeigt weder Form noch Kerbe. Unter ihm liegt dunkles Leder: Ein heller Lappen sähe aus wie ein Fundort.
8. Kreidezeichnungen zeigen Vögel, Fluggeräte und Tassen. Die Schrift bleibt unleserlich.
