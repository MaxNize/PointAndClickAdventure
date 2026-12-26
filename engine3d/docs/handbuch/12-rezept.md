# Ein Rezept anlegen

Ein Rezept ist eine JSON-Datei, kein Code. Beispiel: `hauptspiel/content/recipes/klaerwasser.json`.

1. **Gegenstand:** `hauptspiel/content/items/<id>/` gibt es mit `"type": "alchemie"`, samt [Modell fürs Inventar](../vertrag/gegenstand.md).
2. **Datei:** `hauptspiel/content/recipes/<id>.json` mit Name, Zutaten, Wirkung und Seite, Felder und Längen im [Vertrag](../../../docs/architektur/asset-vertrag/gegenstand.md#rezept). Zutaten und Zeitpunkt stehen in der [Gegenstandsliste](../../../docs/creative/story/game/gegenstandsliste.md#rezepte). Eine Seite je Rezept, alte Seiten bleiben, wo sie sind.
3. **Meilenstein:** `unlockedBy` nennt das Flag, das die Szene setzt, in der die Spielfigur das Rezept lernt. Setzt niemand es, meldet die Prüfung `content.flag-never-set`.
4. **Lösungsweg:** In `walkthrough.json` steht der Schritt `{ "do": "craft", "recipe": "<id>" }`, bevor der Gegenstand gebraucht wird.
5. **Prüfen:** `npm run check -- inhalt`, dann im Spiel `R` drücken und „Herstellen“ klicken.

## Was der Raum dazu zeigt

Soll sich beim Herstellen etwas im Raum ändern, hängt es an `{ "hasItem": "<id>" }`. Der Raum reagiert **erst, wenn das Buch zu ist**, sonst sähe es niemand (`src/app/afterBook.ts`). Stellt jemand in einem Zug zweierlei zum ersten Mal her, folgt das zweite 0,8 s nach dem ersten. Wer beim Betreten schon hergestellt hat, findet alles fertig vor.

Vorlage ist der Prüfungstisch: In `world3d/pruefungssaal/effekte.json` füllt `klaerwasser-fuellt` das leere Glas, in `szenen.json` lässt `klaerwasser-leuchtet` es leuchten, in `sounds.json` gibt `klang-klaerwasser-fuellt` den Klang dazu. Beim ersten Mal [fährt die Kamera an den Tisch](#an-den-prüfungstisch) und bleibt, bis das Glas voll ist. Keine dieser Dateien zählt zum [gebackenen Licht](../vertrag/licht.md#gebackenes-licht).

## An den Prüfungstisch

`src/hauptspiel/pruefung/tableCamera.ts`, im Prüfungssaal des Hauptspiels. Entsteht ein Trank zum ersten Mal, fährt die Kamera nach dem Zuklappen des Rezeptbuchs in 2,6 s an den Tisch, wartet, bis die Flasche voll ist und leuchtet, und kehrt ruhig zurück, zusammen rund 6 s. Stellt jemand beides in einem Zug her, ist es eine Fahrt, und die Flaschen füllen sich nacheinander.

- **Bild:** Ansicht `flaschen` in `cameras.json` des Saals. Welche Flaschen es gibt und wie lange sie brauchen, liest die Szene aus den Signalen mit `hasItem` und `liquid`.
- **Eingaben:** Das Spiel nimmt weiter Befehle an. Jeder schickt die Kamera nach Hause, ebenso ein Fenster, ein Gespräch oder das wieder geöffnete Buch.
- **Vita:** Steht sie vor den Flaschen, tritt sie an ihren Platz am Tisch. Sonst bleibt sie, wo sie ist.
- **Keine Fahrt** gibt es in anderen Räumen und bei jeder weiteren Portion.
- **Bewegung verringern:** ein stehendes Bild zwischen zwei Schnitten.
- `tableCamera.test.ts` prüft Dauer, Ruhe, volle Flaschen und freie Sicht von jedem Platz vor dem Tisch.
