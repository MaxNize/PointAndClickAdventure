# Rätsel: Prolog, Ankunft an der Akademie

**Kapitel:** [kapitel.md](../kapitel.md#intro-und-prolog), Ablauf in der [Storyoutline](../../story-outline/storyoutline.md#2-prolog-ankunft-an-der-akademie-511-n-ip) · **Kürzel:** P

Der Prolog ist ein Tutorial: Gesichtsblindheit, Alchemie, Questgegenstände, erster Splitter *(Fabian, 2026-12-10)*. [Vita](../../../figuren/vita/vita.md) bekommt das Rezeptbuch auf dem Weg zur Aufnahmeprüfung *(Fabian, ST-14)*. In der Prüfung kommt sie mit Tränken und Alchemiegegenständen an Questgegenstände *(Fabian, ST-12)*.

## Rezepte im Prolog

Am Anfang stehen nur Bindeleim und Klärwasser im Rezeptbuch *(Fabian, 2026-12-11)*. Leuchtstein kommt in Kapitel 1, Woche 1 dazu. Das Rezeptbuch beschreibt bei jedem Rezept die Wirkung in einem Satz *(Fabian, aus einem KI-Vorschlag, 2026-12-11)*:

| Rezept | Wirkung |
|---|---|
| `bindeleim` | verbindet, was zusammengehört |
| `klaerwasser` | trennt, was nicht zusammengehört |

## Rätselkette

Entwürfe gestrichelt, bestätigte Rätsel durchgezogen.

```mermaid
flowchart LR
  rezeptbuch[Rezeptbuch vom Professor] --> klaerwasser[klaerwasser]
  rezeptbuch --> bindeleim[bindeleim]
  auftrag[Auftrag vom Prüfer: ganz aus Kupfer] --> P_R01{{P-R01 Trennen und neu verbinden}}
  figuren[zwei Figuren aus Kupfer und Zinn, Köpfe vertauscht] --> P_R01
  klaerwasser --> P_R01
  bindeleim --> P_R01
  P_R01 --> stueck[pruefungsstueck: die Kupferfigur]
  stueck --> abgabe[Abgabe in der Aufnahmeprüfung]
  abgabe --> splitter[erster Splitter als Belohnung]
  P_R01 --> K1_R02{{K1-R02 Transmutation des Mitschülers}}
```

## P-R01 Trennen und neu verbinden

**Status:** bestätigt *(Fabian, 2026-12-23)*

| Feld | Inhalt |
|---|---|
| Ziel | die Aufnahmeprüfung bestehen *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |
| Ort | Aufnahmeprüfung *(ebenso)* |
| Braucht | `klaerwasser`, `bindeleim` *(Fabian)* |
| Hinweis | Das Rezeptbuch beschreibt die Wirkung jedes Rezepts in einem Satz *(Fabian, aus einem KI-Vorschlag)*. Erkennungsmerkmal ist das Material: Kopf und Körper jeder Figur sind aus demselben Stoff *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*. Der Prüfer nennt es im Auftrag, z. B. „Bring mir die Figur aus Kupfer. Ganz aus Kupfer.“ Beim Ansehen der Teile nennt auch Vita das Material *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*. Die losen Köpfe heißen „Kupferkopf“ und „Zinnkopf“. Der Name nennt das Material, nicht die Figur *(Lars, 2026-12-26, **Fabian mitsehen**)* |
| Lösung | Auf dem Prüfungstisch stehen zwei kleine Figuren, eine aus Kupfer, eine aus Zinn. Ihre Köpfe sind vertauscht. Vita trennt die Teile mit Klärwasser. Die Körper bleiben auf dem Tisch, die Köpfe nimmt sie. Sie setzt einen Kopf auf einen Körper und klebt ihn mit Bindeleim fest, wenn er passt. Gesichter kann sie nicht lesen, sie sortiert nach dem Material *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*. Teile, die nicht zusammengehören, klebt der Bindeleim nicht. Vita sagt dann: „Nein, das passt nicht.“ *(Fabian, 2026-12-23)* |
| Ergebnis | Die richtig verbundene Kupferfigur ist das `pruefungsstueck`, ein Questgegenstand, den es nur einmal gibt. Vita gibt ihn in der Prüfung ab *(Fabian, aus KI-Vorschlägen, 2026-12-11 und 2026-12-23)*. Den `zinnkopf` nimmt der Prüfer bei der Abgabe zurück. Die Zinnfigur zusammenzusetzen ist freiwillig *(Fabian, aus einem KI-Vorschlag, 2026-12-23)* |
| Splitter | Vita hat noch keinen. Den ersten bekommt sie erst als Belohnung für die Prüfung *(Fabian, ST-15)* |
| Story | Tutorial für Alchemie, Questgegenstände und Gesichtsblindheit in einem Rätsel. Es lehrt das Vorgehen, das K1-R02 am verunreinigten Material von [Honor Plumbum](../../../figuren/honor-plumbum-mitschueler/honor-plumbum-mitschueler.md) (Mitschüler) wieder braucht. Dort ist die Verunreinigung nicht zu sehen *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |

## Prüfung

| Prüfung | Ergebnis | Stand |
|---|---|---|
| Sackgassen | Keine Funde. Rezepte sind unendlich herstellbar. Falsche Paare hält der Bindeleim nicht, Vita kann es sofort neu versuchen. | 2026-12-23 |
| Ungenutzte Gegenstände | Keine Funde. Beide Rezepte werden in P-R01 gebraucht und in Kapitel 1 wieder (K1-R01, K1-R02, K1-R05 bis K1-R07). Das `pruefungsstueck` wird in P-R01 abgegeben, die Box in Kapitel 2 geöffnet. Den `zinnkopf` nimmt der Prüfer bei der Abgabe zurück. | 2026-12-23 |
| Fairness | Keine Funde. Die Wirkung der Rezepte steht im Rezeptbuch, das Material nennen der Prüfer im Auftrag und Vita beim Ansehen. Durchprobieren ist möglich, weil falsche Paare nicht halten. Die Regeln der Welt passen: Trennen und neu verbinden ist Gleichwertiges in Gleichwertiges, ohne Meteor. Ohne Splitter lösbar. | 2026-12-23 |
| Umfang | 1 Rätsel im Prolog. Passt zu einem Tutorial. | 2026-12-11 |
| Gegenstandsregeln | Keine Verstöße. `pruefungsstueck`, `kupferkopf`, `zinnkopf` und `box` sind Questgegenstände mit Höchstmenge 1, keiner entsteht aus einem Rezept im Rezeptbuch (FA-G-05). Damit führt der Prolog Questgegenstände ein (ST-12). Dass falsche Paare nicht halten, passt zu FA-G-04. Rezeptbuch und Splitter haben eine eigene Anzeige und liegen nicht im Inventar *(Fabian, aus einem KI-Vorschlag, 2026-12-23)*. | 2026-12-23 |
| Engine | Trennen, Aufsetzen und Kleben gehen als Benutzen eines Gegenstands am Tisch (`useItem`), in zwei Schritten: erst der Kopf, dann der Bindeleim. Neu im [Engine-Bedarf](../../../meta/engine-bedarf.md): eine Anzeige für Splitter. Rezeptbuch und Herstellen (`craft`) stehen im [Engine-Konzept](../../../../architektur/engine-konzept.md), sind aber noch nicht gebaut. | 2026-12-23 |
| Überschneidung | Gewollt: Der Prolog lehrt das Vorgehen, K1-R02 wendet es an *(Fabian, 2026-12-11)*. | 2026-12-11 |

## Offen

Keine offenen Fragen.

## Ideen (KI-Vorschlag)

- 
