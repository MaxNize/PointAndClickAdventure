# Licht im Prüfungssaal

Der Prüfungssaal kommt im Prolog und in Kapitel 1 vor, jedes Mal in der [Farbwelt](vertrag/farbwelten.md) seines Kapitels. Er ist einmal gebacken, in den blassen Farben von `vorlage`. Im Prolog sinkt die Sonne tiefrot hinter die Stadt und die Schatten sind schwarzviolett, in Kapitel 1 ist der Tag silbern.

- **Schichten nach Rolle:** Jeder Stand der Sonne hat seine Schicht, `sonne-1` bis `sonne-3` (`sonne-4` teilt sich die letzte). `tag-himmel` trägt das Licht vom Himmel für alle Stände, `abend` Mond und Nachtluft. In `daemmerung` leuchten Gläser und Tränke, sie haben keine Rolle und bleiben in jeder Farbwelt gleich, ebenso der Splitter.
- **Der Abend ist kühl durch eigenes blaues Licht** (`nachtluft`), nicht durch eine Bildstimmung, wie im [Korridor](licht-korridor.md). Die Stimmungen des Saals regeln nur Belichtung und Kontrast.
- **Leuchtet der Splitter auf,** färbt `splitterstrahl` die Wand klar grün. Er hat weniger Rot und Blau als der Splitter, sonst wirkte der rötliche Putz grau oder türkis. Mehr als Stärke 28 nimmt dem Raum das Violett, der Splitter selbst soll das hellste Grün bleiben.
- **Kupfer und Zinn** müssen in jeder Farbwelt zu unterscheiden sein. Unter reinem Rot sehen beide gleich aus, deshalb liegt `kupferglanz` immer auf den Figuren am Tisch: fast weiß, ohne Rolle, 1,3 m weit.
- **Der Himmel** (`assets-src/fenster-saal/sky.ts`) ist eine Bahn je Farbwelt: unten der Taghimmel des Korridors, oben sein Nachthimmel. Sie sinkt mit der Sonne. Die Sonne ist gemalt, als Leuchtfläche würde sie pfirsichfarben. Eine Änderung an den Farben des Korridors ändert auch dieses Fenster, der Saal braucht dann neues Licht.
- **Die Landschaft** hat je Stand und Farbwelt einen Satz Farben (`ENDS` in `scenery.ts`). Kapitel 1 kennt nur die Stände 5 bis 8 (`SHOWN` in `painting.ts`): die letzte Sonne in Woche 19 und die Dämmerung. **Zeigt ein Kapitel auch die früheren Stände, ergänze sie dort,** sonst steht im silbernen Saal eine rote Landschaft.
