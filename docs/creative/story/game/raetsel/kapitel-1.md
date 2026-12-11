# Rätsel: Kapitel 1, Einleben in der Akademie

**Kapitel:** [kapitel-1.md](../kapitel-1.md) · **Kürzel:** K1

Aufgenommen sind die Stellen, die im Kapitel schon als Rätsel oder Aufgabe stehen *(Fabian, 2026-12-10)*. Alle Rätsel sind Entwürfe. Leere Felder sind noch nicht entworfen und stehen unter [Offen](#offen).

**Umfang:** Das Kapitel hat kleinere Rätsel und Rätsel mit mehr Umfang. Bibliothek, Botengang und Tausch sind kleinere Rätsel. Mehr Umfang haben K1-R02, K1-R03 und K1-R06 *(Fabian, 2026-12-11)*.

## Rätselkette

Entwürfe gestrichelt, bestätigte Rätsel durchgezogen. Die Rätsel folgen meist dem Ablauf der Wochen. Über Gegenstände hängen bisher K1-R04 an K1-R05, K1-R05 an K1-R08 und die Rezepte aus Woche 1 an K1-R07.

```mermaid
flowchart LR
  zimmer[Ort: Professorenzimmer] -.-> K1_R01{{K1-R01 Suche nach dem Professor}}
  K1_R01 -.-> vorlesung[Vorlesung Alchemie-Techniken]
  vorlesung -.-> K1_R02{{K1-R02 Transmutation des Mitschülers}}
  K1_R02 -.-> rettung1[Rettung 1: Mitschüler, nur ohne Splitter]
  kruemel[splitterkruemel] -.-> K1_R03{{K1-R03 Projekt mit dem Klassenclown}}
  K1_R03 -.-> rettung2[Rettung 2: Clown, wenn Vita den Splitter nimmt]
  bibliothek[Ort: Bibliothek] -.-> K1_R04{{K1-R04 Bücher in der Bibliothek}}
  K1_R04 -.-> buch[geschichtsbuch]
  buch -.-> K1_R05
  brief[brief-kranke-mutter] -.-> K1_R07{{K1-R07 Botengang}}
  rezepte1[Rezept aus Woche 1, offen] -.-> K1_R07
  K1_R07 -.-> rettung4[Rettung 4: Schüler mit kranker Mutter]
  K1_R05 -.-> preis[pruefungspreis]
  preis -.-> K1_R08{{K1-R08 Tausch}}
  vorlesung -.-> K1_R08
  K1_R08 -.-> rettung6[Rettung 6: Schüler mit Schulden der Familie]
  K1_R02 -.-> K1_R05{{K1-R05 Prüfung}}
  K1_R05 -.-> rettung5[Rettung 5: ehrgeiziger Mitschüler]
  K1_R05 -.-> st28[Mitschüler besteht aus eigener Kraft]
  heilkunde[Rezept heiltrank aus der Heilkunde] -.-> K1_R06{{K1-R06 Heiltrank}}
  K1_R06 -.-> rettung7[Rettung 7: Freund des Verletzten]
```

## K1-R01 Suche nach dem Professor

**Status:** Entwurf *(Fabian, 2026-12-10)*

| Feld | Inhalt |
|---|---|
| Ziel | den Professor für Organisation finden, damit die Vorlesung Alchemie-Techniken beginnt *(Fabian)* |
| Ort | Professorenzimmer *(Fabian)* |
| Braucht | |
| Hinweis | |
| Lösung | |
| Ergebnis | Vita findet ihn, die Vorlesung beginnt: Normale Alchemie verwandelt nur in Gleichwertiges, der Meteor in Wertvolleres *(Fabian)* |
| Splitter | |
| Story | Semester 1, Woche 1, dritte Vorlesung. Das erste Rätsel des Spiels nach dem Prolog. |

## K1-R02 Transmutation des Mitschülers

**Status:** Entwurf *(Fabian, ST-28, 2026-12-10)*

| Feld | Inhalt |
|---|---|
| Ziel | dem [Mitschüler](../../../figuren/mitschueler/mitschueler.md) bei einer Transmutation helfen, mit der er kämpft *(Fabian)* |
| Ort | außerhalb der Vorlesung *(Fabian, 2026-12-10)*, Raum offen |
| Braucht | |
| Hinweis | |
| Lösung | |
| Ergebnis | ohne Splitter gelöst: Rettung 1, danach Nachhilfe *(Fabian, ST-28)* |
| Splitter | löst das Rätsel sofort. Dann betet der Mitschüler heimlich zu oft am Meteor und ist nach den Ferien ein Homunkulus *(Fabian, ST-30, ST-33)* |
| Story | Semester 1, Woche 2. Gerettet ist er nur, wenn Vita es ohne Splitter löst. Es zählt, *wie* Vita löst. |

## K1-R03 Projekt mit dem Klassenclown

**Status:** Entwurf *(Fabian, aus einem KI-Vorschlag, 2026-12-10)*

| Feld | Inhalt |
|---|---|
| Ziel | das Projekt in Trends in Alchemie mit dem [Klassenclown](../../../figuren/klassenclown/klassenclown.md) abschließen |
| Ort | Vorlesung Trends in Alchemie, Raum offen |
| Braucht | `splitterkruemel` (geliehen, unter Aufsicht), den Gegenstand nach Rezept, Rezept offen |
| Hinweis | |
| Lösung | Einer hält den Splitter und wünscht sich etwas, der andere bereitet den Gegenstand nach Rezept vor. Vita wählt, welchen Teil sie übernimmt. |
| Ergebnis | Vita nimmt den Splitter: Rettung 2. Der Clown nimmt ihn: Er will das Gefühl wieder, betet öfter, wird im Lauf des Schuljahres leer. |
| Splitter | Die Rettung kostet Vita selbst eine Splitter-Nutzung, was der Spieler erst am Ende versteht *(Fabian)* |
| Story | Semester 1, Woche 2. Es zählt, *wer* den Splitter anfasst. |

## K1-R04 Bücher in der Bibliothek

**Status:** Entwurf, kleineres Rätsel *(Fabian, 2026-12-11)*

| Feld | Inhalt |
|---|---|
| Ziel | die Geschichtsbücher für Geschichte der Alchemie abholen und ausleihen *(Fabian)* |
| Ort | Bibliothek *(Fabian)* |
| Braucht | Leihzettel mit Signatur, z. B. Fach und Jahr n. Ip *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |
| Hinweis | Ein Schild am Regal erklärt die Signaturen *(ebenso)* |
| Lösung | die Signatur lesen, Regal und Buch finden. Bringt nebenbei die Zeitrechnung der Welt bei *(ebenso)* |
| Ergebnis | `geschichtsbuch`, gibt später den Hinweis für K1-R05 *(ebenso)* |
| Splitter | |
| Story | Semester 1, Woche 4, vor dem Mobbing durch den Bully |

## K1-R05 Prüfung

**Status:** Entwurf *(Fabian, aus einem KI-Vorschlag, 2026-12-10)*

| Feld | Inhalt |
|---|---|
| Ziel | die Prüfungsaufgabe selbst lösen |
| Ort | Prüfungsraum |
| Braucht | |
| Hinweis | aus dem `geschichtsbuch` (K1-R04), was genau, ist offen *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |
| Lösung | |
| Ergebnis | Vita glänzt, während der Kommunikator nach Talenten sucht: Rettung 5, der ehrgeizige Mitschüler fällt nicht auf. Zugleich zeigt sich, ob der Mitschüler aus eigener Kraft besteht (ST-28). Vita bekommt den `pruefungspreis` für K1-R08 *(Fabian, 2026-12-11)*, fürs Bestehen, auch wenn sie sich zurückhält. Glänzen zählt nur für Rettung 5 *(Fabian, aus einem KI-Vorschlag, 2026-12-11)*. |
| Splitter | |
| Story | Semester 1, Woche 19. Zieht den Blick der Regierung noch stärker auf Vita. |

## K1-R06 Heiltrank

**Status:** Entwurf *(Fabian, aus einem KI-Vorschlag, 2026-12-10)*

| Feld | Inhalt |
|---|---|
| Ziel | nach einem Unfall in Alchemie-Techniken rechtzeitig einen Heiltrank brauen |
| Ort | |
| Braucht | Rezept `heiltrank` aus der Heilkunde, Zutaten offen |
| Hinweis | Die Heiltränke der [Heilkunde-Professorin](../../../figuren/heilkunde-professorin/heilkunde-professorin.md) stehen im Rezeptbuch, Heilkunde läuft ab Woche 5 |
| Lösung | |
| Ergebnis | `heiltrank`. Rettung 7: Der Freund des Verletzten wünscht sich die Heilung nicht am Meteor. |
| Splitter | |
| Story | Semester 2, Woche 6 |

## K1-R07 Botengang

**Status:** Entwurf, kleineres Rätsel *(Fabian, 2026-12-11)*

| Feld | Inhalt |
|---|---|
| Ziel | dem Schüler mit kranker Mutter einen Brief bringen: Seiner Mutter geht es besser *(Fabian)* |
| Ort | |
| Braucht | `brief-kranke-mutter`, den der [Professor für Alchemiekommunikation](../../../figuren/professor-alchemiekommunikation/professor-alchemiekommunikation.md) weitergibt *(Fabian)*. Ein Rezept aus Woche 1, welches, hängt an [OP-45](../../../meta/offene-punkte.md#op-45-was-kommt-ins-rezeptbuch) |
| Hinweis | Das Rezept steht im Rezeptbuch seit der ersten Vorlesung. Der Empfänger packt schon für die Heimreise: Es eilt, ohne Zeitlimit *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |
| Lösung | Der Brief ist unterwegs nass geworden, die Tinte verlaufen. Vita stellt die Schrift mit dem Rezept wieder her, Gleiches in Gleiches. Dann fragt sie herum, wer der Empfänger ist *(ebenso)* |
| Ergebnis | Rettung 4 |
| Splitter | |
| Story | Semester 1, Woche 6. Ohne Rettung fährt er heim und gibt in einem einzigen Gebet seine Seele für die Mutter. |

## K1-R08 Tausch

**Status:** Entwurf, kleineres Rätsel *(Fabian, 2026-12-11)*

| Feld | Inhalt |
|---|---|
| Ziel | dem Schüler mit Schulden der Familie im Tausch etwas Wertvolles geben *(Fabian)* |
| Ort | |
| Braucht | `pruefungspreis`, den Preis für die Prüfung aus K1-R05 *(Fabian, 2026-12-11)*. Nicht die Box der Mutter: Sie ist das Abschiedsgeschenk, und in ihr liegt der Brief *(Fabian, 2026-12-11)* |
| Hinweis | die Regel aus Alchemie-Techniken (nach K1-R01): Ohne Meteor geht nur Gleichwertiges *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |
| Lösung | Vita versucht zuerst, Wertloses in Wertvolles zu verwandeln. Das scheitert mit klarer Rückmeldung. Sie gibt etwas Wertvolles her, das sie schon besitzt *(ebenso)* |
| Ergebnis | Rettung 6 |
| Splitter | würde den Wert steigern, kostet aber Seele und ist nicht nötig *(ebenso)* |
| Story | Semester 2, Woche 3, im Hauptablauf, nicht als Nebenaufgabe *(Fabian)*. Ohne Rettung meldet er sich als Talent, bekommt Splitter, wird leer. |

## Prüfung

| Prüfung | Ergebnis | Stand |
|---|---|---|
| Sackgassen | R08 braucht den `pruefungspreis` aus R05. Den gibt es fürs Bestehen, auch wenn Vita sich zurückhält *(Fabian)*: keine Sackgasse. Sonst kaum prüfbar, weil Braucht und Lösung oft leer sind. R02 mit Splitter verliert den Mitschüler: gewollte Folge, keine Sackgasse. R03: Der Krümel ist geliehen, er darf nach der Stunde fehlen. | 2026-12-11 |
| Ungenutzte Gegenstände | `geschichtsbuch` hat jetzt einen Zweck (Hinweis in R05). Von den Rezepten aus Woche 1 braucht R07 eines. Welche es gibt und wofür die übrigen sind, ist offen (OP-45). | 2026-12-11 |
| Fairness | Hinweise gibt es bei R04, R06, R07, R08. R05: Was im Geschichtsbuch steht, ist offen. R01 bis R03 ohne Hinweis. R08 ist ohne Splitter lösbar. R03: Ohne Splitter lösbar (Vita bereitet vor), die Rettung des Clowns kostet aber eine Splitter-Nutzung. Das ist gewollt *(Fabian)*. R06 „rechtzeitig“: ob es echten Zeitdruck gibt, ist offen. | 2026-12-10 |
| Umfang | 8 Rätsel: 6 in Semester 1 (R01 bis R05, R07), 2 in Semester 2 (R06, R08). R04, R07, R08 sind kleinere Rätsel, R02, R03, R06 haben mehr Umfang *(Fabian)*. Dazu 9 Rettungen, 3 davon (Nr. 3, 8, 9) nur als Entscheidung im Dialog. Semester 2 bleibt mit 2 Rätseln dünner. Schätzung für Kapitel 1: etwa 2 Stunden beim ersten Durchspielen. Die Länge passt, beide Semester bleiben *(Fabian, 2026-12-11)*. Weniger Rettungen im MVP sind eine Idee (IDEE-04). | 2026-12-11 |
| Gegenstandsregeln | `splitterkruemel`, `brief-kranke-mutter` und `pruefungspreis` als Questgegenstände mit Höchstmenge 1 (Vorschlag). Der Preis muss über die Ferien im Inventar bleiben. `heiltrank` aus einem Rezept, kein Rezept erzeugt einen Questgegenstand. Bisher keine Verstöße. | 2026-12-11 |
| Engine | Keine neuen Funde. R02 und R03 brauchen Zähler und Flags, die schon in [engine-bedarf.md](../../../meta/engine-bedarf.md) stehen. Zeitdruck bei R06 käme dazu, falls gewollt. | 2026-12-10 |

## Offen

- **Mit welchem Rätsel fangen wir an?** Vorschlag (KI): K1-R02, weil die erste Rettung und ST-28 daran hängen. R01 kommt im Spiel zwar zuerst, steht aber für keine Rettung.
  **Antwort:**
- **Heißt „rechtzeitig“ bei K1-R06 echter Zeitdruck?** Ein Zeitlimit wäre unfair für P-02 und bräuchte eine Engine-Funktion. Vorschlag (KI): nur erzählt, ohne Zeitlimit.
  **Antwort:**
- **Sind die Rezepte aus der ersten Vorlesung Werkzeuge für spätere Rätsel?** Sonst haben sie keinen Zweck. Stand: Eines braucht R07 *(Fabian, 2026-12-11)*. Was ins Rezeptbuch kommt, betrifft mehrere Kapitel: [OP-45](../../../meta/offene-punkte.md#op-45-was-kommt-ins-rezeptbuch). Vorschlag (KI): Die übrigen werden in R01 oder R02 gebraucht.
  **Antwort:**

## Ideen (KI-Vorschlag)

Auf Bitte von Fabian (2026-12-11), nicht entschieden. Übernommene Ideen stehen in den Rätseln, das Abschiedsgeschenk für K1-R08 ist verworfen (es ist die Box).

- **K1-R04, ein Buch fehlt:** Der Schulbully hat eines versteckt. Leitet direkt in das Mobbing danach über.
- **K1-R07, vertauschte Briefe:** Fynn, der Botenjunge aus dem [NPC-Pool](../../../figuren/npc-pool/npc-pool.md), hat Briefe vertauscht. Vita ordnet sie anhand der Siegel.
- **K1-R08, Form statt Wert:** Vita hat etwas Wertvolles in einer Form, die die Familie nicht nutzen kann, z. B. Schmuck. Mit einem Rezept wandelt sie es gleichwertig in etwas um, das die Gläubiger annehmen.
