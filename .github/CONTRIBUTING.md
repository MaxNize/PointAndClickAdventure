# Mitmachen

So arbeitest du im Projekt, ob Mensch oder Agent. Die Details stehen in den verlinkten Dokumenten, hier ist der Ablauf in Kürze.

## Ablauf

1. **Story nehmen:** Jede Code-Aufgabe gehört zu einer Story mit ID. Nimm Stories im aktuellen Sprint mit Status „Bereit“ und ohne offene „Blocked by“-Beziehung. Fehlt eine Story, schlag sie dem PO vor. Doku- und Prozessaufgaben laufen über ein Issue mit Label `prozess` und enthalten keinen Code. ([Entwicklungsprozess](../docs/prozess/entwicklungsprozess.md))
2. **Einrichten:** Einmal pro Klon `make setup` (Git-Hooks, Abhängigkeiten).
3. **Branch und Worktree:** Arbeite nie im Hauptverzeichnis. Branch `<typ>/<kurzname>` mit dem Typ des Conventional Commit (`feat`, `fix`, `docs`).
4. **Umsetzen:**
   - Tests tragen die Story-ID im Namen.
   - Neue Inhalte (Räume, Figuren, Gegenstände) kommen als SVG und JSON ins Spiel, ohne Codeänderung. Dafür gibt es die [Anleitung für Creative](../docs/creative/guides/mit-der-engine-arbeiten.md).
   - Vor einer Engine-Änderung das [Engine-Konzept](../docs/architektur/engine-konzept.md) lesen.
5. **Prüfen:** `make ci` nach der letzten Änderung, Exit-Code 0.
6. **Commit:** Conventional Commits auf Deutsch, z. B. `feat: Figur läuft zum Klickpunkt`. Kein `--no-verify`.
7. **PR öffnen:** Mit der Vorlage, Story-ID im Titel, `Closes #n` im Text und Abschnitt „KI-Beteiligung“. Ohne `Closes #n` bleibt das Board stehen.
8. **Merge:** Wenn `ci-status` grün ist. Ein Review ist freiwillig.

## Review

Ein Review ist nicht Pflicht. Bitte im PR eine Person um Prüfung, wenn du dir bei einer Änderung nicht sicher bist, bei Gate-Dateien oder bei größeren Umbauten der Engine. Wer einen Agenten startet, gilt als Autor. Das Akzeptanzkriterium prüfst du selbst und belegst es durch den Test mit Story-ID. Mehr dazu im [Entwicklungsprozess](../docs/prozess/entwicklungsprozess.md#review-freiwillig).

## Regeln, die immer gelten

- **Gates nicht abschwächen:** Ändere nie eine Prüfung, um einen roten Lauf grün zu machen. Ist eine Regel falsch, sag es und ändere sie in einem eigenen PR mit Begründung.
- **Kein Force-Push, kein direkter Push auf `main`.**
- **Fehler mit Code:** Fehler tragen einen stabilen Code `<bereich>.<grund>`, z. B. `state.unknown`.
- **Sprache:** Doku, UI-Texte und Commits auf Deutsch, Bezeichner im Code auf Englisch.
- **Neue Anforderungen:** Nach den [Qualitätskriterien](../docs/vorgaben-modul.md#qualitätskriterien), „Das System muss …“, eine Anforderung pro Zeile, messbar. Danach Issues nach [Issues aus Anforderungen](../docs/prozess/issues-aus-anforderungen.md).

## Agenten

Agenten folgen denselben Regeln und zusätzlich [AGENTS.md](../AGENTS.md).

## Weiterlesen

- [Doku-Übersicht](../docs/README.md)
- [Anforderungen](../docs/voranalyse/03-anforderungen.md)
- [Gates](../docs/architektur/gates.md)
