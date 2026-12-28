# Zusammenführung vom 2026-12-05

Was aus welcher Quelle übernommen wurde und was sich dadurch geändert hat. Quellen liegen im Archiv-Tag `archiv/creative-temp` (früher Branch `creative/temp`), Commit `fd0be01`.

## Übernommen

| Quelle | Teil | Ziel |
|---|---|---|
| Weltlore | Zeitrechnung, Zeitleiste | [timeline.md](../story/story-outline/timeline.md) |
| Weltlore | 1 Vor dem Meteor | [nationen.md](../story/story-outline/nationen.md), [alchemie.md](../story/story-outline/alchemie.md) |
| Weltlore | 2 Einschlag und das erste Beten | **ersetzt** durch das Intro vor dem Prolog |
| Weltlore | 3 Regeln der Alchemie | [alchemie.md](../story/story-outline/alchemie.md) |
| Weltlore | 4 Die Seele | [alchemie.md](../story/story-outline/alchemie.md), [figuren/gruenderfamilie](../figuren/gruenderfamilie/gruenderfamilie.md) |
| Weltlore | 5 Von der Religion zum Staat | [nationen.md](../story/story-outline/nationen.md) |
| Weltlore | 6 Was wer weiß | [nationen.md](../story/story-outline/nationen.md) |
| Weltlore | 7 Die Akademie und der Professor | [nationen.md](../story/story-outline/nationen.md), [figuren/cognitio-gutta-professor](../figuren/cognitio-gutta-professor/cognitio-gutta-professor.md) |
| Weltlore | 8 Die Splitter und der Plan | [ressourcen.md](../story/story-outline/ressourcen.md), [nationen.md](../story/story-outline/nationen.md) |
| Weltlore | 9 Die Homunkuli | [alchemie.md](../story/story-outline/alchemie.md), [kernidee-und-twist.md](../story/story-outline/kernidee-und-twist.md) |
| Weltlore | 10 Die Leeren, **ohne Marionetten** | [alchemie.md](../story/story-outline/alchemie.md) |
| Weltlore | 11 Vitas Herkunft | [figuren/vita](../figuren/vita/vita.md), [figuren/assentior-atramentum-vitas-vater](../figuren/assentior-atramentum-vitas-vater/assentior-atramentum-vitas-vater.md) |
| Weltlore | Noch offen, Logiklücken | nicht ausdrücklich übernommen, aber als offene Punkte in [offene-punkte.md](offene-punkte.md), weil sie wichtig sind |
| Änderungsvorschläge | Figuren, Welt | in die jeweiligen Dateien eingearbeitet |
| Änderungsvorschläge | „Was sich in der Story anpassen muss“ | in [storyoutline.md](../story/story-outline/storyoutline.md) und [figuren/mitschueler](../figuren/honor-plumbum-mitschueler/honor-plumbum-mitschueler.md) umgesetzt oder als offen markiert |
| Konzeptideen | Intro vor dem Prolog | [storyoutline.md](../story/story-outline/storyoutline.md), [figuren/bauer](../figuren/messis-terra-bauer/messis-terra-bauer.md) |
| Konzeptideen | Charakterkonzepte | je eine Datei in [figuren/](../figuren/README.md) |
| Story-Ordner | alle Entscheidungen, die dem Obigen nicht widersprechen | in allen Dateien, mit Frage-ID |
| Story-Ordner | offene Fragen mit Vorschlag | gekürzt in den Themendateien |
| Story-Ordner | Ideen aus `ki-plan.md` | als „Ideen (KI-Vorschlag)“ in den Figurendateien und Themendateien |
| `meta/kapitel-zitate.md` | ganz | [kapitel-zitate.md](kapitel-zitate.md), ME-01 bis ME-03 auf den entschiedenen Stand gebracht |

## Gestrichen

- **Marionetten.** Leere, die die Regierung weiter benutzt und die in Wahrheit dem Incendium dienen (Benedict, NA-11, KI-19, Ausgangsidee Punkt 23). Gestrichen beim Zusammenführen (Commit `9f33267`, Mahmud). Wer das entschieden hat, ist nicht festgehalten. Die Weltlore (Fabian, Abschnitt 10) und die Änderungsvorschläge (Fabian) behielten sie. Die „Fleischmarionette“ als Körper eines Homunkulus bleibt, das ist etwas anderes. **Benedict mitsehen, Fabian mitsehen.**
- **Selbstmord von Vitas Vater** (Benedict, Ausgangsidee Punkt 22, FG-02). Er lebt (Fabian).
- **„Der echte Hausmeister lebt leer in den Verliesen“** (KI-11). Er ist Gold im Tresor (Fabian).
- **„Der Professor gab dem Hausmeister Splitter, bis er leer war“** (FG-20). Der Hausmeister hat sich selbst leer gebetet (Fabian).
- **Splitter als Questbelohnung von Schule und Händlern** (RS-09). Nur noch die Regierung schenkt sie Talenten (Fabian).
- **„Der Mitschüler täuscht Leistung mit Splittern vor“** (ST-29) und die Frage, woher er sie hat (ST-34).
- **„400 bis 1000 Jahre“** (ZL-01). Jetzt 511 Jahre.
- **„Jeder hat nur einen Namen“** (Ausgangsidee Punkt 35). Seit NA-15 gibt es Vor- und Nachname.
- **Alte Namen** (Gernegroß, Kurt, Grombart …). Nur noch als Asset-Namen in [figuren/npc-pool](../figuren/npc-pool/npc-pool.md).

## Benedict mitsehen

Diese Punkte ändern Entscheidungen von Benedict. Er sollte zustimmen, bevor sie als endgültig gelten. Erledigte Punkte entfernt der Skill `mitsehen`.

1. Vitas Vater lebt (statt Selbstmord, FG-02).
2. Was der Professor weiß: Er weiß, dass der Meteor seine Mutter geleert hat, und ist von der Gründerfamilie belogen (statt „kennt die Ursache nicht“, KI-08 G1, KI-17). Seine drei Hoffnungen müssen neu gefasst werden (OP-15).
3. Wer Splitter verteilt: Regierung an Talente, der Professor nur auf Wunsch (statt Schule, Quests, Gönner, RS-09).
4. Die Leeren: Verliese nur für Leere, die niemand vermisst. Wer auffallen würde, wird Homunkulus (NA-11).
5. Wer vom Seelenverlust weiß: nur Gründerfamilie und enge Eingeweihte (NA-12).
6. Zeit seit dem Einschlag: 511 Jahre (ZL-01).
7. Marionetten gestrichen (NA-11, KI-19).
8. FG-17 (wer die Test-Splitter gibt) ist durch Weltlore 7 halb beantwortet. Benedict wollte das selbst klären.
9. Der Professor erfährt in Kapitel 6 vom Wesen und bereut (statt „weiß nichts vom Wesen“, KI-17). Er macht das Angebot weiter, aber aus eigenem Willen, er ist für den Meteor (EN-15). Ob das Wesen noch durch ihn spricht (KI-05), ist offen (OP-37). *(Mahmud und Fabian, OP-29, OP-26, 2026-12-09)*
10. Kapitel 3 hat keine neuen Rettungen, Gutta erzählt im Gespräch, wer ein Homunkulus ist (statt „In jedem Kapitel rettet man oder rettet nicht“). *(Fabian, 2026-12-12, OP-70)*
11. Das Angebot im Finale ist ewiges Leben mit unendlicher Macht durch Verbindung mit dem Meteor (statt Reichtum für Seele und Splitter, EN-15). *(Fabian, 2026-12-12, OP-36)*
12. Das Wesen spricht im Finale nicht durch den Professor (statt „Das Wesen spricht durch ihn“, EN-15). Sonst spricht es weiter nur durch andere (KI-05). *(Fabian, 2026-12-12, OP-37)*
13. Im Midas-Ende lebt Vita ewig als Hülle des Wesens in einer goldenen Welt (statt „so reich wie versprochen, in einer Welt ohne Menschen“, EN-06). *(Fabian, aus einem KI-Vorschlag, 2026-12-12, OP-78)*
14. Das Wesen meldet sich bei Vita als fremder Text und spricht in Kapitel 3 offen (statt „Spricht nie selbst, nur durch andere“, KI-05). *(Fabian, aus einem KI-Vorschlag, 2026-12-22, EN-23)* Neu dazu: In Guttas Labor (K3-R01) spricht es als Stimme in Vitas Kopf und kann lügen, erkennbar am „wir“ *(Fabian, teils aus KI-Vorschlägen, 2026-12-27)*.
15. Der Klassenclown *Dominae Feroces* ist die einzige Ausnahme von der Namensregel (NA-15). *(Fabian, aus einem KI-Vorschlag, 2026-12-22)*

## Fabian mitsehen

Diese Punkte ändern Fabians Weltlore oder schreiben ihm etwas zu, das er nicht selbst eingetragen hat. Er sollte zustimmen. Erledigte Punkte entfernt der Skill `mitsehen`.

1. Marionetten gestrichen. Weltlore Abschnitt 10 und die Änderungsvorschläge behielten sie.
2. Das Intro ersetzt Weltlore Abschnitt 2 („Der erste Beter stammt aus der Gründerfamilie“). Daraus entsteht OP-01.
3. Ergänzungen von Mahmud vom 2026-12-05 (Commit `fd0be01`) in Abschnitten der Weltlore, die mit *(Fabian)* überschrieben sind: wen die Regierung sucht und Vita als Kandidatin (Abschnitt 7), Homunkuli leben nur kurz und Vita als ewige Flamme (Abschnitt 9). Im Kanon stehen sie jetzt als *(Mahmud)*. Daraus entsteht OP-05.
4. Erweitertes Intro von Mahmud: Der Bauer wird zusammengeschlagen, der Adel führt die Gebetssteuer ein und wird zur Regierung (Schritte 3 und 6 bis 9).

## Neu beim Zusammenführen erkannt

Siehe [offene-punkte.md](offene-punkte.md). Die wichtigsten:

- **OP-01:** Intro und Weltlore widersprechen sich, wer der erste Beter ist und wie die Gründerfamilie entsteht.
- **OP-05:** Homunkuli leben nur kurz, der Hausmeister ist aber schon vor Spielbeginn ersetzt.
- **OP-06:** Woher Vita etwa zwei Splitter pro Kapitel bekommt.
- **OP-10:** Ist Vitas Familie arm (Schulbully) oder bezahlt (Adoptiveltern)?
- **OP-19:** Die Mutter des Professors betete „jeden Tag“, die Regel erlaubt einmal pro Woche. Entschieden: Sie brach die Regel heimlich *(Fabian, 2026-12-23)*.

## Auffälligkeiten in den alten Dokumenten

Aus `00-momentaner-stand.md`, hier schon bereinigt, in den alten Quellen im Archiv noch nicht:

1. `00-ausgangsidee.md` Punkt 35 sagt „nur ein Name“, seit NA-15 sind es zwei.
2. AL-04, EN-03, PL-09, FG-08, NA-09 sprechen noch von „Professor Gernegroß“ und alten NPC-Namen. Die Assets auch.
3. In `07-figuren.md` enden FG-16 und FG-14 mit „Antwort: offen“, obwohl entschieden.
4. `meta/kapitel-zitate.md` führte ME-01 als offen.
