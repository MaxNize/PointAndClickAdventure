# Licht in der Bibliothek

Ergänzt [Licht und Bild](licht-und-bild.md). Farben und Stil folgen dem [Lehrsaal](licht-lehrsaal.md): silbernes Licht, direkt so geschrieben (`look.palette` ist `albedo`). In Kapitel 2 und 3 färbt die Engine es über die Rollen um. Alle gebackenen Lampen liegen in einer Schicht und tragen deshalb dieselbe Rolle, `sonne`.

**Silber trotz rötlicher Stoffe:** Putz und Leder sind im Baukasten rötlich. Der Abglanz ist deshalb deutlich blauer als sein Eindruck (`#a0ccff`), der Putz kühl getönt und der Teppich aus `tafel` mit Fäden aus `eisen-matt`. `samt` bekäme rosa Haarspitzen, egal wie das Licht ist. Warm bleiben nur Pergament, Karteikarten und Messing.

**Ein Buch macht das Licht.** Durch eine Luke in der Decke fällt ein Strahl auf das aufgeschlagene Buch auf dem Pult, und nur sein Abglanz zeigt die Regale. Leselampen gibt es hier nicht.

| Lampe | Aufgabe |
|---|---|
| `strahl` | Hauptlicht, steht 4 m über der Decke, damit Kreuz und Blatt der Luke scharf auf Pult und Teppich liegen. Seine Linie geht durch den schrägen Schacht (`HATCH` in `bibliothek-huelle/measures.ts`) |
| `abglanz` | bewegte Schatten, 30 cm vor dem Buch und knapp über der Platte. Wirft die Schatten von Fabula, von Vita und der Seite an die Wand. `decay` 0,35, sonst brennt das Pult aus und die Wand bleibt dunkel |
| `regalschein-links`, `-rechts` | gebacken: der Abglanz auf den Seitenregalen |
| `schein` | was der Teppich vor dem Pult zurückwirft |

- **Die Seite** (`pult.json`, Phase `lesen`) besteht aus vier Streifen, die aneinanderhängen: `pivot:seite` bis `seite-4`. So wölbt sie sich. Die Klänge `seite-fliegt` und `fabula-blaettert` hängen an derselben Phase. Nach dem Wenden springt sie flach liegend in einem Bild zurück, darunter liegt auf beiden Seiten eine gleiche. Ihre Ruhewinkel folgen aus `TILT` in `bibliothek-pult/book.ts`, ein Test vergleicht beide.
- **Papier und Goldschrift:** Die Seiten sind `bild`, also ohne Raumlicht. `papier` wird im Strahl orange und sieht aus wie eine Lampe. Auch die Zeilen darauf sind `bild`, in blasser Tinte (`INK`) und feiner als 3 mm: Dunkel und dick sahen sie von Nahem wie Balken aus. Die Titel sind angelaufenes Messing (`TITLE` in `shelf.ts`), denn `gold` glüht im Abglanz wie Seelenlicht, blankes Messing wie lauter Lämpchen.
- **Höhe der Lampe:** Sie sitzt tiefer als die Spitze der stehenden Seite. Höher gestellt, bliebe der Schatten der Seite unten am Boden.
- **Freie Sicht für den Abglanz:** Rechts auf dem Pult bleibt alles unter 9 cm. Was höher ist, steht als Schatten vor den Regalen.
- **Regale:** Feines wirft keinen Schatten, das tun grobe Körper im Holz (`core` in `bibliothek-huelle/shelf.ts`).
- **Gitter zum Magazin** (`tuer-magazin`): Durch die Stäbe sieht man gemalte Flächen, denn der Nachbarraum steht noch nicht. Beide hängen am Flügel und schwingen mit auf. Der Schein für das Magazin besteht aus schrägen Streifen (`SLANT` in `tuer-magazin/view.ts`), die offen von der Bibliothek weg zeigen: Eine glatte Fläche sähe von dort aus wie ein helles Brett. Fest in der Öffnung stünde er der Kamera auf dem Rückweg im Bild. Das Gitter sitzt 29 cm tief in der Laibung, so liegt es im Schatten der Mauer.

## Regale, Tafeln und Vordergrund

- **Regale:** `shelfOf(id, zeilen, breite)` baut alle sechs. Mit einer Breite entsteht ein Seitenregal: gleicher Stil, Bücher nur in der mittleren und fernen Stufe, weil die Kamera ihnen nie nahkommt.
- **Leiter:** Sie bleibt dunkel und fällt nicht auf. Sie endet zwei Böden zu tief, die Schiene läuft vor der Kante des achten Bodens.
- **Lageplan und Schild** stimmen, zeigen aber keine Lösung: kein Pfeil, keine Markierung, kein Beispiel. Der Plan liegt so herum wie das Magazin, alle Gänge sind gleich gezeichnet. Das Schild trägt wörtlich, was Vita vorliest. Tests vergleichen beides mit `magazin/base.json` und `room.json`. Beide Tafeln sind aus `papier`, nicht aus `bild`, damit Vitas Schatten darüber wandert. Schrift steht als eigener Knoten vor dem Bogen, sonst verdeckt sie ihn zu dunklen Flecken.
- **Vordergrund** (`foreground.ts`): zwei Bücherstapel und zwei Lesetische, fast schwarz, höchstens 1 m hoch, zwischen x 3 und 7 frei. Freistehende Bücher baut `tome.ts`, sie sind von allen Seiten geschlossen. Bücher aus `kit/books.ts` haben keine Rückseite.

## Magazin

Dasselbe Silber, aber kühler in den Schatten. Das Hauptlicht trägt Vita: `strahl`, `schein` und `steinlicht` hängen am Leuchtstein in ihrer Hand ([Räume](inhalt-und-raeume.md), „Licht im Magazin“).

| Stand | Belichtung | Was trägt |
|---|---|---|
| Stein voll, `stein-schwach`, `stein-glimmt` | fällt je Stufe | der Stein, an der Rückwand stehen die Schatten |
| `stein-aus` | bleibt hoch | blaues Grundlicht und `gitter`: Die Lampe steht 1 m jenseits der Stäbe und legt sie als Fächer auf den Boden |

- **Wer wirft Schatten?** Die Karte des Steins entsteht beim Gehen in jedem Bild neu. Quader, Putz und Bodenplatten der Hülle haben deshalb `castShadow: false`. Dicht ist die Haut dahinter, sie trägt auch das Loch für die Tür. Nur die Vorderwände beider Räume haben keine Haut: Wer dort eine Lampe mit Schatten davorstellt, braucht erst eine.
- **Lampen:** Im Raum ist kein Platz für weitere Echtzeitlampen, `schein` und `steinlicht` belegen beide. Deshalb sind `lampe-1` und `lampe-2` gebacken. `lampe-1-auf` und `lampe-2-auf` haben je eine eigene Schicht, die beim Aufladen auf- und wieder abblendet.
- **Neu backen:** `tuer-magazin` steht in beiden Räumen, `tuer-bibliothek` auch im Lehrgang. Wer eine Tür ändert, rechnet beide Seiten neu.
