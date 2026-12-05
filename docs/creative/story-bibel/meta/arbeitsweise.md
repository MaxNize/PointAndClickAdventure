# Arbeitsweise

Wie Creative an der Story arbeitet. Gesammelt aus dem alten Story-Ordner (README, Beobachtungen in `ki-plan.md`) und dem Projektprozess.

## Wer entscheidet

- Story und Welt: Fabian, Mahmud und Benedict (Creative). Die KI macht Vorschläge, entscheidet aber nie.
- Ändert jemand eine Entscheidung des anderen, wird sie mit **„Benedict mitsehen“**, **"Mahmud mitsehen"** oder **„Fabian mitsehen“** markiert, bis der andere zustimmt.
- Eure Änderungen gelten mehr als Vorschläge der KI.

## Kennzeichnung

- Entschieden: mit Name in Klammern, z. B. *(Fabian)*, und Frage-ID, wenn es eine gibt.
- Nicht entschieden: **Vorschlag (KI)** oder *(KI-Vorschlag)*.
- Ideen von euch, die noch nicht entschieden sind: **Idee (Name), nicht entschieden**.
- Offene Fragen: alte ID (`KI-`, `AL-`, `PL-`, `RS-`, `NA-`, `ZL-`, `FG-`, `EN-`, `KA-`, `ST-`, `ME-`) oder neu `OP-nn` in [offene-punkte.md](offene-punkte.md).

## Regeln für die KI

Aus Fehlern im bisherigen Verlauf gelernt (`ki-plan.md`, Abschnitt „Beobachtungen“):

1. **Nur eintragen, was ausdrücklich gesagt wurde.** Zustimmung zu einer Idee („gute Idee“) ist keine Entscheidung über alle Details.
2. **Eigene Ergänzungen immer als Vorschlag kennzeichnen.**
3. **Bei jeder Änderung alle Dateien nach alten Formulierungen durchsuchen**, nicht nur die betroffene Stelle.
4. **Namen und Symbole nicht über das hinaus deuten, was gesagt wurde.**
5. **Vorbilder nur so weit übertragen, wie sie zur Story passen** ([abgrenzung.md](abgrenzung.md)).
6. **Menge und Einsatzort trennen:** „immer benutzbar“ heißt „überall einsetzbar“, nicht „unbegrenzt“.
7. **Widersprüche nicht selbst auflösen.** Als offenen Punkt eintragen, Optionen nennen, fragen.

## Werkzeuge

- Auf dem Branch `creative/temp` gibt es den Skill `story` (`.claude/skills/story/SKILL.md`). Er arbeitet mit `docs/creative/story/fragen.md` und `ki-plan.md`. **Diese Dateien gibt es in diesem Ordner nicht.** Wird dieser Ordner nach `main` gemergt, muss der Skill angepasst werden (eigene Aufgabe mit Label `prozess`), oder `fragen.md` und ein KI-Plan werden hier neu angelegt.
- Figurengrafiken und Styleguide liegen noch auf `creative/temp` (`docs/creative/temp/`). Auf `main` gibt es den [Artstyle](../../artstyle.md) als Stilreferenz.

## Projektregeln, die auch für Creative gelten

- Doku auf Deutsch, Commits als Conventional Commits auf Deutsch, z. B. `docs(story): …`.
- Doku-Aufgaben laufen über ein Issue mit Label `prozess` und enthalten keinen Code.
- Kein direkter Push auf `main`, kein Force-Push. Merge über einen PR, den eine andere Person freigibt ([Entwicklungsprozess](../../../prozess/entwicklungsprozess.md)).
- Inhalte kommen nur als SVG und JSON ins Spiel. Fehlt der Engine etwas, wird es als Story vorgeschlagen ([engine-bedarf.md](engine-bedarf.md)).
