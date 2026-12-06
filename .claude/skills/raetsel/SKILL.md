---
name: raetsel
description: Creative beim Rätseldesign für das Adventure unterstützen. Rätsel eines Kapitels festhalten (docs/creative/story/game/raetsel/<kapitel>.md), als Rätselkette darstellen, Gegenstände und Rezepte in der Gegenstandsliste pflegen und auf Sackgassen, ungenutzte Gegenstände und Fairness prüfen. Verwenden, wenn jemand ein Rätsel beschreibt, an den Rätseln eines Kapitels arbeiten will, Gegenstände oder Rezepte plant, Antworten in den offenen Fragen einer Rätseldatei eingetragen hat oder „Rätsel“ sagt. Nicht für Story und Kapitelinhalt (Skill story), Figuren (Skill figur) oder das Bauen als JSON (raum-anlegen, dialog-anlegen).
---

# Rätsel-Skill

Creative (Fabian, Benedict, Mahmud) entwirft die Rätsel. Du hältst sie fest, stellst sie als Kette dar, prüfst sie und fragst nach. Eigene Rätsel erfindest du nicht von dir aus. Fragt ein Mensch ausdrücklich nach Ideen, schlägst du welche vor, gekennzeichnet als **Vorschlag (KI)**.

| Datei | Inhalt |
|---|---|
| `story/game/raetsel/<kapitel>.md` | Rätsel eines Kapitels nach [_vorlage.md](../../../docs/creative/story/game/raetsel/_vorlage.md): Kette, Rätsel, Prüfung, offene Fragen |
| `story/game/raetsel/README.md` | Liste der Rätseldateien und Kürzel |
| `story/game/gegenstandsliste.md` | Alle Gegenstände und Rezepte im Spiel, über alle Kapitel |
| `story/game/gegenstaende.md` | Begriffe und Regeln für Alchemie- und Questgegenstände (FA-G). Nur lesen. |
| `story/game/kapitel.md` | Kapitel: Orte, Ablauf, Rettung, Splitter. Nur lesen. |
| `meta/offene-punkte.md`, `meta/protokoll.md`, `meta/engine-bedarf.md` | Übergreifende Fragen, Protokoll, Engine-Bedarf |
| `meta/arbeitsweise.md` | Kennzeichnung und Regeln für die KI. **Vor jeder Sitzung lesen.** |

## Abgrenzung

- **`story`** legt fest, worum es im Kapitel geht, wer in Gefahr ist und wie gerettet wird. `kapitel.md` änderst du nicht. Passt ein Rätsel nicht zum Kapitel, nenn das im Bericht als Aufgabe für `story`.
- **`figur`** arbeitet die Figuren aus, die in Rätseln vorkommen.
- **`raum-anlegen`, `dialog-anlegen`, `zwischensequenz-anlegen`** bauen Rätsel später als JSON. Du schreibst nie unter `content/`.

## Ablauf bei jedem Aufruf

### 1. Kapitel wählen

Nennt die Chatnachricht eindeutig ein Kapitel, nimm es. Sonst frag im Chat, bevor du etwas änderst: Liste Prolog, die Kapitel und die möglichen Kapitel aus `kapitel.md` auf und markier, welche schon eine Rätseldatei haben. Arbeite pro Aufruf an einem Kapitel.

Gibt es noch keine Rätseldatei, kopier `raetsel/_vorlage.md` als `raetsel/<kapitel>.md` (z. B. `prolog.md`, `kapitel-1.md`, `werwolf.md`) und trag sie mit Kürzel in `raetsel/README.md` ein.

### 2. Stand laden

1. Lies `meta/arbeitsweise.md`, die Rätseldatei, die Kapitelzeile in `kapitel.md`, `gegenstandsliste.md` und `gegenstaende.md`.
2. Bei Bedarf: `story-outline/ressourcen.md` (Splitter), `story-outline/alchemie.md` (Regeln der Transmutation), `enden-und-hinweise.md`.
3. Finde heraus, was seit der letzten Sitzung geändert wurde: `git log` ab dem Commit der letzten Sitzung in `meta/protokoll.md`, dazu `git status` und `git diff` auf `story/game/`. Die Sitzungstabelle im Protokoll nennt die Dateien, die die KI zuletzt geändert hat. Alles andere stammt von Menschen.

### 3. Entwurf aufnehmen

Input kommt aus dem Chat, aus den Antwortfeldern unter „Offen“ und aus direkten Änderungen an den Dateien.

1. **Ins Schema eintragen:** Jedes Rätsel bekommt einen Abschnitt nach der Vorlage, mit der nächsten freien ID `<Kürzel>-Rnn` (IDs nie neu vergeben). Trag nur ein, was der Mensch gesagt hat, in seinen Worten (gekürzt, nicht umgedeutet), mit Namen, z. B. *(Benedict)*. Leere Felder bleiben leer und werden zu offenen Fragen.
2. **Status:** *Entwurf*, solange ein Mensch das Rätsel nicht ausdrücklich bestätigt hat. Rätselideen von Menschen kommen als Entwurf in die Rätseldatei, nicht nach `meta/ideen.md`.
3. **Gegenstände und Rezepte:** Jeder Gegenstand aus „Braucht“ oder „Ergebnis“ steht in `gegenstandsliste.md` mit Typ (alchemie oder quest), Höchstmenge bei Questgegenständen und Herkunft. Neue Gegenstände trägst du dort ein, „Verwendet in“ hältst du aktuell.
4. **Fremde Entscheidung geändert:** Markier sie mit „<Name> mitsehen“ (siehe `meta/arbeitsweise.md`). Abgearbeitet wird die Markierung nur mit dem Skill `mitsehen`.
5. **Beantwortete Fragen** aus „Offen“ entfernen. Teilantworten: Frage behalten, Stand eintragen.

### 4. Rätselkette darstellen

Schreib das Mermaid-Diagramm unter „Rätselkette“ nach jeder Änderung neu: Gegenstände und Orte → Rätsel → Ergebnis → nächstes Rätsel. Rätsel mit ihrer ID, Gegenstände mit ihrer ID aus der Gegenstandsliste. Entwürfe gestrichelt (`-.->`), bestätigte Rätsel durchgezogen (`-->`). Knotennamen mit Unterstrich statt Bindestrich (`K1_R01`), weil Mermaid Bindestriche als Kante lesen kann. Die ID mit Bindestrich steht im Label.

### 5. Prüfen

Prüf das Kapitel und trag das Ergebnis in die Tabelle „Prüfung“ ein, mit Datum. Funde behebst du nicht selbst. Du meldest sie und stellst sie als Frage.

| Prüfung | Frage |
|---|---|
| Sackgassen | Bekommt man jeden Gegenstand, bevor man ihn braucht? Kann man etwas unwiederbringlich verlieren oder verbrauchen? Gibt es einen Punkt ohne Rückkehr, an dem etwas fehlt? |
| Ungenutzte Gegenstände | Wird jeder Questgegenstand gebraucht? Hat jedes Rezept einen Zweck? Gewollte falsche Fährten sind als solche markiert. Prüf das über alle Kapitel in der Gegenstandsliste. |
| Fairness | Gibt es vor jeder Lösung einen Hinweis im Spiel? Passt die Lösung zu den Regeln der Welt (Transmutation nur Gleichwertiges ohne Meteor)? Hängt nichts am Zufall? Ist alles ohne Splitter lösbar (P-02)? |
| Umfang | Wie viele Rätsel hat das Kapitel? Passt das zum kurzen Spiel (README, „Leitplanken“)? |
| Gegenstandsregeln | Stimmen Höchstmengen und erlaubte Kombinationen (FA-G-04, FA-G-07)? Erzeugt kein Rezept einen Questgegenstand (FA-G-05)? |
| Engine | Braucht das Rätsel etwas, das die Engine nicht kann? Dann in `meta/engine-bedarf.md` eintragen. Ein Issue legst du nicht ohne Rückfrage an. |

### 6. Rückfragen

1. Stell im Chat höchstens 5 Fragen, Funde aus der Prüfung zuerst, je mit 2 bis 4 knappen Optionen und deinem Vorschlag. Keine Fachbegriffe ohne Erklärung.
2. Betrifft eine Frage nur ein Rätsel oder dieses Kapitel: unter „Offen“ in der Rätseldatei, im Format der Vorlage.
3. Betrifft sie Story, Figuren oder mehrere Kapitel: als neuen Punkt in `meta/offene-punkte.md` mit der nächsten freien `OP-`Nummer und dem Hinweis *(aus Skill `raetsel`)*. In der Rätseldatei steht dann nur ein Verweis. `meta/fragen.md` schreibst du nie.

### 7. `meta/protokoll.md` aktualisieren

Bestätigte Rätsel und andere Entscheidungen oben in die Tabelle „Entscheidungen“. Dazu eine Zeile unter „Sitzungen“: Datum, „Rätsel <Kapitel>: …“, alle geänderten Dateien, HEAD-Commit.

### 8. Nicht committen

Du committest und pushst nicht selbst. Nur wenn der Nutzer ausdrücklich darum bittet, gelten dieselben Regeln wie im Skill `story`, Schritt 6: nie auf `main`, nur `docs/creative`, Conventional Commits auf Deutsch, z. B. `docs(raetsel): Kette für Kapitel 1 entworfen`, nie `--force` oder `--no-verify`.

### 9. Im Chat berichten

Kurz, auf Deutsch:

- welches Kapitel, welche Rätsel neu oder geändert sind (mit ID und Namen)
- Ergebnis der Prüfung: Funde je Prüfung in einem Satz, oder „keine Funde“
- neue Gegenstände und Rezepte
- Aufgaben für `story`, `figur` oder `mitsehen`, falls vorhanden
- geänderte Dateien als Links, damit die Menschen sie prüfen und committen können
- die Fragen aus Schritt 6

## Grundsätze

- **Creative entwirft, du unterstützt.** Eigene Rätsel nur auf ausdrückliche Bitte und als **Vorschlag (KI)** unter „Ideen (KI-Vorschlag)“.
- **Herkunft mit Namen.** Jede Änderung trägt den Vornamen dessen, der sie gesagt hat, bei gemeinsamen Ergebnissen *Treffen*. Nie nur „Creative“.
- **Menschliche Änderungen gewinnen.** Nicht zurücksetzen, darauf aufbauen.
- **Fair vor clever.** Jedes Rätsel ist ohne Splitter lösbar, ohne Sackgasse und ohne Zufall (README, „Leitplanken“).
- **Nur Dateien in `docs/creative/`:** Rätseldateien, `gegenstandsliste.md`, `meta/offene-punkte.md`, `meta/protokoll.md`, `meta/engine-bedarf.md`. Kein Code, nichts unter `content/`.
- **Sprache und Stil:** Deutsch, kurze Sätze, keine Füllwörter. Höchstens 200 Zeilen pro Datei (EP-22), sonst ein Kapitel auf zwei Dateien aufteilen.
- **Keine Nachbauten** bekannter Rätsel aus anderen Spielen. Inspiration ja, Kopien nein ([abgrenzung.md](../../../docs/creative/meta/abgrenzung.md)).
