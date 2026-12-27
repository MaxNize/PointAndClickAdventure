# Licht in der Bibliothek

Ergänzt [Licht und Bild](licht-und-bild.md). Farben und Stil folgen dem [Lehrsaal](licht-lehrsaal.md): silbernes Licht, direkt so geschrieben, ohne `look.palette`.

**Ein Buch macht das Licht.** Durch eine Luke in der Decke fällt ein Strahl auf das aufgeschlagene Buch auf dem Pult, und nur sein Abglanz zeigt die Regale. Leselampen gibt es hier nicht.

| Lampe | Aufgabe |
|---|---|
| `strahl` | Hauptlicht, steht 4 m über der Decke, damit Kreuz und Blatt der Luke scharf auf Pult und Teppich liegen. Seine Linie geht durch den schrägen Schacht (`HATCH` in `bibliothek-huelle/measures.ts`) |
| `abglanz` | bewegte Schatten, 30 cm vor dem Buch und knapp über der Platte. Wirft die Schatten von Fabula, von Vita und der Seite an die Wand. `decay` 0,35, sonst brennt das Pult aus und die Wand bleibt dunkel |
| `regalschein-links`, `-rechts` | gebacken: der Abglanz auf den Seitenregalen |
| `schein` | was der Teppich vor dem Pult zurückwirft |

- **Die Seite** (`pult.json`, Phase `lesen`) besteht aus vier Streifen, die aneinanderhängen: `pivot:seite` bis `seite-4`. So wölbt sie sich. Der Klang `fabula-blaettert` hängt an derselben Phase. Nach dem Wenden springt sie flach liegend in einem Bild zurück, darunter liegt auf beiden Seiten eine gleiche. Ihre Ruhewinkel folgen aus `TILT` in `bibliothek-pult/book.ts`, ein Test vergleicht beide.
- **Papier und Goldschrift:** Die Seiten sind `bild`, also ohne Raumlicht. `papier` wird im Strahl orange und sieht aus wie eine Lampe. Die Titel sind Messing, denn `gold` glüht im Abglanz wie Seelenlicht.
- **Höhe der Lampe:** Sie sitzt tiefer als die Spitze der stehenden Seite. Höher gestellt, bliebe der Schatten der Seite unten am Boden.
- **Freie Sicht für den Abglanz:** Rechts auf dem Pult bleibt alles unter 9 cm. Was höher ist, steht als Schatten vor den Regalen.
- **Regale:** Feines wirft keinen Schatten, das tun grobe Körper im Holz (`core` in `bibliothek-huelle/shelf.ts`).
- **Gitter zum Magazin** (`tuer-magazin`): Durch die Stäbe sieht man gemalte Flächen, denn der Nachbarraum steht noch nicht. Die dunkle hängt am Flügel, der Schein für das Magazin steht fest in der Öffnung. Das Gitter sitzt 29 cm tief in der Laibung, damit die Lampe `gitter` des Magazins dahinter Platz hat.
