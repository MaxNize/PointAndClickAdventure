# Entwicklungsprozess

Scrum im Projekt, für Menschen und Agenten. Das Board ist das [GitHub-Projekt Nr. 6](https://github.com/users/MaxNize/projects/6). Rollen stehen in [Stakeholder und Rollen](../voranalyse/01-stakeholder-und-rollen.md), die Teamvereinbarung als GRPI-Modell in der [README](../../README.md#team).

## Sprints

Jeder Sprint endet am Tag eines Reviews. Die Reviews sind die Vorlesungstermine. Sprint 3 und 4 teilen die Weihnachtspause, dazwischen gibt es kein Review.

| Sprint | Zeitraum | Review | Ziel |
|---|---|---|---|
| 1 | 19.11. bis 26.11. | 26.11. | Projekt steht |
| 2 | 26.11. bis 03.12. | 03.12. | `main` ist geschützt |
| 3 | 03.12. bis 17.12. | – | Ein Raum läuft |
| 4 | 17.12. bis 14.01. | 14.01. | Zwei Räume, Figur läuft |
| 5 | 14.01. bis 28.01. | 28.01. | Alchemie |
| 6 | 28.01. bis 18.02. | 18.02. | Lösbar und testbar |
| 7 | 18.02. bis 25.02. | 25.02. | Feature-complete |
| 8 | 25.02. bis 09.03. | 09.03. | Feature-Freeze: nur Tests, Fehlerkorrekturen und Doku |

Das letzte Review ist die Endpräsentation: 10 Minuten Vorgehen, 10 Minuten Produktvorstellung (Screenshots, Video, Erklärung), danach die Produktdemo.

## Statusweg eines Tickets

| Status | Bedeutung | Gesetzt von |
|---|---|---|
| Backlog | Entwurf, noch nicht geprüft | automatisch, sobald das Issue im Projekt ist |
| Bereit | Wortlaut geprüft, Abhängigkeiten geklärt | nur der PO |
| In Arbeit | Jemand hat angefangen | wer die Arbeit beginnt, von Hand |
| In Review | PR ist offen | automatisch, sobald der PR mit `Closes #n` verlinkt ist |
| Fertig | Definition of Done erfüllt | automatisch beim Merge des PRs oder Schließen des Issues |

Ohne `Closes #n` im PR bleibt das Ticket stehen. Wer einen PR nach Review-Kommentaren überarbeitet, setzt das Ticket zurück auf „In Arbeit“. `Aufwand` schätzt das Team im Sprint Planning, `Sprint` setzt das Planning. Beides setzt kein Agent.

## Welche Story darf angefangen werden

- Sie liegt im **aktuellen Sprint** (`sprint:@current`).
- Ihr Status ist **Bereit**.
- Sie hat keine offene „Blocked by“-Beziehung.
- Niemand anderes hat sie schon begonnen.

Ein Agent arbeitet an der Story des Menschen, der ihn startet (PR-06). Fehlt eine Voraussetzung im Katalog, legt er keine ID an, sondern schlägt sie dem PO vor.

## Definition of Done

Ein Ticket ist fertig, wenn alles gilt:

1. Das Akzeptanzkriterium ist durch einen Test belegt, der die Story-ID im Namen trägt (EP-07).
2. `make ci` endet nach der letzten Änderung mit Exit-Code 0 (EP-01). Befehl und Exit-Code stehen im PR.
3. Der PR nutzt die Vorlage, trägt die Story-ID im Titel (EP-08), enthält `Closes #n` und den Abschnitt „KI-Beteiligung“.
4. Doku und Verweise sind im selben PR nachgezogen.

## Review (freiwillig)

Seit der Retro ist ein Review nicht mehr Pflicht. Ein PR lässt sich mit grünem `ci-status` (EP-02) auch ohne Freigabe mergen. Das Ruleset verlangt 0 Approvals (EP-03, [Ruleset](../architektur/gates.md#github-ruleset)). Das gilt auch für Gate-Dateien und `AGENTS.md` (EP-11): Eine Architekten-Freigabe ist freiwillig. Eine Abnahme durch den PO vor dem Merge gibt es nicht mehr.

- **Wann ein Review sinnvoll ist:** bei Änderungen, die du selbst nicht sicher einschätzt, bei Gate-Dateien, bei größeren Umbauten der Engine. Wer prüfen soll, bittet die Person im PR.
- **Wer reviewt:** jede Person außer dem Autor. Wer einen Agenten startet, gilt als Autor. Zuständigkeit als Orientierung: Anforderungen, Doku und Prozess der PO, Code, Pipeline und Konfiguration Lars, Gate-Dateien die Architekten.
- **Gate-Regel bleibt:** Ein Gate wird nie geändert, um einen roten Lauf grün zu machen. Gate-Änderungen kommen in einen eigenen PR mit Begründung ([AGENTS.md](../../AGENTS.md)).
- **Akzeptanzkriterium:** Der Autor prüft es selbst und belegt es durch den Test mit Story-ID (EP-07). Der PO kann die Story nach dem Merge ansehen und das Ticket zurücksetzen, wenn das Kriterium nicht erfüllt ist.

Die Entscheidung steht in den [Entscheidungen](../entscheidungen.md).

## Aufgaben ohne Story-ID

Doku- und Prozessaufgaben laufen über Issues mit dem Label `prozess` und der Vorlage „Prozessaufgabe“. Sie enthalten **keinen Code**. Für Code gilt immer: Story-ID, sonst kein Code.

## Fehler melden

Wer beim Spielen einen Fehler findet, ruft in Claude Code `/bug-report` auf und beschreibt ihn in eigenen Worten. Der Skill fragt nach, was fehlt, und legt nach einem Ja ein Issue mit Label `bug` an: Kategorie, Priorität, geschätzter Aufwand, Schritte zum Nachstellen, zugewiesen an Lars. Ohne Claude Code geht es über das [Formular](https://github.com/MaxNize/PointAndClickAdventure/issues/new?template=bug.yml).

- **Einschätzung:** Priorität und Aufwand im Issue sind ein Vorschlag. Die Felder auf dem Board füllt, wer den Fehler einplant: Hoch = Must, Mittel = Should, Niedrig = Could.
- **Titel:** Die Anforderungsnummer steht am Ende in Klammern, nie am Anfang. Sonst wird EP-21 in allen Pull Requests rot.
- **Übersicht:** `/bug-report` mit „Welche Bugs sind offen?“ listet alle nach Priorität.

## Creative: Arbeit in Kapiteln

Alle Kapitel sind fertig entworfen ([Kapitel](../creative/story/game/kapitel.md), [Spielablauf](../creative/story/game/spielablauf.md)). Jede Person in Creative hat deshalb **einen festen Bereich** und arbeitet ihn Kapitel für Kapitel ab: Prolog, Kapitel 1, Kapitel 2, Kapitel 3. Ist ihr Teil eines Kapitels fertig, macht sie sofort im nächsten Kapitel weiter. Sie wartet nicht auf die anderen Bereiche.

- **Kapitel-Issues:** Für jedes Kapitel gibt es von Anfang an ein Issue. Titel `Kapitel: <Name>`, Vorlage „Kapitel“, Label `prozess`, Typ `Prozess`, Bereich `Creative`.
- **Sub-Issues:** Jedes Kapitel-Issue bekommt ein Sub-Issue je Bereich mit dem Titel `<Kapitel>: <Bereich>`. Jedes Sub-Issue nutzt die Vorlage „Prozessaufgabe“ und ist der zuständigen Person zugewiesen. Pfade relativ zu [`docs/creative/`](../creative/README.md).

  | Bereich | Zuständig | Ergebnis je Kapitel |
  |---|---|---|
  | Rätsel | Fabian | Rätsel des Kapitels bestätigt in `story/game/raetsel/`, Gegenstände und Rezepte in der Gegenstandsliste |
  | Assets | Benedict | Figuren unter `figuren/<figur>/`, Räume unter `szenen/<szene>/`, Gegenstände als Grafik |
  | Storyboard | Mahmud, Hilfe von Dimitrios | Bildabfolgen der Zwischensequenzen unter `story/storyboard/`, eine Datei pro Sequenz |
  | Dialoge | Dimitrios | Dialogskizzen aller Gespräche des Kapitels |
  | Umsetzen | Fabian und Benedict, bei Bedarf Ivan | Inhalte unter `content/`, `npm run validate` ohne Fehler |
  | Durchspielen und abnehmen | Ivan | Lösungsweg des Kapitels mit Checkpoints, ohne Sackgasse durchgespielt |

  Braucht ein Kapitel mehr, kommt ein Sub-Issue dazu, z. B. beim Prolog das Intro.
- **Abhängigkeiten:** Rätsel, Assets, Storyboard und Dialoge laufen parallel. „Umsetzen“ ist blockiert durch die vier Sub-Issues desselben Kapitels (native „Blocked by“-Beziehung), „Durchspielen und abnehmen“ durch „Umsetzen“.
- **Abschluss:** Das Kapitel-Issue wird geschlossen, wenn alle Sub-Issues geschlossen sind.
- **Commitment:** Die Zahlen aus dem [Projektsteckbrief](../projektsteckbrief.md) (Räume, Rätsel, Rezepte, Kapitel) sammeln die Tickets #72, #73, #76 und #77 über alle Kapitel. Sie werden geschlossen, sobald die Zahl erreicht ist.

## Branches und Worktrees

Keine Arbeit im Hauptverzeichnis (EP-14). `make worktree STORY=<id>` holt `origin` und legt auf `origin/main` einen Worktree unter `../worktrees/<kurzname>` (neben dem Hauptverzeichnis) und einen Branch `<typ>/<id-klein>-<kurzname>` an. Aufrufbar im Hauptverzeichnis und in jedem Worktree.

- **Kurzname:** aus dem Bereich der Katalogzeile, Umlaute umschrieben (`FA-E-09 Klick außerhalb` → `klick-ausserhalb`). `NAME=<kurzname>` überschreibt ihn.
- **Typ:** der Typ des Conventional Commit, `ci` für EP, sonst `feat`. `TYPE=<typ>` überschreibt ihn, z. B. `TYPE=fix` oder `TYPE=docs`.
- **Beispiel:** `make worktree STORY=FA-E-07` → `../worktrees/laufen`, Branch `feat/fa-e-07-laufen`.
- **Danach:** `cd ../worktrees/<kurzname>`, `make check-worktree`, `make deps`. Der Branch verfolgt nicht `origin/main`, der erste Push ist `git push -u origin <branch>`.
- **Fehler** (Exit-Code 1, Regeln in [Gates](../architektur/gates.md#isolation-ep-14)): Story fehlt, steht nicht im Katalog oder ist gestrichen, Branch oder Verzeichnis gibt es schon.

Prozessaufgaben ohne Story-ID legen Worktree und Branch `docs/<kurzname>` von Hand an: `git worktree add ../worktrees/<kurzname> -b docs/<kurzname> origin/main`.

Commit-Nachrichten folgen Conventional Commits, der `commit-msg`-Hook lehnt andere ab (EP-06, [Commit-Format](../architektur/gates.md#commit-format-ep-06)).

## Rhythmus im Sprint

- **Planning:** Das Team schätzt `Aufwand` mit 1, 2, 3, 5, 8 und ordnet Stories dem Sprint zu. Alles über 8 wird geteilt. Alle Anforderungen im Katalog sind Zusagen.
- **Burndown:** Der Scrum Master legt ihn aus dem Projekt an (Insights) und legt am Sprint-Ende einen Screenshot ab.
- **Sprint-Zuordnung (EP-24):** Ein geschlossenes Ticket gehört dem Sprint, in dem es geschlossen wurde, egal welchen Sprint es vorher hatte. Das setzt `node tools/project/sync-sprint.mjs`. Der `pre-push`-Hook startet es bei jedem Push, ohne den Push zu blockieren. Einrichten, einmal pro Klon: `make setup`. Wirksam ist er nur bei Personen mit Schreibrecht im Projekt. Vor dem Review prüft `node tools/project/sync-sprint.mjs --check`, ob alles stimmt. Der `pre-push`-Hook prüft außerdem den Lint und bricht bei Befunden ab (EP-05, [Code-Gates](../architektur/gates.md#code-gates)). Beides wirkt nur in Klonen nach `make setup`.
- **Review:** Am Review-Tag zeigt das Team die Ergebnisse. Der Burndown steht pro Sprint in `docs/prozess/sprint-<n>.md`.
- **Retro:** einmal im Monat (GRPI-Abmachung, [README](../../README.md#team)), nicht mehr nach jedem Sprint. Der Scrum Master lädt ein. Die Notizen stehen in der `sprint-<n>.md` des Sprints, in dem die Retro stattfindet.

## Belege für die Präsentation

- **Empfohlen:** Bei Stories mit sichtbarer Wirkung ein Screenshot im PR, abgelegt unter `docs/praesentation/screenshots/<Story-ID>.png`.
- **Pflicht für den Scrum Master:** Burndown pro Sprint, Retro-Notizen pro Retro (siehe oben).

Aus diesen Dateien entsteht Teil 1 der Präsentation (Vorgehen), aus den Screenshots und dem Video Teil 2.
