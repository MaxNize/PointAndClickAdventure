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

**Figuren (neu hier):** [Vita](../../figuren/vita/vita.md), [Cura Lana](../../figuren/cura-lana-adoptivmutter/cura-lana-adoptivmutter.md) (Adoptivmutter), [Cognitio Gutta](../../figuren/cognitio-gutta-professor/cognitio-gutta-professor.md) (der Professor), [Regina Aurum](../../figuren/regina-aurum-zimmerpartnerin/regina-aurum-zimmerpartnerin.md) (Zimmerpartnerin).

| Mission | Nr. | Aufgabe im Spiel | Erledigt, wenn | Rätsel, Folgen |
|---|---|---|---|---|
| **P-M1 Ankunft** | P-A01 | Verabschiede dich von deiner Mutter. | Gespräch zu Ende, die Box ist im Inventar | – |
| | P-A02 | Folge Professor Gutta. | Vita ist im Zimmer | – |
| | P-A03 | Lerne deine Zimmerpartnerin kennen. | Gespräch zu Ende | – |
| **P-M2 Die Aufnahmeprüfung** | P-A04 | Geh mit dem Professor zur Aufnahmeprüfung. | Vita hat das Rezeptbuch, es ist in der Anzeige | – |
| | P-A05 | Setz die Prüfungsfigur richtig zusammen. | `pruefungsstueck` im Inventar | P-R01 |
| | P-A06 | Gib dein Prüfungsstück ab. | Vita hat den ersten Splitter, er ist in der Anzeige | – |
| | P-A07 | Geh zurück in dein Zimmer. | Abend mit der Zimmerpartnerin, die Box liegt in der Schublade, Ende des Prologs | – |

## Kapitel 1: *Albedo – Stille Gesichter*

511/512 n. Ip, Semester 1 und 2.

**Figuren (neu hier):** [Iuvare Sal](../../figuren/iuvare-sal-professor-alchemie/iuvare-sal-professor-alchemie.md) (Professor für Alchemie), [Fides Stannum](../../figuren/fides-stannum-neuer-freund/fides-stannum-neuer-freund.md) (Sitznachbar), [Audacia Ferrum](../../figuren/audacia-ferrum-neue-freundin/audacia-ferrum-neue-freundin.md) (Sitznachbarin), [Creare Creta](../../figuren/creare-creta-professor-alchemie-techniken/creare-creta-professor-alchemie-techniken.md) (Professor für Alchemie-Techniken), [Honor Plumbum](../../figuren/honor-plumbum-mitschueler/honor-plumbum-mitschueler.md) (Mitschüler), [Novitas Fumus](../../figuren/novitas-fumus-trends-in-alchemie/novitas-fumus-trends-in-alchemie.md) (Professor für Trends in Alchemie), [Dominae Feroces](../../figuren/dominae-feroces-klassenclown/dominae-feroces-klassenclown.md) (Klassenclown), [Ordo Cera](../../figuren/ordo-cera-kommunikator/ordo-cera-kommunikator.md) (Kommunikator), [Memoria Pulvis](../../figuren/memoria-pulvis-geschichte-der-alchemie/memoria-pulvis-geschichte-der-alchemie.md) (Professorin für Geschichte der Alchemie), [Fabula Membrana](../../figuren/fabula-membrana-bibliothekarin/fabula-membrana-bibliothekarin.md) (Bibliothekarin), [Venia Argilla](../../figuren/venia-argilla-armes-maedchen/venia-argilla-armes-maedchen.md) (armes Mädchen), [Plus Argentum](../../figuren/plus-argentum-schulbully/plus-argentum-schulbully.md) (Schulbully), [Salus Herba](../../figuren/salus-herba-schueler-mit-kranker-mutter/salus-herba-schueler-mit-kranker-mutter.md) (Schüler mit kranker Mutter), [Gloria Vitrum](../../figuren/gloria-vitrum-ehrgeiziger-mitschueler/gloria-vitrum-ehrgeiziger-mitschueler.md) (ehrgeiziger Mitschüler), [Fortuna Cuprum](../../figuren/fortuna-cuprum-schueler-mit-schulden/fortuna-cuprum-schueler-mit-schulden.md) (Schüler mit Schulden), [Sanare Spina](../../figuren/sanare-spina-heilkunde-professorin/sanare-spina-heilkunde-professorin.md) (Heilkunde-Professorin), [Cautus Corium](../../figuren/cautus-corium-verletzter-schueler/cautus-corium-verletzter-schueler.md) (verletzter Schüler), [Semper Filum](../../figuren/semper-filum-freund-des-verletzten/semper-filum-freund-des-verletzten.md) (sein Freund), [Legere Aes](../../figuren/legere-aes-plakettenkunde/legere-aes-plakettenkunde.md) (Professor für Plakettenkunde), [Placere Mel](../../figuren/placere-mel-schleimer/placere-mel-schleimer.md) (Schleimer), [Domus Lignum](../../figuren/domus-lignum-hausmeister/domus-lignum-hausmeister.md) (Hausmeister).

| Mission | Nr. | Aufgabe im Spiel | Erledigt, wenn | Rätsel, Folgen |
|---|---|---|---|---|
| **K1-M01 Der erste Tag** (S1, W1) | K1-A01 | Geh zur ersten Vorlesung: Grundlagen der Alchemie. | Vita sitzt im Raum | – |
| | K1-A02 | Lerne deine Sitznachbarn kennen. | Gespräch zu Ende | die zwei Schüler für Kapitel 2 |
| | K1-A03 | Hör dem Professor zu. | Vorlesung zu Ende, Leuchtstein im Rezeptbuch | – |
| **K1-M02 Ausflug zum Meteor** (S1, W1) | K1-A04 | Geh mit Professor Gutta zum Meteor. | Vita ist am Incendium | Vorlesung Religion. Dort ist das Kinderlied über den Bauern [Messis Terra](../../figuren/messis-terra-bauer/messis-terra-bauer.md) zu hören *(Fabian, aus einem KI-Vorschlag, 2026-12-23, ZL-03)* |
| | K1-A05 | Sprich das Einführungsgebet. | Gebet gesprochen, Splitter als „Förderung“ | Gutta notiert: Sie hat nicht gefröstelt |
| | K1-A06 | Sprich mit deinen Mitschülern. | Gespräch zurück in der Akademie | – |
| **K1-M03 Wo bleibt der Professor?** (S1, W1) | K1-A07 | Such den Professor für Alchemie-Techniken. | Er ist gefunden, `lagernotiz` im Inventar | K1-R01 |
| | K1-A08 | Geh zur Vorlesung Alchemie-Techniken. | Vorlesung zu Ende, Ende von Woche 1 | – |
| **K1-M04 Eine Bitte um Hilfe** (S1, W2) | K1-A09 | Hilf deinem Mitschüler bei seiner Transmutation. | Transmutation gelungen oder dritter Fehler | K1-R02, Rettung 1 nur ohne Splitter und mit höchstens zwei Fehlern *(Fabian, 2026-12-23)* |
| | K1-A10 | Sprich mit deinen Freunden. | Gespräch zu Ende | – |
| **K1-M05 Trends in Alchemie** (S1, W2) | K1-A11 | Schließ das Projekt mit deinem Gruppenpartner ab. | Projekt abgegeben | K1-R03, Rettung 2, wenn Vita den Splitter hält |
| **K1-M06 Ein Besucher** (S1, W2) | K1-A12 | Geh zurück in dein Zimmer. | Vita ist im Zimmer | *Szene:* der Kommunikator geht zu Gutta |
| | K1-A13 | Sprich mit deiner Zimmerpartnerin. | „Hast du nicht gefroren?“ | – |
| | | *Szene:* Zeitsprung über Woche 3 | | |
| **K1-M07 Geschichte der Alchemie** (S1, W4) | K1-A14 | Geh zur Vorlesung Geschichte der Alchemie. | Auftrag: Bücher holen | – |
| | K1-A15 | Hol die Geschichtsbücher aus der Bibliothek. | `geschichtsbuch` im Inventar | K1-R04. Die Bibliothekarin erzählt eine Geschichte zum Buch *(Fabian, 2026-12-22)*. Zu sehen: ein verschlossenes Regal, im Buch fehlt eine Seite *(Fabian, aus einem KI-Vorschlag, 2026-12-27)* |
| **K1-M08 Ärger im Gang** (S1, W4) | K1-A16 | Geh dazwischen. | Der Bully geht | K1-R09 *(Fabian, 2026-12-23)* |
| | K1-A17 | Sprich mit dem Mädchen. | Gespräch zu Ende | Rettung 3, wenn Vita sie mitnimmt |
| | | *Szene:* Zeitsprung über Woche 5 | | |
| **K1-M09 Post von zu Hause** (S1, W6) | K1-A18 | Hol die Post beim Professor für Alchemie ab. | Brief im Inventar | – |
| | K1-A19 | Bring den Brief zu seinem Empfänger. | Brief übergeben | K1-R07. Rettung 4 und `heilkraut`, wenn Vita den Brief nicht ganz liest *(Fabian, 2026-12-23)* |
| | | *Szene:* Zeitsprung bis Woche 19 | | |
| **K1-M10 Die Prüfungswoche** (S1, W19) | K1-A20 | Lös deine Prüfungsaufgabe. | Prüfung abgegeben, `pruefungspreis` im Inventar, Splitter als Lob vom Kommunikator *(Fabian, 2026-12-13)* | K1-R05, Rettung 5, wenn Vita die schwere Aufgabe rechtzeitig löst *(Fabian, 2026-12-23)* |
| **K1-M11 Ferien** (S1, W20) | K1-A21 | Hol deine Noten ab. | Notenvergabe zu Ende | – |
| | K1-A22 | Verbring den letzten Abend mit deinen Freunden. | Gespräch zu Ende | Mitschüler noch er selbst |
| | K1-A23 | Geh zu den Toren der Akademie. | Die Mutter holt Vita ab, Ende von Semester 1 | – |
| **K1-M12 Zurück an der Akademie** (S2, W1–2) | K1-A24 | Erzähl deiner Zimmerpartnerin von den Ferien. | Gespräch zu Ende | Mitschüler ist Homunkulus, wenn nicht gerettet |
| | K1-A25 | Geh zur Vorlesung Incendiumkunde. | Vorlesung zu Ende | – |
| **K1-M13 Schulden** (S2, W3) | K1-A26 | Finde etwas Wertvolles zum Tauschen. *(KI)* | Tausch gelungen oder abgelehnt | K1-R08, Rettung 6 nur mit Tausch und ohne Splitter *(Fabian, aus einem KI-Vorschlag, 2026-12-23)* |
| **K1-M14 Ein Unfall** (S2, W5–6) | K1-A27 | Geh zur Vorlesung Heilkunde. | Heiltrank im Rezeptbuch | Ohne Rettung 4 kommt vor dem Unfall ein Päckchen von Salus’ Mutter, `heilkraut` im Inventar *(Fabian, aus einem KI-Vorschlag, 2026-12-23)* |
| | K1-A28 | Hol Zutaten aus dem Materiallager. | Der Hausmeister hat aufgeschlossen | K1-R06 |
| | K1-A29 | Braue einen starken Heiltrank für den Verletzten. | Trank übergeben | K1-R06, Rettung 7, wenn Semper eine Aufgabe bekommt *(Fabian, 2026-12-23)* |
| **K1-M15 Ein Test für Talente** (S2, W10) | K1-A30 | Sprich mit dem Bully. | Gespräch zu Ende | Rettung 8, wenn Vita den Splitter behält |
| **K1-M16 Plakettenkunde** (S2, W13–14) | K1-A31 | Geh zur Vorlesung Plakettenkunde. | Vorlesung zu Ende | – |
| | K1-A32 | Lies deinen Gebetsnamen vor. | Alle haben vorgelesen | Rettung 9, je nach Vitas Wahl |
| **K1-M17 Das Jahresabschlussfest** (S2, W20) | K1-A33 | Geh zur Jahresabschlussfeier. | Vita ist im Festsaal | – |
| | K1-A34 | Sprich mit deinen Freunden. | Gespräch zu Ende | Der Mitschüler spricht gerettet und als Homunkulus, nur der Ton ist anders. Die Geretteten aus Rettung 4 bis 7 sagen je einen kurzen Satz *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*. Homunkuli sagen auch je einen, siehe [Was aus den nicht Geretteten wird](enden-und-hinweise.md#was-aus-den-nicht-geretteten-wird) *(Fabian, aus einem KI-Vorschlag, 2026-12-27)* |
| | K1-A35 | Geh zurück in dein Zimmer. | Nachklang zu Ende | *Szene:* der Hausmeister nachts am Meteor, Ende von Kapitel 1 |

## Kapitel 2: *Citrinitas – Goldene Statuen*

512/513 n. Ip, Semester 3 und 4.

**Figuren (neu hier):** [Aeternitas Marmor](../../figuren/gruenderfamilie/gruenderfamilie.md) (Herrscherin, Oberhaupt der Gründerfamilie), [Sonorum Penna](../../figuren/sonorum-penna-bruder-der-zimmerpartnerin/sonorum-penna-bruder-der-zimmerpartnerin.md) (Bruder der Zimmerpartnerin), [Redire Cinis](../../figuren/redire-cinis-der-kranke/redire-cinis-der-kranke.md) (der Kranke).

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
| | K2-A09 | Sprich mit der Gründerfamilie. | Angebot gehört, Splitter als Geschenk | *Szene:* Gutta verschwindet kurz, dann Ferien. Dass die alte Frau die Herrscherin ist, erfährt Vita erst in Kapitel 3 *(Fabian, aus einem KI-Vorschlag, 2026-12-23)* |
| **K2-M04 Der Fall des Bruders** (S4, W1–8) | K2-A10 | Sprich mit deiner Zimmerpartnerin. | Sie hat vom Bruder erzählt | Gedenkstatue in der Halle. Daneben hängt ein Flugblatt mit dem Gedicht des Vaters, ohne Namen, für K3-R02 *(Fabian, aus einem KI-Vorschlag, 2026-12-27, OP-101)* |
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

**Figuren (neu hier):** [Assentior Atramentum](../../figuren/assentior-atramentum-vitas-vater/assentior-atramentum-vitas-vater.md) (Vitas Vater), [Wesen](../../figuren/das-wesen/das-wesen.md) (spricht durch den Hausmeister und in Vitas Kopf).

| Mission | Nr. | Aufgabe im Spiel | Erledigt, wenn | Rätsel, Folgen |
|---|---|---|---|---|
| **K3-M01 Die Wahrheit** (Ferien vor S5) | K3-A01 | Geh zum Ort aus dem Brief. | Vita ist in Guttas Labor | – |
| | K3-A02 | Sprich mit Gutta über alles, was er weiß. | Alle Themen besprochen | Gutta zählt auf, wer ein Homunkulus ist, und sagt, dass Vitas Mutter als Gold im Tresor steht |
| **K3-M02 Der Vater** (Anfang S5) | K3-A03 | Geh mit Gutta in die Stadt. | Vita ist im Versteck des Widerstands | – |
| | K3-A04 | Überzeug deinen Vater, dass du seine Tochter bist. | Der Vater vertraut ihr | K3-R02, mit Brief, Plakette und dem Gedicht aus Kapitel 2. Je mehr Splitter benutzt sind, desto mehr Erinnerungen fehlen *(Fabian, 2026-12-27)*. Er erkennt an Vitas Beschreibung die Herrscherin |
| **K3-M03 Ein Verdacht** (Mitte S5) | K3-A05 | Sprich mit dem Kommunikator. | Gespräch zu Ende | Kontrollen schärfer, Splitter weiter angeboten |
| | | *Szene:* Zeitsprung über die Ferien | | |
| **K3-M04 Ausgebrannt** (S6) | | *Szene:* der Hausmeister brennt aus, das Wesen spricht | | |
| | K3-A06 | Find heraus, was Gutta dir verschwiegen hat. | Das Becken im Labor ist leer | K3-R01. Eine fremde Stimme rät Vita, zweimal wahr, zweimal gelogen *(Fabian, 2026-12-27)* |
| | K3-A07 | Lies Guttas Notizen. | Notizen gelesen | Mit `klaerwasser` lesbar. Die Stimme ist das Wesen, es will Vita als Körper *(Fabian, 2026-12-27)*. Meteor fast aufgebraucht |
| **K3-M05 Aufbruch** (S6) | K3-A08 | Verabschiede dich von deiner Zimmerpartnerin. Ist sie Gold: Geh zu ihrer Statue. | Gespräch oder Szene zu Ende | Vita erzählt ihr, was mit ihrem Bruder passiert ist *(Fabian, aus einem KI-Vorschlag, 2026-12-22)*. Sie wusste es längst *(Fabian, aus einem KI-Vorschlag, 2026-12-23, OP-99)* |
| | K3-A09 | Schleich dich aus der Akademie. | Vita ist draußen | K3-R03. Gerettete aus Kapitel 1 öffnen Abkürzungen, sonst Umwege *(Fabian, 2026-12-27)* |
| | K3-A10 | Geh zu deinem Vater. | Guttas Brief „Triff mich am Meteor“ ist da | – |
| **K3-M06 Am Meteor** (S6) | K3-A11 | Geh mit deinem Vater zum Meteor. | Beide sind am Meteor | – |
| | K3-A12 | Hör dir Guttas Angebot an. | Vita hat entschieden | *Midas* oder *Ernte*. „Dem Vater vertrauen“ ist ausgegraut bei zu vielen Splittern und Homunkuli |
| | | *Szene:* Ende und Abspann mit den Silhouetten der Geretteten *(Fabian, aus einem KI-Vorschlag, 2026-12-27)* | | |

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
