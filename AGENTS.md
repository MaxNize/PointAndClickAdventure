# AGENTS.md

Regeln für KI-Agenten (Claude Code, Codex, Copilot, …) in diesem Repo. Menschen folgen denselben Regeln.

**Stand:** Voranalyse, noch kein Spielcode. `make ci` gibt es (EP-01), `make worktree` auch (EP-14).

## Bevor du anfängst

1. Lies [docs/README.md](docs/README.md). Die Anforderungen stehen in [docs/voranalyse/03-anforderungen.md](docs/voranalyse/03-anforderungen.md).
2. Jede Code-Aufgabe gehört zu einer Story mit ID. Ohne Story kein Code: Schlag zuerst die Story vor (EP-08). Doku- und Prozessaufgaben laufen über ein Issue mit Label `prozess` und enthalten keinen Code.
3. Arbeite in einem eigenen Git-Worktree mit eigenem Branch, nie im Hauptverzeichnis (EP-14). `make worktree STORY=<id>` legt beides auf `origin/main` an, Optionen im [Entwicklungsprozess](docs/prozess/entwicklungsprozess.md#branches-und-worktrees). Im neuen Worktree zuerst `make check-worktree`: Im Hauptverzeichnis bricht es ab (Skript Exit-Code 1, `make` meldet 2). Danach `make deps`.
4. Lies [docs/prozess/entwicklungsprozess.md](docs/prozess/entwicklungsprozess.md). Nimm nur Stories im aktuellen Sprint mit Status „Bereit“ und ohne offene „Blocked by“-Beziehung.

## Während der Arbeit

- **Architektur:** Lies [docs/architektur/engine-konzept.md](docs/architektur/engine-konzept.md) vor jeder Engine-Änderung.
- **Inhalte nur als SVG und JSON:** Räume, Figuren, Gegenstände und Animationen kommen ohne Codeänderung ins Spiel (NF-W-01). Musst du für neuen Inhalt `.ts`/`.tsx` ändern, fehlt eine Engine-Funktion: Schlag sie als Story vor. Für die 3D-Fassung unter `engine3d/` dürfen Asset-Quellen zusätzlich TypeScript sein.
- **Spiellogik ohne Browser:** `src/engine/core` importiert weder React noch GSAP und nutzt keine Browser-Globals (NF-W-02). React stellt nur dar und meldet Ereignisse über den Event-Bus.
- **Tests aus Akzeptanzkriterien:** Jeder Test trägt die Story-ID im Namen (EP-07).
- **Issues aus Anforderungen:** Lies [docs/prozess/issues-aus-anforderungen.md](docs/prozess/issues-aus-anforderungen.md), bevor du Issues anlegst. Zeig dem PO erst eine Vorschau. `Aufwand`, `Sprint`, `Priorität` und den Status „Bereit“ setzt du nicht.
- **Fehler mit Code:** Fehler tragen einen stabilen Code `<bereich>.<grund>`, z. B. `state.unknown`.
- **Neue Anforderungen** erfüllen die [Qualitätskriterien](docs/vorgaben-modul.md#qualitätskriterien): „Das System muss …“, eine Anforderung pro Zeile, messbar.
- **Sprache:** Doku, UI-Texte und Commits auf Deutsch. Bezeichner im Code auf Englisch.

## Gates, die du nicht abschwächst

Gate-Dateien legen fest, was „fertig“ heißt: CI-Workflows, Git-Hooks, Lint- und Test-Konfiguration, Schwellenwerte, `CODEOWNERS`, `AGENTS.md`. Ein Architekt kann Änderungen daran prüfen, die Freigabe ist freiwillig (EP-11).

- Ändere nie ein Gate, um einen roten Lauf grün zu machen. Ist eine Regel falsch, sag es und ändere sie in einem eigenen PR mit Begründung.
- Verboten: `--no-verify` (EP-12), Force-Push (EP-04), direkter Push oder Merge auf `main` (EP-02).

## Bevor du „fertig“ sagst

1. Führe `make ci` nach deiner letzten Änderung aus. Berichte das Ergebnis ehrlich: Befehl, Exit-Code, bei Fehlern die Ausgabe. Nie „sollte funktionieren“ (EP-15).
2. Committe nur, wenn du darum gebeten wirst. Format: Conventional Commits (EP-06).
3. Öffne den PR mit der Vorlage, inklusive Abschnitt „KI-Beteiligung“, Story-ID im Titel und `Closes #n` im Text, sonst bleibt das Board stehen. Wer dich gestartet hat, gilt als Autor. Ein Review ist freiwillig (EP-03). Wer eine Freigabe will, bittet im PR darum, siehe Entwicklungsprozess. Das Akzeptanzkriterium prüfst du selbst.
