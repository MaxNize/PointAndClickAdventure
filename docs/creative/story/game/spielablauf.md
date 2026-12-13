# Spielablauf: Missionen und Aufgaben

Der ganze Spielablauf als Folge von Missionen und Aufgaben, so wie sie im Spiel angezeigt werden könnten. Die Story dahinter steht in [kapitel-1.md](kapitel-1.md), [kapitel-2.md](kapitel-2.md) und [kapitel-3.md](kapitel-3.md), die Rätsel in [raetsel/](raetsel/README.md).

**Entschieden:** Alles, was in den Kapiteln steht, kommt so ins Spiel, als Hauptaufgabe. Es gibt keine Nebenaufgaben *(Fabian, 2026-12-13)*.

**Vorschlag (KI):** Aufteilung in Missionen, Nummern und alle Aufgabentexte. Der Inhalt jeder Zeile kommt aus den Kapiteldateien. Was dort nicht steht, ist mit *(KI)* markiert. Ändert sich ein Kapitel, gilt das Kapitel. Diese Datei wird nachgezogen.

## Regeln

**Vorschlag (KI):**

- **Mission:** ein Abschnitt mit Titel, z. B. „Der erste Tag“. Darunter steht, wann sie spielt: Semester und Woche.
- **Aufgabe:** eine Zeile, die gerade zu tun ist. Immer genau eine Aufgabe ist aktiv. Ist sie erledigt, kommt die nächste.
- **Du-Form:** Aufgaben sprechen den Spieler an, z. B. „Geh zur Vorlesung“ *(Fabian, 2026-12-13)*.
- **Nichts verraten:** Eine Aufgabe sagt nur, was Vita tut, nie, wen sie rettet. Ob eine Rettung gelungen ist, erfährt der Spieler erst in Kapitel 3 von Gutta *(Fabian, OP-70)*. Wörter wie „Homunkulus“, „leer“ oder „Wesen“ kommen in Aufgabentexten nicht vor.
- **Nur, was Vita kennt:** Fremde heißen nach ihrer Rolle („dein Gruppenpartner“), bis sie vorgestellt sind *(NA-10)*.
- **Keine Sackgasse:** Jede Aufgabe lässt sich auf jedem Weg abschließen, mit oder ohne Splitter, mit jeder Wahl im Dialog (P-02). Die Wahl ändert nur die Folgen.
- **Keine Aufgabe:** Intro, Zwischensequenzen, Zeitsprünge und Kapitelzitate. Sie stehen in den Tabellen als *Szene*.

## Prolog: *Nigredo – Der erste Schnitt*

Nach dem Intro (Jahr 0, Standbilder, keine Aufgaben) und dem Zitat. 511 n. Ip.

| Mission | Nr. | Aufgabe im Spiel | Erledigt, wenn | Rätsel, Folgen |
|---|---|---|---|---|
| **P-M1 Ankunft** | P-A01 | Verabschiede dich von deiner Mutter. | Gespräch zu Ende, die Box ist im Inventar | – |
| | P-A02 | Folge Professor Gutta. | Vita ist im Zimmer | – |
| | P-A03 | Lerne deine Zimmerpartnerin kennen. | Gespräch zu Ende | – |
| **P-M2 Die Aufnahmeprüfung** | P-A04 | Geh mit dem Professor zur Aufnahmeprüfung. | Rezeptbuch im Inventar | – |
| | P-A05 | Setz die Prüfungsfigur richtig zusammen. | `pruefungsstueck` im Inventar | P-R01 |
| | P-A06 | Gib dein Prüfungsstück ab. | erster Splitter im Inventar | – |
| | P-A07 | Geh zurück in dein Zimmer. | Abend mit der Zimmerpartnerin, Ende des Prologs | – |

## Kapitel 1: *Albedo – Stille Gesichter*

511/512 n. Ip, Semester 1 und 2.

| Mission | Nr. | Aufgabe im Spiel | Erledigt, wenn | Rätsel, Folgen |
|---|---|---|---|---|
| **K1-M01 Der erste Tag** (S1, W1) | K1-A01 | Geh zur ersten Vorlesung: Grundlagen der Alchemie. | Vita sitzt im Raum | – |
| | K1-A02 | Lerne deine Sitznachbarn kennen. | Gespräch zu Ende | die zwei Schüler für Kapitel 2 |
| | K1-A03 | Hör dem Professor zu. | Vorlesung zu Ende, Leuchtstein im Rezeptbuch | – |
| **K1-M02 Ausflug zum Meteor** (S1, W1) | K1-A04 | Geh mit Professor Gutta zum Meteor. | Vita ist am Incendium | Vorlesung Religion |
| | K1-A05 | Sprich das Einführungsgebet. | Gebet gesprochen, Splitter als „Förderung“ | Gutta notiert: Sie hat nicht gefröstelt |
| | K1-A06 | Sprich mit deinen Mitschülern. | Gespräch zurück in der Akademie | – |
| **K1-M03 Wo bleibt der Professor?** (S1, W1) | K1-A07 | Such den Professor für Organisation. | Er ist gefunden, `lagernotiz` im Inventar | K1-R01 |
| | K1-A08 | Geh zur Vorlesung Alchemie-Techniken. | Vorlesung zu Ende, Ende von Woche 1 | – |
| **K1-M04 Eine Bitte um Hilfe** (S1, W2) | K1-A09 | Hilf deinem Mitschüler bei seiner Transmutation. | Transmutation gelungen | K1-R02, Rettung 1 nur ohne Splitter |
| | K1-A10 | Sprich mit deinen Freunden. | Gespräch zu Ende | – |
| **K1-M05 Trends in Alchemie** (S1, W2) | K1-A11 | Schließ das Projekt mit deinem Gruppenpartner ab. | Projekt abgegeben | K1-R03, Rettung 2, wenn Vita den Splitter hält |
| **K1-M06 Ein Besucher** (S1, W2) | K1-A12 | Geh zurück in dein Zimmer. | Vita ist im Zimmer | *Szene:* der Kommunikator geht zu Gutta |
| | K1-A13 | Sprich mit deiner Zimmerpartnerin. | „Hast du nicht gefroren?“ | – |
| | | *Szene:* Zeitsprung über Woche 3 | | |
| **K1-M07 Geschichte der Alchemie** (S1, W4) | K1-A14 | Geh zur Vorlesung Geschichte der Alchemie. | Auftrag: Bücher holen | – |
| | K1-A15 | Hol die Geschichtsbücher aus der Bibliothek. | `geschichtsbuch` im Inventar | K1-R04 |
| **K1-M08 Ärger im Gang** (S1, W4) | K1-A16 | Geh dazwischen. | Der Bully geht | – |
| | K1-A17 | Sprich mit dem Mädchen. | Gespräch zu Ende | Rettung 3, wenn Vita sie mitnimmt |
| | | *Szene:* Zeitsprung über Woche 5 | | |
| **K1-M09 Post von zu Hause** (S1, W6) | K1-A18 | Hol die Post beim Professor für Alchemiekommunikation ab. | Brief im Inventar | – |
| | K1-A19 | Bring den Brief zu seinem Empfänger. | Brief übergeben, `heilkraut` im Inventar | K1-R07, Rettung 4 |
| | | *Szene:* Zeitsprung bis Woche 19 | | |
| **K1-M10 Die Prüfungswoche** (S1, W19) | K1-A20 | Lös deine Prüfungsaufgabe. | Prüfung abgegeben, `pruefungspreis` im Inventar, Splitter als Lob vom Kommunikator *(Fabian, 2026-12-13)* | K1-R05, Rettung 5, wenn Vita glänzt |
| **K1-M11 Ferien** (S1, W20) | K1-A21 | Hol deine Noten ab. | Notenvergabe zu Ende | – |
| | K1-A22 | Verbring den letzten Abend mit deinen Freunden. | Gespräch zu Ende | Mitschüler noch er selbst |
| | K1-A23 | Geh zu den Toren der Akademie. | Die Mutter holt Vita ab, Ende von Semester 1 | – |
| **K1-M12 Zurück an der Akademie** (S2, W1–2) | K1-A24 | Erzähl deiner Zimmerpartnerin von den Ferien. | Gespräch zu Ende | Mitschüler ist Homunkulus, wenn nicht gerettet |
| | K1-A25 | Geh zur Vorlesung Incendiumkunde. | Vorlesung zu Ende | – |
| **K1-M13 Schulden** (S2, W3) | K1-A26 | Finde etwas Wertvolles zum Tauschen. *(KI)* | Tausch gelungen | K1-R08, Rettung 6 |
| **K1-M14 Ein Unfall** (S2, W5–6) | K1-A27 | Geh zur Vorlesung Heilkunde. | Heiltrank im Rezeptbuch | – |
| | K1-A28 | Hol Zutaten aus dem Materiallager. | Der Hausmeister hat aufgeschlossen | K1-R06 |
| | K1-A29 | Braue einen starken Heiltrank für den Verletzten. | Trank übergeben | K1-R06, Rettung 7 |
| **K1-M15 Ein Test für Talente** (S2, W10) | K1-A30 | Sprich mit dem Bully. | Gespräch zu Ende | Rettung 8, wenn Vita den Splitter behält |
| **K1-M16 Plakettenkunde** (S2, W13–14) | K1-A31 | Geh zur Vorlesung Plakettenkunde. | Vorlesung zu Ende | – |
| | K1-A32 | Lies deinen Gebetsnamen vor. | Alle haben vorgelesen | Rettung 9, je nach Vitas Wahl |
| **K1-M17 Das Jahresabschlussfest** (S2, W20) | K1-A33 | Geh zur Jahresabschlussfeier. | Vita ist im Festsaal | – |
| | K1-A34 | Sprich mit deinen Freunden. | Gespräch zu Ende | Gerettete und Homunkuli sprechen, nur der Ton ist anders |
| | K1-A35 | Geh zurück in dein Zimmer. | Nachklang zu Ende | *Szene:* der Hausmeister nachts am Meteor, Ende von Kapitel 1 |

## Kapitel 2: *Citrinitas – Goldene Statuen*

512/513 n. Ip, Semester 3 und 4.

| Mission | Nr. | Aufgabe im Spiel | Erledigt, wenn | Rätsel, Folgen |
|---|---|---|---|---|
| **K2-M01 Ein neues Jahr** (S3, W1) | K2-A01 | Erzähl deiner Zimmerpartnerin, was du am Meteor gesehen hast. | Gespräch zu Ende | – |
| | K2-A02 | Geh zur Vorlesung Fortgeschrittene Alchemie. | Vita ist im Raum | – |
| | K2-A03 | Besteh die erste Übung. | Schattentinktur und Tarnlack im Rezeptbuch | K2-R01 |
| **K2-M02 Der Krankenflügel** (S3, W4) | K2-A04 | Melde dich bei Professor Gutta im Krankenflügel. | Gespräch zu Ende | Gutta leitet jetzt den Krankenflügel |
| | K2-A05 | Find heraus, was die Kranken erzählen. | `krankenliste` im Inventar | K2-R02 |
| | K2-A06 | Bring Gutta die Krankenakte, bevor sie eingesammelt wird. | Akte übergeben, Splitter als Lob | K2-R03 |
| | | *Szene:* W17, die Zimmerpartnerin benutzt einen Splitter | | |
| **K2-M03 Die Einladung** (S3, W20) | K2-A07 | Hol deine Noten ab. | Notenvergabe zu Ende | – |
| | K2-A08 | Folge Gutta und dem Kommunikator zum Anwesen. | Vita ist im Anwesen | – |
| | K2-A09 | Sprich mit der Gründerfamilie. | Angebot gehört, Splitter als Geschenk | *Szene:* Gutta verschwindet kurz, dann Ferien |
| **K2-M04 Der Fall des Bruders** (S4, W1–8) | K2-A10 | Sprich mit deiner Zimmerpartnerin. | Sie hat vom Bruder erzählt | Gedenkstatue in der Halle |
| | K2-A11 | Find heraus, was ihr Bruder in seinen letzten Tagen tat. | `notizbuch-bruder` im Inventar | K2-R04 |
| | K2-A12 | Belausch die Wächter am Meteor. | Spur zum Kellerflügel | K2-R05 |
| | K2-A13 | Sorg dafür, dass die Kellertür nachts offen bleibt. | Tür präpariert | K2-R06 |
| | K2-A14 | Folge dem Hausmeister in den Kellerflügel. | Vita und die Zimmerpartnerin sind zurück | K2-R07. Rettung der Zimmerpartnerin: 3 von 4 Rätseln K2-R04 bis R07 ohne Splitter |
| **K2-M05 Nicht mehr sie selbst** (S4, W9–19) | K2-A15 | Hör dir den Verdacht deiner Zimmerpartnerin an. | Gespräch zu Ende | – |
| | K2-A16 | Find heraus, wer sich verändert hat. | drei Verdächtige gefunden | – |
| | K2-A17 | Find heraus, ob der Kranke im Krankenflügel noch er selbst ist. | Er weint, Beweis gefunden | K2-R08 |
| | K2-A18 | Sprich mit deinem Freund, der so still geworden ist. | Seine Aussage | K2-R09 |
| | K2-A19 | Find heraus, ob die Bibliothekarin noch sie selbst ist. | Bibliothek und Gebetstag erledigt | K2-R10, Spur zum Kellerflügel |
| | | *Szene:* W17, Gutta merkt, dass Vita nachforscht | | |
| | K2-A20 | Melde dein Ergebnis dem Kommunikator. | Vita hat einen Namen genannt | Werwolf-Rettung nur bei der Bibliothekarin. Gutta lauscht |
| **K2-M06 Achtzehn** (S4, W20) | K2-A21 | Hol deine Noten ab. | Notenvergabe zu Ende | *Szene:* Ausgang bei der Zimmerpartnerin |
| | K2-A22 | Öffne die Box. | Brief der Eltern gelesen | – |
| | K2-A23 | Lies den Brief unter der Tür. | Brief gelesen, Ende von Kapitel 2 | – |

## Kapitel 3: *Rubedo – Der Preis der Seele*

Ferien vor Semester 5 bis Mitte Semester 6. Keine neuen Rettungen.

| Mission | Nr. | Aufgabe im Spiel | Erledigt, wenn | Rätsel, Folgen |
|---|---|---|---|---|
| **K3-M01 Die Wahrheit** (Ferien vor S5) | K3-A01 | Geh zum Ort aus dem Brief. | Vita ist in Guttas Labor | – |
| | K3-A02 | Sprich mit Gutta über alles, was er weiß. | Alle Themen besprochen | Gutta zählt auf, wer ein Homunkulus ist |
| **K3-M02 Der Vater** (Anfang S5) | K3-A03 | Geh mit Gutta in die Stadt. | Vita ist im Versteck des Widerstands | – |
| | K3-A04 | Überzeug deinen Vater, dass du seine Tochter bist. | Der Vater vertraut ihr | K3-R02 |
| **K3-M03 Ein Verdacht** (Mitte S5) | K3-A05 | Sprich mit dem Kommunikator. | Gespräch zu Ende | Kontrollen schärfer, Splitter weiter angeboten |
| | | *Szene:* Zeitsprung über die Ferien | | |
| **K3-M04 Ausgebrannt** (S6) | | *Szene:* der Hausmeister brennt aus, das Wesen spricht | | |
| | K3-A06 | Find heraus, was Gutta dir verschwiegen hat. | Vita ist unbemerkt im Labor | K3-R01 |
| | K3-A07 | Lies Guttas Notizen. | Notizen gelesen | Meteor fast aufgebraucht |
| **K3-M05 Aufbruch** (S6) | K3-A08 | Verabschiede dich von deiner Zimmerpartnerin. Ist sie Gold: Geh zu ihrer Statue. | Gespräch oder Szene zu Ende | – |
| | K3-A09 | Schleich dich aus der Akademie. | Vita ist draußen | K3-R03 |
| | K3-A10 | Geh zu deinem Vater. | Guttas Brief „Triff mich am Meteor“ ist da | – |
| **K3-M06 Am Meteor** (S6) | K3-A11 | Geh mit deinem Vater zum Meteor. | Beide sind am Meteor | – |
| | K3-A12 | Hör dir Guttas Angebot an. | Vita hat entschieden | *Midas* oder *Ernte*. „Dem Vater vertrauen“ ist ausgegraut bei zu vielen Splittern und Homunkuli |
| | | *Szene:* Ende und Abspann | | |

## Überblick

| Teil | Missionen | Aufgaben | Davon mit Rätsel |
|---|---|---|---|
| Prolog | 2 | 7 | 1 |
| Kapitel 1 | 17 | 35 | 8 |
| Kapitel 2 | 6 | 23 | 10 |
| Kapitel 3 | 6 | 12 | 3 |
| **Summe** | **31** | **77** | **22** |

## Offen

- **Im Spiel anzeigen:** Eine Aufgabenanzeige kann die Engine noch nicht ([engine-bedarf.md](../../meta/engine-bedarf.md)).
