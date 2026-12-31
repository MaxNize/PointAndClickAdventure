# Licht im Labor

Ergänzt [Licht und Bild](licht-und-bild.md) um den Raum `kellerraum` aus Kapitel 3. Das Labor hat kein Fenster: In jedem Zustand gibt es genau eine Quelle, alles andere bleibt dunkel.

**Der Kalk trägt das Licht.** Hell sind nur die Wände, Figuren und Möbel stehen als Umriss davor. Die Rückwand bleibt zwischen Regal und Zylinder leer und glatt (`CLEAR` in `assets-src/kellerraum-huelle`), dort laufen die [Schattenbilder](vertrag/schattenbild.md).

## Zustände

Geschaltet wird in `licht.json`. Je Spielstand gilt höchstens einer der ersten drei, `src/world/labor.test.ts` zählt nach. Alle liegen als Schichten in einer Lichtdatei, ein zweites Backen braucht es nicht.

| Signal | Quelle | Schichten | Stimmung |
|---|---|---|---|
| `gespraech` | `lampe` auf dem Ständer, vorn rechts | `lampe`, `lampe-luft` | – |
| `dunkel` | keine, nur `streif` von links vorn | `dunkel` | `labor-dunkel` |
| `stein` | Leuchtstein in der Hand der Spielfigur | `stein` | `labor-stein` |
| `stein-hand` | kleiner Schein um den Stein, bevor er hell wird | – | – |
| `abend` | hält die kalte Kante der Figuren an | – | – |

- **Die Lampe** (`lampe`) sitzt in ihrer Flamme, 1,25 m über dem Boden und schräg vor den Figuren. So wirft sie große Schatten an die Rückwand, links neben die freie Fläche. Ein Test rechnet die Richtung nach. Sie flackert nicht: Bei Schatten dieser Größe wäre jede Regung unruhig.
- **`streif` geht aus, sobald der Stein leuchtet.** Er zeigt im Dunkeln nur Kanten. Danach ist der Stein das einzige Licht, `stein-fuell` ahmt dessen Abpraller über dem Becken nach, damit man bis auf den Grund sieht.
- **`gesichtsschein`** steht zwischen den beiden Figuren und gilt nur ihnen. Dunkle Figuren antworten kaum auf Licht: Ohne ihn wären Gesicht und Hand im Gespräch schwarz. Er braucht einen Figurenplatz, deshalb ist `lampenschein` `roomOnly`.
- **Das Hauptlicht darf ganz aus sein.** Dann bleiben nur gebackenes Licht, getragenes Licht und der Schein auf den Figuren. Der Dunst geht mit der Lampe aus.

## Getragenes Licht

`stein` und `steinschein` hängen an der Übergabe `leuchtstein` in `szenen.json` ([Vertrag](vertrag/licht.md#getragenes-licht)). Die Spielfigur nimmt ihn erst in die Hand (`k3.r01.stein`), 3,5 s später geht das Licht an (`k3.r01.licht`). Vorher bewegt sich die Hand noch, und die Schatten jagten über die Wände. Weil es nur zwei Plätze für bewegliche Lampen gibt, beleuchtet `steinschein` auch den Stein selbst.

`stein` und `steinschein` haben keine Rolle: Leuchtfarben färbt keine [Farbwelt](vertrag/farbwelten.md) mit. Alle anderen Lampen haben eine.

## Kameras

| Ansicht | Wann |
|---|---|
| `becken` | nahe Ansicht am Becken, alle Griffe und die Spielfigur im Bild |
| `becken-grund` | Schnitt steil von oben, solange der Schlamm sinkt und wenn das Becken leer läuft. Über den vorderen Rand reicht der Blick aus `becken` nicht bis auf den Grund |
| `wand` | Schattenbilder |
| `gespraech-s5f-…` | Gespräch, beide Ansichten auf der Lampenseite |

`becken-grund` ist mit Absicht keine nahe Ansicht: Die ruhige Fahrt dorthin dauerte über 10 s, erlaubt sind 6. `src/world/laborSicht.test.ts` schickt Strahlen aus allen Kameras: Jedes Klickziel ist zu treffen, die Hefte liegen frei, und vor den Schattenbildern steht nichts.

## Fallen

- **`base.json`, `lights.json`, `licht.json` und `becken.json` zählen Zeichen für Zeichen zum gebackenen Licht.** Wer dort etwas ändert, backt neu. `cameras.json`, `sounds.json`, `szenen.json` und die Stimmungen nicht.
- **Kalkfahnen** (`assets-src/kellerraum-kalk`) sind flache Läufer dicht vor der Wand. Das Netz der Wand hat Felder von 25 cm und ist zu grob, um sie zu malen. Sie benutzen Länge und Saat ihrer Wand aus `kellerraum-huelle`: Ändert sich dort etwas, versinken sie im Putz.
- **`TOP` in `kellerraum-vordergrund`** endet knapp unter dem Gewölbe. Aus den heutigen Ansichten ist das nicht zu sehen, aus einer höheren schon.
