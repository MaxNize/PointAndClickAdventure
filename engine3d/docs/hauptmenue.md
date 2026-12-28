# Hauptmenü „Horizont“

Nach dem Laden zieht sich das Licht des Raums auf die Linie zurück ([Ladebildschirm](ladebildschirm.md)), und aus ihr geht der Horizont auf. Der Name „Memento Auri“ steht als Scherenschnitt darauf, sein Schatten läuft auf den Betrachter zu. Das Licht wandert zum gewählten Punkt. Hauptspiel und Kapitel 1 zeigen dieses Menü, die Demo behält ihr Kabinett.

| Datei in `src/hauptspiel/` | Inhalt |
|---|---|
| `title/Title.tsx`, `title/ways.ts` | Laden und Menü in einem Bauteil, dazu die Regeln, wann Raum, Licht und Punkte zu sehen sind |
| `menu/entries.ts` | die Punkte je Ansicht |
| `menu/useMenu.ts`, `menu/Menu.tsx` | Zustand und Darstellung unter der Linie, Rückfrage, Sätze zum Spielstand |
| `menu/panels.tsx`, `menu/sound.ts` | Ton: Die Linie ist der Regler |
| `menu/credits.ts` | Namen der Mitwirkenden. Ist die Liste leer, gibt es den Punkt nicht |
| `menu/graphics.css` | Kleid des Grafikfensters, solange das Menü steht |
| `menu/horizon/` | Himmel, Boden, Schatten und Lichtbahnen |
| `brand/` | Schriftzug, Menüwörter und Zeichen. Neues Wort: `tools/brand/build.mjs` |

## Regeln

- **Mit Spielstand** steht „Fortsetzen“ vorn und gilt ab `ready`, auch mitten im Übergang. Danach blendet das Bild in 0,4 s ins Spiel aus, ohne Eröffnung. „Neues Spiel“ fragt nach, der Fokus liegt auf „Abbrechen“.
- **„Laden“** steht da, sobald es außer dem automatischen einen Stand gibt, der lädt. Es öffnet die Liste des [Pausenmenüs](vertrag/spielstand.md#pausenmenü-und-plätze), das dieselbe Linie und dieselbe Schrift hat.
- **Ohne Spielstand** geht nach „Neues Spiel“ das Licht unter, bis nur die Linie bleibt. Auf ihr beginnt die [Eröffnung](eroeffnung.md).
- **Stand lädt nicht, oder der Start ist gescheitert:** Der Grund steht im Bild, dazu „Neues Spiel“, siehe [Spielstand](vertrag/spielstand.md#was-der-titel-bekommt).
- **Bewegt werden nur `transform` und `opacity`.** Ausnahme sind die Lichtbahnen (`horizon/rays.ts`): eine kleine Zeichenfläche, die nur arbeitet, solange das Licht wandert, und nie beim Laden. Gibt der Browser keine her, steht das Menü ohne sie (`menu.no-canvas`).
- **Nichts verraten:** Das Menü deckt ganz und zeigt nichts aus der Eröffnung.

## Die Engine hinter dem Menü

Solange der Titel deckt, zeichnet die Engine nicht, und die Räume sind still (`src/app/behindTitle.ts`). Die übrigen Räume übersetzen weiter. Nach dem Laden, nach jeder Änderung an der Grafik und nach einem Wechsel der Spielfigur zeichnet sie noch 12 Bilder, damit nichts erst in der Eröffnung übersetzt. In diesen Bildern laufen auch Tiefenschärfe und Lichtbahnen mit (`render(true)` in `src/render/pipeline.ts`). Die Eröffnung beginnt mit Tiefenschärfe, und ohne das entstanden neun Programme erst nach dem Klick. Aus demselben Grund haben Figuren und Türen Spiegelung und Messpunkte von Anfang an, auch wenn der erste Raum kein eigenes Licht hat (`unlit` in `src/features/light/index.ts`). Sonst übersetzten sie neu, sobald der erste Raum mit Licht lädt, und das Bild stand nach „Neues Spiel“ bis zu acht Sekunden. Mit dem Klick zeichnet sie sofort wieder, vor einem neuen Spiel also 0,9 s, bevor der Titel ausblendet. `npm run e2e:menue` zählt, was vom Klick bis zum Ende der Eröffnung erst beim Zeichnen übersetzt. Soll: nichts. Was danach im Spiel entsteht, zählt es nicht, denn dann übersetzen die übrigen Räume weiter.

**Klicks warten höchstens einen kurzen Schritt:** Mit Spielstand beginnt es meist nicht auf dem Vorplatz, er kommt dann erst hinter dem Menü dazu. Karten und Netze seiner Kulisse rechnen zusammen über eine Sekunde, am Stück stand der Hauptfaden so lange. Deshalb rechnet sie in Schritten (`build` in `src/hauptspiel/forecourt/index.ts`), siehe [Räume](raeume.md#für-pakete).

**Ton:** Beim Loslassen des Reglers klingt ein vorhandener Ton aus dem Rezeptbuch (`trank-klar`), so laut wie ein Raum des Spiels. Einen Schalter „Musik“ gibt es erst, wenn ein Raum Musik hat, das prüft `menu.test.ts`.

## Ansehen, ohne die Welt zu laden

Dieselbe Seite wie beim Laden: `/entwurf/laden.html`, z. B. mit `stand=1&spielstand=da`. `bestaetigt=1` zeigt das schon bestätigte neue Spiel. „Neues Spiel“ führt in die ersten Sekunden der Eröffnung, ohne 3D.
