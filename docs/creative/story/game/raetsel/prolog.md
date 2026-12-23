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
  rezeptbuch[Rezeptbuch vom Professor] -.-> klaerwasser[klaerwasser]
  rezeptbuch -.-> bindeleim[bindeleim]
  figur[falsch zusammengesetzte Figur] -.-> P_R01{{P-R01 Trennen und neu verbinden}}
  klaerwasser -.-> P_R01
  bindeleim -.-> P_R01
  P_R01 -.-> stueck[pruefungsstueck]
  stueck -.-> abgabe[Abgabe in der Aufnahmeprüfung]
  abgabe -.-> splitter[erster Splitter als Belohnung]
  P_R01 -.-> K1_R02{{K1-R02 Transmutation des Mitschülers}}
```

## P-R01 Trennen und neu verbinden

**Status:** Entwurf *(Fabian, 2026-12-11)*

| Feld | Inhalt |
|---|---|
| Ziel | die Aufnahmeprüfung bestehen *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |
| Ort | Aufnahmeprüfung *(ebenso)* |
| Braucht | `klaerwasser`, `bindeleim` *(Fabian)* |
| Hinweis | Das Rezeptbuch beschreibt die Wirkung jedes Rezepts in einem Satz *(Fabian, aus einem KI-Vorschlag)*. Woran Vita erkennt, was zusammengehört, ist offen |
| Lösung | Eine Figur, eine Büste oder ein Bild ist falsch zusammengesetzt, z. B. sind Köpfe und Körper vertauscht. Vita trennt die Teile mit Klärwasser und verbindet sie mit Bindeleim richtig neu. Gesichter kann sie nicht lesen, sie sortiert nach Kleidung, Wappen oder Material *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |
| Ergebnis | Beim Trennen oder Neuverbinden entsteht ein Questgegenstand, den es nur einmal gibt: `pruefungsstueck`. Vita gibt ihn in der Prüfung ab *(ebenso)* |
| Splitter | Vita hat noch keinen. Den ersten bekommt sie erst als Belohnung für die Prüfung *(Fabian, ST-15)* |
| Story | Tutorial für Alchemie, Questgegenstände und Gesichtsblindheit in einem Rätsel. Es lehrt das Vorgehen, das K1-R02 am verunreinigten Material von [Honor Plumbum](../../../figuren/honor-plumbum-mitschueler/honor-plumbum-mitschueler.md) (Mitschüler) wieder braucht. Dort ist die Verunreinigung nicht zu sehen *(Fabian, aus einem KI-Vorschlag, 2026-12-11)* |

## Prüfung

| Prüfung | Ergebnis | Stand |
|---|---|---|
| Sackgassen | Keine Funde. Rezepte sind unendlich herstellbar. Verbindet Vita etwas falsch, kann sie es mit Klärwasser wieder trennen. Das `pruefungsstueck` gibt sie erst ab, wenn es richtig ist. | 2026-12-11 |
| Ungenutzte Gegenstände | Keine Funde. Beide Rezepte werden in P-R01 gebraucht und in Kapitel 1 wieder (K1-R01, K1-R02, K1-R05 bis K1-R07). Das `pruefungsstueck` wird in P-R01 abgegeben. | 2026-12-11 |
| Fairness | Die Wirkung der Rezepte steht im Rezeptbuch. Woran Vita erkennt, welcher Kopf zu welchem Körper gehört, ist offen: Ohne dieses Merkmal ist die Lösung Raten. Zu klären: Klebt Bindeleim falsche Paare? Die Regeln der Welt passen: Trennen und neu verbinden ist Gleichwertiges in Gleichwertiges, ohne Meteor. Ohne Splitter lösbar. | 2026-12-11 |
| Umfang | 1 Rätsel im Prolog. Passt zu einem Tutorial. | 2026-12-11 |
| Gegenstandsregeln | `pruefungsstueck`: quest, Höchstmenge 1 (Vorschlag). Entsteht aus Teilen und Rezepten im Inventar, nicht als Rezept im Rezeptbuch (FA-G-05). Damit führt der Prolog Questgegenstände ein (ST-12). Keine Verstöße. | 2026-12-11 |
| Engine | Keine neuen Funde. Trennen und Verbinden gehen als Kombination im Inventar (`combine` mit `removeItem` und `addItem`). Rezeptbuch und Herstellen (`craft`) stehen im [Engine-Konzept](../../../../architektur/engine-konzept.md), sind aber noch nicht gebaut. | 2026-12-11 |
| Überschneidung | Gewollt: Der Prolog lehrt das Vorgehen, K1-R02 wendet es an *(Fabian, 2026-12-11)*. | 2026-12-11 |

## Offen

- **Figur, Büste oder Bild, und wie viele?** Davon hängt ab, wie viele Teile Vita sortiert. Vorschlag (KI): zwei kleine Figuren auf dem Prüfungstisch, Köpfe vertauscht. Die richtig verbundene Figur, die der Prüfer verlangt, ist das `pruefungsstueck`.
  **Antwort:**
- **Woran erkennt Vita, was zusammengehört?** Ohne festes Merkmal ist es Raten. **Optionen (KI):** A) Kleidung, Farbe von Kragen und Hut passen zusammen, B) ein Wappen auf Brust und Helm, C) Material: Kopf und Körper jeder Figur sind aus demselben Stoff, z. B. Kupfer und Zinn. Vita nennt Fremde nach ihrem Material statt nach dem Gesicht (NA-10), das Rätsel übt genau das. **Vorschlag:** C.
  **Antwort:**
- **Klebt Bindeleim auch Teile, die nicht zusammengehören?** **Optionen (KI):** A) Nein, Vita sagt „Das hält nicht“. Passt zur Wirkung im Rezeptbuch, erlaubt aber Durchprobieren. B) Ja, er klebt alles, erst der Prüfer sagt, ob es stimmt. Verlangt einen Hinweis vor dem Kleben. **Vorschlag:** A, im Tutorial darf Probieren erlaubt sein.
  **Antwort:**

## Ideen (KI-Vorschlag)

- 
