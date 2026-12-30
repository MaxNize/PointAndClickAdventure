# Licht im Zimmer

Das Zimmer kommt im Prolog, in Kapitel 1 und in Kapitel 2 vor, jedes Mal in der [Farbwelt](vertrag/farbwelten.md) seines Kapitels. Es ist einmal gebacken, in den blassen Farben von `vorlage`. Im Prolog fällt die Sonne tiefrot durchs runde Fenster und die Schatten sind schwarzviolett, in Kapitel 1 ist beides Silber und Blauviolett.

- **Schichten nach Rolle:** Der Tag liegt in `tag-sonne` (mit Abendrot, Fleckschein und dem Licht auf der Wäsche) und `tag-himmel`, der Abend in `abend`, die Tischlampe mit ihren Abprallern in `lampe`. Alle schaltet `licht.json`, die Lampe zusätzlich `lampe.json`. Das Grundlicht hat die Rolle `schatten`.
- **Splitter und Box haben keine Rolle:** `splitterschein` und `boxschein` leuchten in jeder Farbwelt gleich.
- **Der Abend ist kühl durch eigenes blaues Licht,** nicht durch eine Bildstimmung: `nachtluft` steht kräftig blau im Raum, wie im [Korridor](licht-korridor.md). `zimmer-abend` regelt nur Belichtung und Kontrast. Die Lampe bleibt die warme Insel, in Kapitel 1 halb so stark.
- **Die Aussicht ist je Farbwelt gemalt** (`assets-src/fenster-rund/view.ts`) und nimmt Himmel und Farben aus der des Korridors: `glut` und `abend` im Prolog, `silber` und `silbernacht` in Kapitel 1, `schwefel` und `schwefelnacht` in Kapitel 2. Der Himmel ist so verschoben, dass Sonne und Mond an ihrem Platz in diesem Fenster stehen, `DRIFT` wählt andere Wolken. Eine Änderung an den Farben des Korridors ändert deshalb auch dieses Fenster, und das Zimmer braucht neues Licht.
