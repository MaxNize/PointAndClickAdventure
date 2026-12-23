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
| leihzettel | Leihzettel mit Code aus Fach, Jahr und Regal | quest (Vorschlag) | 1 (Vorschlag) | [Memoria Pulvis](../../figuren/memoria-pulvis-geschichte-der-alchemie/memoria-pulvis-geschichte-der-alchemie.md) (Professorin für Geschichte der Alchemie), Woche 4 (Vorschlag, KI) | K1-R04 | Fabian, aus einem KI-Vorschlag |
| geschichtsbuch | Geschichtsbuch | quest (Vorschlag) | offen | Bibliothek, ausleihen für Geschichte der Alchemie | K1-R04, K1-R05 (Hinweis), K2-R10 | Fabian |
| heiltrank | Heiltrank | alchemie | – | Rezept aus der Heilkunde | K1-R06, mit `heilkraut` kombiniert | Fabian, aus einem KI-Vorschlag |
| bindeleim | Bindeleim | alchemie | – | Rezept ab dem Prolog *(Fabian, 2026-12-11)* | P-R01, K1-R01, K1-R02, K1-R05, K2-R04, K3-R01 (Konzept) | Fabian, aus einem KI-Vorschlag |
| klaerwasser | Klärwasser | alchemie | – | Rezept ab dem Prolog *(Fabian, 2026-12-11)* | P-R01, K1-R02, K1-R05, K1-R06, K1-R07, K2-R01, K2-R03, K2-R04, K2-R08, K3-R01 (Konzept) | Fabian, aus einem KI-Vorschlag |
| leuchtstein | Leuchtstein | alchemie | – | Rezept aus Woche 1 | K1-R03, K1-R04, K2-R01, K3-R01 (Konzept) | Fabian, aus einem KI-Vorschlag |
| box | Box der Mutter | quest | 1 | Abschiedsgeschenk von [Cura Lana](../../figuren/cura-lana-adoptivmutter/cura-lana-adoptivmutter.md) (Adoptivmutter) im Prolog | kein Rätsel. Vita öffnet sie an ihrem 18. Geburtstag am Ende von Kapitel 2, darin liegt der `brief-der-eltern` | Fabian |
| kupferkopf | Kopf der Kupferfigur | quest | 1 | P-R01, mit `klaerwasser` vom Zinnkörper gelöst | P-R01, mit `bindeleim` zum `pruefungsstueck` | Fabian, aus einem KI-Vorschlag |
| zinnkopf | Kopf der Zinnfigur | quest | 1 | P-R01, mit `klaerwasser` vom Kupferkörper gelöst | P-R01, der Prüfer nimmt ihn bei der Abgabe zurück. Mit `bindeleim` auf den Zinnkörper kleben ist freiwillig | Fabian, aus einem KI-Vorschlag |
| pruefungsstueck | Prüfungsstück: richtig zusammengesetzte kleine Figur, ganz aus Kupfer | quest | 1 | P-R01, entsteht beim Trennen und Neuverbinden in der Aufnahmeprüfung | P-R01, Abgabe in der Prüfung | Fabian, aus einem KI-Vorschlag |
| pruefungspreis | Prüfungspreis, Form offen | quest (Vorschlag) | 1 (Vorschlag) | Prüfung in Semester 1, Woche 19 (K1-R05) | K1-R08 | Fabian |
| brief-kranke-mutter | Brief über die kranke Mutter | quest (Vorschlag) | 1 (Vorschlag) | [Iuvare Sal](../../figuren/iuvare-sal-professor-alchemie/iuvare-sal-professor-alchemie.md) (Professor für Alchemie) gibt ihn in Woche 6 weiter | K1-R07 | Fabian |
| abgebrochener-schluessel | Stück des zerbrochenen Schlüssels | quest (Vorschlag) | 5, eins je Stück *(Fabian, 2026-12-23)* | Professorenzimmer, Woche 1, verstreut *(Fabian, 2026-12-23)* | K1-R01, im Puzzle zusammengesetzt, dann mit `bindeleim` zum `lagerschluessel` | Fabian, aus einem KI-Vorschlag |
| lagerschluessel | Schlüssel zum Materiallager | quest (Vorschlag) | 1 (Vorschlag) | K1-R01 aus den fünf Stücken und Bindeleim, nur wenn richtig zusammengesetzt, bleibt danach bei [Creare Creta](../../figuren/creare-creta-professor-alchemie-techniken/creare-creta-professor-alchemie-techniken.md) (Professor für Alchemie-Techniken) | K1-R01 | Fabian, aus einem KI-Vorschlag |
| lagernotiz | Notiz: Zugang zum Materiallager mit Erlaubnis des Professors | quest (Vorschlag) | 1 (Vorschlag) | Professor für Alchemie-Techniken nach K1-R01, er darf den Schlüssel nicht hergeben | K1-R06, K2-R06 | Fabian |
| heilkraut | Heilkraut von zu Hause | quest (Vorschlag) | 1 (Vorschlag) | Dank von [Salus Herba](../../figuren/salus-herba-schueler-mit-kranker-mutter/salus-herba-schueler-mit-kranker-mutter.md) (Schüler mit kranker Mutter) aus K1-R07 | K1-R06, mit `heiltrank` kombiniert | Fabian, aus einem KI-Vorschlag |
| starker-heiltrank | Starker Heiltrank | quest (Vorschlag) | 1 (Vorschlag) | Kombination aus `heiltrank` und `heilkraut` im Inventar, kein Rezept | K1-R06 | Fabian, aus einem KI-Vorschlag |
| krankenliste | Abschrift: Namen der Schwermütigen im Krankenflügel | quest | 1 | K2-R02, für [Cognitio Gutta](../../figuren/cognitio-gutta-professor/cognitio-gutta-professor.md) (der Professor) aufgeschrieben | K2-R08 | Fabian, aus einem KI-Vorschlag |
| notizbuch-bruder | Notizbuch von [Sonorum Penna](../../figuren/sonorum-penna-bruder-der-zimmerpartnerin/sonorum-penna-bruder-der-zimmerpartnerin.md) (Bruder der Zimmerpartnerin) | quest | 1 | Sachen des Bruders, freigelegt in K2-R04 | K2-R04, K2-R05 (Hinweis) | Fabian, aus einem KI-Vorschlag |
| holzkeil | Holzkeil | quest | 1 | Materiallager, mit der `lagernotiz` | K2-R06 | Fabian, aus einem KI-Vorschlag |
| ~~notizen-kommunikator~~ | *Gestrichen (2026-12-13):* Vita findet die Verdächtigen ohne den Kommunikator, die Anhörung gibt es nicht mehr *(Fabian, OP-89, OP-86)* | – | – | – | – | Fabian |
| plakette | Vitas Plakette mit ihrem Gebetsnamen | quest (Vorschlag) | 1 (Vorschlag) | trägt Vita seit ihrem ersten Gebet, alle haben eine | K3-R02 (Konzept) | Fabian, aus einem KI-Vorschlag |
| brief-der-eltern | Brief der Adoptiveltern aus der Box | quest (Vorschlag) | 1 (Vorschlag) | Box von [Cura Lana](../../figuren/cura-lana-adoptivmutter/cura-lana-adoptivmutter.md) (Adoptivmutter), an Vitas 18. Geburtstag am Ende von Kapitel 2 | K3-R02 (Konzept) | Fabian, aus einem KI-Vorschlag |

Rezeptbuch und Splitter stehen nicht in der Liste: Sie haben eine eigene Anzeige und liegen nicht im Inventar *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*.

## Rezepte

| Ergebnis (ID) | Zutaten | Freigeschaltet durch | Verwendet in | Von |
|---|---|---|---|---|
| bindeleim | offen | im Rezeptbuch von Anfang an, Prolog *(Fabian, 2026-12-11)*. Wirkung zeigt der Professor in der ersten Vorlesung, Woche 1 | P-R01, K1-R01, K1-R02, K1-R05, K2-R04, K3-R01 (Konzept) | Fabian, aus einem KI-Vorschlag |
| klaerwasser | offen | im Rezeptbuch von Anfang an, Prolog *(Fabian, 2026-12-11)*. Wirkung zeigt der Professor in der ersten Vorlesung, Woche 1 | P-R01, K1-R02, K1-R05, K1-R06, K1-R07, K2-R01, K2-R03, K2-R04, K2-R08, K3-R01 (Konzept) | Fabian, aus einem KI-Vorschlag |
| leuchtstein | offen | Rezeptbuch, gezeigt in der ersten Vorlesung, Woche 1 | K1-R03, K1-R04, K2-R01, K3-R01 (Konzept) | Fabian, aus einem KI-Vorschlag |
| schattentinktur | offen | Vorlesung Fortgeschrittene Alchemie, Semester 3, Woche 1 *(Fabian, 2026-12-12)* | K2-R01, K2-R02, K2-R05, K2-R07, K2-R09 | Fabian, aus einem KI-Vorschlag |
| tarnlack | offen | ebenso | K2-R01, K2-R03, K2-R04, K2-R06 | Fabian, aus einem KI-Vorschlag |
| heiltrank | offen | Vorlesung Heilkunde, Semester 2 ab Woche 5 | K1-R06 | Fabian, aus einem KI-Vorschlag |

Rezepte sind unendlich oft herstellbar. Vita behält alle Gegenstände über die Semester, das Geschichtsbuch bis zum Abschluss *(Fabian, 2026-12-11)*.
