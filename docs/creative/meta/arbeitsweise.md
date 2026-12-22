# Arbeitsweise

Wie Creative an der Story arbeitet. Gesammelt aus dem alten Story-Ordner (README, Beobachtungen im alten `ki-plan.md`) und dem Projektprozess.

## Wer entscheidet

- Story und Welt: Fabian, Mahmud und Benedict (Creative). Die KI macht Vorschläge, entscheidet aber nie.
- Ändert jemand eine Entscheidung des anderen, wird sie mit **„Benedict mitsehen“**, **"Mahmud mitsehen"** oder **„Fabian mitsehen“** markiert, bis der andere zustimmt. Abgearbeitet werden die Markierungen mit dem Skill `mitsehen`. Lehnt jemand ab, wird daraus ein strittiger Punkt (`OP-`), an der Stelle steht dann „strittig (OP-nn)“.
- Eure Änderungen gelten mehr als Vorschläge der KI.

## Kennzeichnung

- Entschieden: mit Name in Klammern, z. B. *(Fabian)*, und Frage-ID, wenn es eine gibt.
- Nicht entschieden: **Vorschlag (KI)** oder *(KI-Vorschlag)*.
- Ideen von euch, die noch nicht entschieden sind: stehen mit Name und Datum in [ideen.md](ideen.md), nicht im Kanon. Ausnahme: Ein Konzept für eine ganz neue Figur wird als Figur mit Status *Vorschlag* angelegt.
- Offene Fragen zu einer einzelnen Figur stehen in ihrer Datei unter „Offen“, mit Antwortfeld.
- Figuren in Story- und Rätseldateien: bei der ersten Erwähnung der verlinkte Name mit Rolle, z. B. „Regina Aurum (Zimmerpartnerin)“, danach reicht die Rolle *(Fabian, 2026-12-23)*.
- Offene Fragen: alte ID (`KI-`, `AL-`, `PL-`, `RS-`, `NA-`, `ZL-`, `FG-`, `EN-`, `KA-`, `ST-`, `ME-`) oder neu `OP-nn` in [offene-punkte.md](offene-punkte.md).

## Regeln für die KI

Aus Fehlern im bisherigen Verlauf gelernt (alter `ki-plan.md`, Abschnitt „Beobachtungen“):

1. **Nur eintragen, was ausdrücklich gesagt wurde.** Zustimmung zu einer Idee („gute Idee“) ist keine Entscheidung über alle Details.
2. **Eigene Ergänzungen immer als Vorschlag kennzeichnen.**
3. **Bei jeder Änderung alle Dateien nach alten Formulierungen durchsuchen**, nicht nur die betroffene Stelle.
4. **Namen und Symbole nicht über das hinaus deuten, was gesagt wurde.**
5. **Vorbilder nur so weit übertragen, wie sie zur Story passen** ([abgrenzung.md](abgrenzung.md)).
6. **Menge und Einsatzort trennen:** „immer benutzbar“ heißt „überall einsetzbar“, nicht „unbegrenzt“.
7. **Widersprüche nicht selbst auflösen.** Als offenen Punkt eintragen, Optionen nennen, fragen.

## Werkzeuge

Die Creative-Skills liegen unter `.claude/skills/<name>/SKILL.md`. Ruft sie im Chat mit Claude Code auf, z. B. `/story`, oder beschreibt einfach, woran ihr arbeiten wollt.

| Skill | Wofür |
|---|---|
| `story` | Story, Welt, Rolle der Figuren in der Handlung, Glossar, Ideen, Fragen in [fragen.md](fragen.md) |
| `figur` | eine Figur neu anlegen oder ausarbeiten |
| `raetsel` | Rätsel eines Kapitels festhalten, als Kette zeigen und prüfen |
| `mitsehen` | „<Name> mitsehen“-Markierungen für eine Person nacheinander abarbeiten |
| `raum-anlegen` | einen Raum als `room.json` (und Platzhalter-SVG) unter `content/` anlegen |
| `dialog-anlegen` | einen Dialog als JSON anlegen und anschließen |
| `zwischensequenz-anlegen` | eine Zwischensequenz als JSON anlegen und auslösen lassen |

- Der Skill `story` (`.claude/skills/story/SKILL.md`) betreut diesen Ordner. Ihr beantwortet die Fragen in [fragen.md](fragen.md) oder schreibt ihm im Chat. Er trägt die Antworten in die Themendateien ein, legt die Rolle der Figuren in der Handlung fest, pflegt [offene-punkte.md](offene-punkte.md), [protokoll.md](protokoll.md), [glossar.md](glossar.md) und [ideen.md](ideen.md) und stellt die nächsten Fragen.
- Der Skill `figur` (`.claude/skills/figur/SKILL.md`) arbeitet mit euch an einer Figur. Er fragt zuerst, an welcher Figur ihr weiterarbeiten wollt oder ob eine neue entsteht. Er pflegt Charakter, Beziehungen, Wissen, Sprechproben, Darstellung und die offenen Fragen in der Figurendatei.
- Der Skill `raetsel` (`.claude/skills/raetsel/SKILL.md`) unterstützt euch beim Rätseldesign. Ihr entwerft die Rätsel, er hält sie pro Kapitel unter [story/game/raetsel/](../story/game/raetsel/README.md) fest, zeichnet die Rätselkette, pflegt die [Gegenstandsliste](../story/game/gegenstandsliste.md) und prüft auf Sackgassen, ungenutzte Gegenstände und Fairness.
- Der Skill `mitsehen` (`.claude/skills/mitsehen/SKILL.md`) sammelt die offenen „<Name> mitsehen“-Markierungen für eine Person und geht sie einzeln mit ihr durch: zustimmen, ablehnen, anders fassen oder später. Erledigte Punkte entfernt er überall und aus den Listen in [zusammenfuehrung.md](zusammenfuehrung.md).
- Nur `story` schreibt [fragen.md](fragen.md). Andere Creative-Skills legen ihre Fragen als `OP-` in [offene-punkte.md](offene-punkte.md) an, `story` stellt sie.
- Die Skills committen und pushen nicht selbst. Ihr prüft die Änderungen und committet sie oder bittet den Skill ausdrücklich darum.
- Figurengrafiken, Generatoren und der Figuren-Styleguide liegen unter `docs/creative/figuren/`. Der [Artstyle](../guides/artstyle.md) ist die Stilreferenz für das ganze Spiel.

## Projektregeln, die auch für Creative gelten

- Doku auf Deutsch, Commits als Conventional Commits auf Deutsch, z. B. `docs(story): …`.
- Doku-Aufgaben laufen über ein Issue mit Label `prozess` und enthalten keinen Code.
- Kein direkter Push auf `main`, kein Force-Push. Merge über einen PR, den eine andere Person freigibt ([Entwicklungsprozess](../../prozess/entwicklungsprozess.md)).
- Inhalte kommen nur als SVG und JSON ins Spiel. Fehlt der Engine etwas, wird es als Story vorgeschlagen ([engine-bedarf.md](engine-bedarf.md)).
