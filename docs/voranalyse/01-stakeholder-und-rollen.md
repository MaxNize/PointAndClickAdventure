# Stakeholder und Rollen

Schritt 1 der Voranalyse. Ergebnis: wer betroffen ist (SH), welche Rollen das System kennt (SR) und wer im Projekt was verantwortet (PR). Weiter mit [Personas](02-personas.md).

## Stakeholder

Einfluss und Interesse: Einschätzung des Teams, Skala hoch / mittel / gering.

| ID | Stakeholder | Erwartung | Einfluss | Interesse | Umgang |
|---|---|---|---|---|---|
| SH-01 | Dozent / Prüfer | Messbare Zusagen, nachvollziehbarer Prozess | hoch | hoch | eng einbinden |
| SH-02 | Projektteam | Machbarer Umfang, klare Aufteilung. Erstellt auch alle Assets selbst. | hoch | hoch | eng einbinden |
| SH-03 | Hochschule | Rolle wird beim Dozenten erfragt (siehe [Offene Fragen](../offene-fragen.md)) | hoch | gering | zufriedenstellen |
| SH-04 | Gelegenheitsspieler | Ohne Installation am Rechner spielen, Fortschritt bleibt erhalten | gering | mittel | über Persona P-01 |
| SH-05 | Genre-Fans | Faire Rätsel, keine Sackgassen | gering | hoch | über Persona P-02 |
| SH-06 | Anbieter KI-Werkzeug, Git-Hoster | Nutzungsbedingungen, Kontingente | mittel | gering | beobachten |

**Einfluss-Interesse-Matrix**

| | Interesse gering | Interesse mittel / hoch |
|---|---|---|
| **Einfluss hoch** | zufriedenstellen: SH-03 | eng einbinden: SH-01, SH-02 |
| **Einfluss mittel** | beobachten: SH-06 | – |
| **Einfluss gering** | – | über Personas vertreten: SH-04, SH-05 |

**Folgerung:** Die Spieler haben kaum Einfluss, aber das Produkt ist für sie. Sie kommen über Personas ins Backlog.

**KI-Agenten sind keine Stakeholder.** Sie haben kein eigenes Interesse, handeln aber im Projekt. Deshalb haben sie eine Projektrolle (PR-06) mit festen Rechten. Ihre Arbeit verantwortet der Mensch, der sie startet.

## Systemrollen

Rollen, die das Spiel kennt. Sie stehen in der Spalte „Nutzerrolle“ der FA.

| ID | Rolle | Wer | Zugang |
|---|---|---|---|
| SR-01 | Spieler | jede Person im Desktop-Browser | ohne Konto, über die URL |
| SR-02 | Entwickler | Teammitglied oder Agent | Entwicklungsmodus, nur im Entwicklungs-Build (FA-DEV-01 bis FA-DEV-06) |

Keine Admin- oder Kontorolle: Es gibt kein Backend. Kommt eine Online-Speicherung dazu, entsteht die Rolle „Registrierter Spieler“.

## Projektrollen

Vorgehen: Scrum. Sieben Personen. Besetzung und Schwerpunkte stehen im GRPI-Modell der [README](../../README.md#team), seit 2026-12-01 gilt es als Quelle für die Rollen.

| ID | Rolle | Person | Verantwortung | Rechte im Repo |
|---|---|---|---|---|
| PR-01 | Product Owner | Max | Backlog, Priorisierung, Prüfung gegen Akzeptanzkriterien, vertritt die Personas | Story auf „fertig“ setzen |
| PR-02 | Scrum Master | Dimi | Projektorganisation, Team- und Teammanagement, Weekly und Retro, Prozess, Hindernisse, Definition of Done, Abschlusspräsentation | Story freiwillig prüfen, wenn PR-01 sie selbst umgesetzt hat |
| PR-03 | Architekt | Lars, Benedict | [Engine-Konzept](../architektur/engine-konzept.md), Architekturgrenzen, Gates, Schwellenwerte, `AGENTS.md`, Pipeline. Lars plant und baut die Engine und die Engine-Verträge, der Umfang der Engine wird mit Benedict abgestimmt | Code-Owner der Gate-Dateien, Freigabe freiwillig (EP-11) |
| PR-04 | Creative | Fabian, Benedict, Mahmud | Story, Räume, Figuren, Gegenstände, Animationen, Rätsel, Dialoge, Ton, Lösungsweg mit Checkpoints. Fabian: Story und Rätsel (machbar, fair). Benedict: Story und Asset-Design, Brücke zur Architektur. Mahmud: Szenen aus Assets, Dialogen und Story zusammensetzen. Vorgabe zu Alchemie und Quests: [Gegenstände](../creative/story/game/gegenstaende.md). Alle Assets entstehen im Team. | Code-Owner von `content/` |
| PR-05 | Entwickler | Lars | Spiellogik, Oberfläche, Entwicklungsmodus, Tests der Engine | – |
| PR-06 | Agent | – | Aufgaben einer Story im eigenen Worktree | Rechte und Verbote: EP-11 bis EP-15 |
| PR-07 | Testing / QA | Ivan | Qualitätssicherung, Bug-Suche, Anforderungen und Tickets zu gefundenen Fehlern schreiben | – |

Alle Menschen (PR-01 bis PR-05 und PR-07) dürfen Agenten starten und PRs anderer freigeben (freiwillig).

**Regeln der Rollentrennung**
1. Wer einen Agenten startet, gilt als Autor von dessen PR. Eine Freigabe ist freiwillig (EP-03), ein Review übernimmt dann eine andere Person.
2. Gate-Änderungen kommen in einen eigenen PR mit Begründung, nie zusammen mit Spielcode.
3. Benedict sitzt in PR-03 und PR-04, Lars in PR-03 und PR-05. Er verantwortet damit das Schema der Inhaltsdateien, die Schnittstelle zwischen Creative und Code.
