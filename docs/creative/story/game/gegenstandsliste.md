# Gegenstandsliste

Alle Gegenstände und Rezepte, die im Spiel vorkommen, über alle Kapitel. Begriffe und Regeln stehen in [gegenstaende.md](gegenstaende.md), die Rätsel in [raetsel/](raetsel/README.md). Der Skill `raetsel` pflegt die Liste und prüft damit auf ungenutzte Gegenstände.

- **ID:** Kleinbuchstaben und Bindestriche, Umlaute als `ae`, `oe`, `ue`, `ss`. So heißt der Gegenstand später auch unter `content/`.
- **Typ:** `alchemie` (über ein Rezept herstellbar, beliebig oft) oder `quest` (feste Menge, nicht herstellbar).
- **Höchstmenge:** nur bei Questgegenständen (FA-G-07).
- **Verwendet in:** Rätsel-IDs. Ein Gegenstand ohne Eintrag hier ist ungenutzt, außer er ist als falsche Fährte markiert.

## Gegenstände

| ID | Name | Typ | Höchstmenge | Herkunft | Verwendet in | Von |
|---|---|---|---|---|---|---|
| splitterkruemel | Splitterkrümel | quest (Vorschlag) | 1 (Vorschlag) | für die Stunde in Trends in Alchemie geliehen, unter Aufsicht | K1-R03 | Fabian, aus einem KI-Vorschlag |
| geschichtsbuch | Geschichtsbuch | quest (Vorschlag) | offen | Bibliothek, ausleihen für Geschichte der Alchemie | K1-R04, K1-R05 (Hinweis) | Fabian |
| heiltrank | Heiltrank | alchemie | – | Rezept aus der Heilkunde | K1-R06 | Fabian, aus einem KI-Vorschlag |
| pruefungspreis | Prüfungspreis, Form offen | quest (Vorschlag) | 1 (Vorschlag) | Prüfung in Semester 1, Woche 19 (K1-R05) | K1-R08 | Fabian |
| brief-kranke-mutter | Brief über die kranke Mutter | quest (Vorschlag) | 1 (Vorschlag) | Professor für Alchemiekommunikation gibt ihn in Woche 6 weiter | K1-R07 | Fabian |

## Rezepte

| Ergebnis (ID) | Zutaten | Freigeschaltet durch | Verwendet in | Von |
|---|---|---|---|---|
| heiltrank | offen | Vorlesung Heilkunde, Semester 2 ab Woche 5 | K1-R06 | Fabian, aus einem KI-Vorschlag |
