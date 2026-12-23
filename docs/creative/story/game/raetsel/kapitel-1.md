# Rätsel: Kapitel 1, Einleben in der Akademie

**Kapitel:** [kapitel-1.md](../kapitel-1.md) · **Kürzel:** K1 · **Die einzelnen Rätsel:** [kapitel-1-raetsel.md](kapitel-1-raetsel.md)

Aufgenommen sind die Stellen, die im Kapitel schon als Rätsel oder Aufgabe stehen *(Fabian, 2026-12-10)*. Alle Rätsel sind Entwürfe. Wegen der 200-Zeilen-Grenze stehen die einzelnen Rätsel in einer eigenen Datei, hier stehen Überblick, Prüfung und offene Fragen.

**Umfang:** Das Kapitel hat kleinere Rätsel und Rätsel mit mehr Umfang. Bibliothek, Botengang und Tausch sind kleinere Rätsel. Mehr Umfang haben K1-R02, K1-R03 und K1-R06 *(Fabian, 2026-12-11)*.

**Verbindungen:** [Vita](../../../figuren/vita/vita.md) bekommt Gegenstände, die sie später woanders braucht, auch in Kombination mit Rezepten. Alle Ketten unten *(Fabian, aus KI-Vorschlägen, 2026-12-11)*. Vita behält alle Gegenstände über die Semester. Alle Rätsel kommen zwingend in der Story vor *(Fabian, 2026-12-11)*.

## Rezepte in Kapitel 1

*(Fabian, aus einem KI-Vorschlag, 2026-12-11)*. Unendlich oft herstellbar *(Fabian)*. Bindeleim und Klärwasser stehen schon ab dem Prolog im Rezeptbuch *(Fabian, 2026-12-11)*, siehe [prolog.md](prolog.md). Alle drei aus Woche 1 zeigt [Iuvare Sal](../../../figuren/iuvare-sal-professor-alchemie/iuvare-sal-professor-alchemie.md) (Professor für Alchemie) in der ersten Vorlesung mit ihrer Wirkung. Zutaten und Freischaltung: [Gegenstandsliste](../gegenstandsliste.md#rezepte).

| Rezept | Wirkung | Ab | Gebraucht in |
|---|---|---|---|
| `bindeleim` | verbindet, was zusammengehört | Prolog | P-R01, R01, R02, R05 |
| `klaerwasser` | trennt, was nicht zusammengehört | Prolog | P-R01, R02, R05, R07, R06 |
| `leuchtstein` | gibt Licht | Woche 1 | R03 (vorläufig), R04 |
| `heiltrank` | heilt | Heilkunde, Semester 2, Woche 5 | R06 |

## Rätselkette

Entwürfe gestrichelt, bestätigte Rätsel durchgezogen. Rezepte stehen links, Questgegenstände führen von einem Rätsel zum nächsten.

```mermaid
flowchart LR
  bindeleim[bindeleim] -.-> K1_R01{{K1-R01 Suche nach dem Professor}}
  schluessel[abgebrochener-schluessel] -.-> K1_R01
  K1_R01 -.-> notiz[lagernotiz]
  K1_R01 -.-> vorlesung[Vorlesung Alchemie-Techniken]
  klaerwasser[klaerwasser] -.-> K1_R02{{K1-R02 Transmutation des Mitschülers}}
  bindeleim -.-> K1_R02
  K1_R02 -.-> rettung1[Rettung 1: Mitschüler, nur ohne Splitter]
  K1_R02 -.-> K1_R05
  kruemel[splitterkruemel] -.-> K1_R03{{K1-R03 Projekt mit dem Klassenclown}}
  leuchtstein[leuchtstein] -.-> K1_R03
  K1_R03 -.-> rettung2[Rettung 2: Clown, wenn Vita den Splitter nimmt]
  leuchtstein -.-> K1_R04{{K1-R04 Bücher in der Bibliothek}}
  K1_R04 -.-> buch[geschichtsbuch]
  buch -.-> K1_R05{{K1-R05 Prüfung}}
  K1_R05 -.-> rettung5[Rettung 5: ehrgeiziger Mitschüler]
  K1_R05 -.-> st28[Mitschüler besteht aus eigener Kraft]
  K1_R05 -.-> preis[pruefungspreis]
  brief[brief-kranke-mutter] -.-> K1_R07{{K1-R07 Botengang}}
  klaerwasser -.-> K1_R07
  K1_R07 -.-> rettung4[Rettung 4: Schüler mit kranker Mutter]
  K1_R07 -.-> kraut[heilkraut]
  preis -.-> K1_R08{{K1-R08 Tausch}}
  vorlesung -.-> K1_R08
  K1_R08 -.-> rettung6[Rettung 6: Schüler mit Schulden der Familie]
  notiz -.-> K1_R06{{K1-R06 Heiltrank}}
  hausmeister[Hausmeister schließt auf] -.-> K1_R06
  klaerwasser -.-> K1_R06
  kraut -.-> starker[starker-heiltrank]
  heiltrank[heiltrank] -.-> starker
  starker -.-> K1_R06
  K1_R06 -.-> rettung7[Rettung 7: Freund des Verletzten]
```

## Prüfung

| Prüfung | Ergebnis | Stand |
|---|---|---|
| Sackgassen | Vita behält alle Gegenstände über die Semester, das Geschichtsbuch bis zum Abschluss *(Fabian)*. Alle Rätsel liegen im Hauptablauf *(Fabian)*, also fehlt weder die Lagernotiz (R01) noch das Heilkraut (R07) in R06. Den Prüfungspreis gibt es fürs Bestehen *(Fabian)*. Rezepte sind unendlich herstellbar. R02 mit Splitter verliert [Honor Plumbum](../../../figuren/honor-plumbum-mitschueler/honor-plumbum-mitschueler.md) (Mitschüler): gewollte Folge. R03: Der Krümel ist geliehen, er darf nach der Stunde fehlen. **Fund:** Bei R01 findet Vita nur eine Schlüsselhälfte. Woher die zweite kommt, steht nirgends, siehe Offen. | 2026-12-23 |
| Ungenutzte Gegenstände | Keine Funde. Jedes Rezept aus Woche 1 wird mindestens zweimal gebraucht, jeder Questgegenstand mindestens einmal. Der `lagerschluessel` aus R01 bleibt bei [Creare Creta](../../../figuren/creare-creta-professor-alchemie-techniken/creare-creta-professor-alchemie-techniken.md) (Professor für Alchemie-Techniken). | 2026-12-11 |
| Fairness | Die Wirkung jedes Rezepts zeigt der Professor in Woche 1, das ist der Hinweis für alle späteren Einsätze. Ohne Hinweis ist nur R03. **Fund:** Bei R02 ist nicht zu sehen, dass das Material verunreinigt ist, und nichts sagt es dem Spieler, siehe Offen. R05: Was im Geschichtsbuch steht, ist offen. R03: Ohne Splitter lösbar (Vita bereitet vor), die Rettung von [Dominae Feroces](../../../figuren/dominae-feroces-klassenclown/dominae-feroces-klassenclown.md) (Klassenclown) kostet aber eine Splitter-Nutzung. Das ist gewollt *(Fabian)*. R06 „rechtzeitig“: ob es echten Zeitdruck gibt, ist offen. | 2026-12-23 |
| Umfang | 8 Rätsel: 6 in Semester 1 (R01 bis R05, R07), 2 in Semester 2 (R06, R08). R04, R07, R08 kleiner, R02, R03, R06 mit mehr Umfang *(Fabian)*. R06 sammelt vier Gegenstände aus dem ganzen Jahr. Dazu 9 Rettungen, 3 davon (Nr. 3, 8, 9) nur als Entscheidung im Dialog. Etwa 2 Stunden beim ersten Durchspielen, die Länge passt *(Fabian)*. Weniger Rettungen im MVP sind eine Idee (IDEE-04). | 2026-12-11 |
| Gegenstandsregeln | Questgegenstände mit Höchstmenge 1 (Vorschlag): `splitterkruemel`, `abgebrochener-schluessel`, `lagerschluessel`, `lagernotiz`, `brief-kranke-mutter`, `heilkraut`, `starker-heiltrank`, `pruefungspreis`. Kein Rezept erzeugt einen Questgegenstand und keines braucht einen. `starker-heiltrank` entsteht aus einer Kombination im Inventar, nicht aus einem Rezept. Questgegenstände treffen Rezepte nur in vorgesehenen Kombinationen (R01, R07, R06). Bisher keine Verstöße. | 2026-12-11 |
| Engine | Keine neuen Funde. Kombinieren und Benutzen kann die Engine schon (`combine`, `useItem`). R02 und R03 brauchen Zähler und Flags aus [engine-bedarf.md](../../../meta/engine-bedarf.md). Zeitdruck bei R06 käme dazu, falls gewollt. | 2026-12-11 |

## Offen

- **Mit welchem Rätsel fangen wir an?** Vorschlag (KI): K1-R02, weil die erste Rettung und ST-28 daran hängen. R01 kommt im Spiel zwar zuerst, steht aber für keine Rettung.
  **Antwort:**
- **Wo ist bei K1-R01 die zweite Schlüsselhälfte?** Vita findet eine im Professorenzimmer, ohne die zweite ist das Rätsel nicht lösbar. **Optionen (KI):** A) Der Professor für Alchemie-Techniken hat sie bei sich und schiebt sie unter der Tür durch. Dabei sagt er „Kann man kleben.“, das ist zugleich der Hinweis auf den Bindeleim. B) Sie steckt außen im Schloss, Vita zieht sie heraus. **Vorschlag:** A.
  **Antwort:**
- **Was soll der Mitschüler bei K1-R02 verwandeln?** Davon hängt ab, was Vita trennt und verbindet. **Optionen (KI):** A) Blei in Zinn, wie in der Vorlesung in Woche 1 gezeigt. In seinem Blei stecken fremde Späne: Klärwasser löst sie heraus, Bindeleim fügt das reine Blei wieder zusammen. B) Etwas anderes. **Vorschlag:** A.
  **Antwort:**
- **Woran merkt der Spieler bei K1-R02, dass das Material verunreinigt ist?** Zu sehen ist es nicht. **Optionen (KI):** A) Vita merkt es beim Ansehen: „Das ist nicht nur Blei.“ B) Der Mitschüler hat nachgewogen, das Gewicht stimmt nicht. **Vorschlag:** A.
  **Antwort:**
- **Wo hilft Vita ihm bei K1-R02?** Fest steht nur „außerhalb der Vorlesung“. **Optionen (KI):** A) im leeren Lehrsaal, B) in Vitas Zimmer. **Vorschlag:** A.
  **Antwort:**
- **Was holt Vita bei K1-R06 aus dem Materiallager?** Die Lagernotiz öffnet es, aber kein Gegenstand kommt von dort. Der [Spielablauf](../spielablauf.md) nennt nur „Zutaten“ (K1-A28), und ob Zutaten echte Gegenstände sind, ist noch nicht entschieden (Issue #160). Kommt dran, wenn wir an K1-R06 arbeiten.
  **Antwort:**
- **Heißt „rechtzeitig“ bei K1-R06 echter Zeitdruck?** Ein Zeitlimit wäre unfair für P-02 und bräuchte eine Engine-Funktion. Vorschlag (KI): nur erzählt, ohne Zeitlimit.
  **Antwort:**

## Ideen (KI-Vorschlag)

Auf Bitte von Fabian (2026-12-11), nicht entschieden. Übernommene Ideen stehen in den Rätseln, das Abschiedsgeschenk für K1-R08 ist verworfen (es ist die Box).

- **K1-R04, ein Buch fehlt:** [Plus Argentum](../../../figuren/plus-argentum-schulbully/plus-argentum-schulbully.md) (Schulbully) hat eines versteckt. Leitet direkt in das Mobbing danach über.
- **K1-R07, vertauschte Briefe:** Fynn, der Botenjunge aus dem [NPC-Pool](../../../figuren/npc-pool/npc-pool.md), hat Briefe vertauscht. Vita ordnet sie anhand der Siegel.
- **K1-R08, Form statt Wert:** Vita hat etwas Wertvolles in einer Form, die die Familie nicht nutzen kann, z. B. Schmuck. Mit einem Rezept wandelt sie es gleichwertig in etwas um, das die Gläubiger annehmen.