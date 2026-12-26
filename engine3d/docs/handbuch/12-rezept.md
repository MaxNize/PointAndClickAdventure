# Ein Rezept anlegen

Ein Rezept ist eine JSON-Datei, kein Code. Beispiel: `hauptspiel/content/recipes/klaerwasser.json`.

1. **Gegenstand:** `hauptspiel/content/items/<id>/` gibt es mit `"type": "alchemie"`, samt [Modell fürs Inventar](../vertrag/gegenstand.md).
2. **Datei:** `hauptspiel/content/recipes/<id>.json` mit Name, Zutaten, Wirkung und Seite, Felder und Längen im [Vertrag](../../../docs/architektur/asset-vertrag/gegenstand.md#rezept). Zutaten und Zeitpunkt stehen in der [Gegenstandsliste](../../../docs/creative/story/game/gegenstandsliste.md#rezepte). Eine Seite je Rezept, alte Seiten bleiben, wo sie sind.
3. **Meilenstein:** `unlockedBy` nennt das Flag, das die Szene setzt, in der die Spielfigur das Rezept lernt. Setzt niemand es, meldet die Prüfung `content.flag-never-set`.
4. **Lösungsweg:** In `walkthrough.json` steht der Schritt `{ "do": "craft", "recipe": "<id>" }`, bevor der Gegenstand gebraucht wird.
5. **Prüfen:** `npm run check -- inhalt`, dann im Spiel `R` drücken und „Herstellen“ klicken.

## Was der Raum dazu zeigt

Soll sich beim Herstellen etwas im Raum ändern, hängt es an `{ "hasItem": "<id>" }`. Der Raum reagiert **erst, wenn das Buch zu ist**, sonst sähe es niemand (`src/app/afterBook.ts`). Wer beim Betreten schon hergestellt hat, findet alles fertig vor.

Vorlage ist der Prüfungstisch: In `world3d/pruefungssaal/effekte.json` füllt `klaerwasser-fuellt` das leere Glas, in `szenen.json` lässt `klaerwasser-leuchtet` es leuchten, in `sounds.json` gibt `klang-klaerwasser-fuellt` den Klang dazu. Keine dieser Dateien zählt zum [gebackenen Licht](../vertrag/licht.md#gebackenes-licht).
