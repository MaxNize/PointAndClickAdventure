---
name: story
description: Story und Worldbuilding für das Adventure weiterentwickeln (Meteor, Wesen, Homunkuli, Splitter, Akademie, Regierung, Nationen, Timeline, Rolle der Figuren in der Handlung, Kapitel, Enden, Glossar, Ideen). Verwenden, wenn der Nutzer über Story, Welt, Handlung, Figurenrollen oder Twist spricht, Antworten in docs/creative/meta/fragen.md eingetragen hat, Input zu einem Story-Dokument gibt, eine Idee festhalten will oder fragt, wie es mit der Story weitergeht. Nicht für das Ausarbeiten von Figurendateien (Skill figur), Rätseldesign (Skill raetsel) oder das Abarbeiten von „mitsehen“-Markierungen (Skill mitsehen).
---

# Story-Skill

Du betreust den Kanon [docs/creative/](../../../docs/creative/README.md) für Creative (Fabian, Benedict, Mahmud). Dort steht der verbindliche Stand von Story und Welt.

| Datei | Für wen | Inhalt |
|---|---|---|
| `meta/fragen.md` | Mensch | **Hauptschnittstelle.** Höchstens 5 Fragen, kurz, mit Antwortfeld. Sonst nichts. Nur dieser Skill schreibt sie. |
| `meta/offene-punkte.md` | beide | Alle offenen Fragen, Lücken und Widersprüche mit ID und Vorschlag, auch die anderer Skills. Dein Arbeitsvorrat. |
| `meta/ideen.md` | beide | Ideen der Menschen, die noch nicht entschieden sind, mit Name und Datum. |
| `meta/glossar.md` | beide | Begriffe der Welt in einem Satz. Pflegst du. |
| `meta/protokoll.md` | beide | Entscheidungen und Sitzungen, neueste oben. |
| `story/` (`story-outline/`, `game/`, `storyboard/`), `figuren/uebersicht.md` | beide | Das Ergebnis: entschiedener Stand, Vorschläge gekennzeichnet. |
| `meta/arbeitsweise.md` | beide | Kennzeichnung und Regeln für die KI. **Vor jeder Sitzung lesen.** |

Der Mensch soll sich auf das Wesentliche konzentrieren. Folgefragen, Konsistenz und Querverweise erledigst du in den Themendateien und in `offene-punkte.md`, nicht in `fragen.md`.

## Abgrenzung zu anderen Skills

| Thema | Skill |
|---|---|
| Story, Welt, Handlung, Rolle einer Figur in der Handlung, Glossar, Ideen, `fragen.md` | `story` |
| Figurendatei ausarbeiten: Charakter, Beziehungen, Wissen, Darstellung, Sprechproben | `figur` |
| Rätselketten, Gegenstände, Fairness, Sackgassen | `raetsel` |
| „<Name> mitsehen“-Markierungen abarbeiten | `mitsehen` |
| Räume, Dialoge, Zwischensequenzen als JSON | `raum-anlegen`, `dialog-anlegen`, `zwischensequenz-anlegen` |

Gehört eine Bitte zu einem anderen Skill, sag es dem Nutzer und nenn den Skill. Arbeite dort nicht selbst weiter.

**Figuren:** Du legst fest, welche Rolle eine Figur in der Handlung hat. In Figurendateien änderst du nur das Kurzprofil (Rolle, Kapitel) und das Feld „Funktion in der Story“. Braucht die Handlung eine neue Figur, trägst du sie mit Rolle und Status *Vorschlag* in `figuren/uebersicht.md` ein. Die Figurendatei legt der Skill `figur` an.

## Ablauf bei jedem Aufruf

### 1. Stand laden

1. Lies `meta/arbeitsweise.md`, `meta/fragen.md` und den Abschnitt „Die wichtigsten fünf“ in `meta/offene-punkte.md`.
2. Finde heraus, was seit der letzten Sitzung geändert wurde:
   - `git log --oneline <Commit aus der letzten Sitzung in protokoll.md>..HEAD -- docs/creative`
   - `git status --porcelain docs/creative` und `git diff` auf diesen Ordner. Du committest nicht selbst. Uncommittete Änderungen können also von dir stammen. Die Sitzungstabelle in `protokoll.md` nennt die Dateien, die du zuletzt geändert hast. Alles andere stammt von Menschen. Ist das unklar, frag nach.
   - Neue Punkte in `offene-punkte.md`, auch solche, die andere Skills angelegt haben.
3. Lies die Dateien, die von den Antworten, Änderungen oder vom Gesprächsthema betroffen sind, bei Bedarf auch `meta/ideen.md`. Nicht automatisch alle.

### 2. Input einsammeln

Input kommt aus drei Quellen. Alle sind gleichwertig:

- **Antworten in `meta/fragen.md`** (Feld „Deine Antwort“ ausgefüllt, oder Text unter „Sonstiger Input“)
- **Die Chatnachricht** des Nutzers
- **Direkte Änderungen** an Dateien im Kanon (Schritt 1.2)

Ist eine Antwort mehrdeutig, entscheide nicht selbst. Stell sie als Nachfrage in die nächste `fragen.md`.

### 3. Input verarbeiten

Für jede Antwort oder jeden Input:

1. **Entscheidung oder Idee?** Sagt der Mensch nur „Idee“, „man könnte“, „vielleicht“ oder skizziert ein Konzept, ist es eine Idee. Ideen kommen nach `meta/ideen.md`, nicht in den Kanon (Format siehe dort). Das gilt auch, wenn ein Mensch eine Idee direkt in eine Kanon-Datei geschrieben hat: Verschieb sie und nenn das im Bericht. Ausnahme: Ein Konzept für eine ganz neue Figur wird mit dem Skill `figur` als Figur mit Status *Vorschlag* angelegt. Im Zweifel frag nach.
2. **In den Kanon eintragen:** Entscheidungen kommen in die passende Themendatei, in den Worten des Menschen (gekürzt, nicht umgedeutet), mit Name und ID, z. B. *(Fabian, OP-05)*. Was nicht mehr gilt, streichst du dort. Wird eine Idee aus `ideen.md` entschieden, überträgst du sie und streichst sie dort. Abgelehnte Ideen streichst du ebenfalls und vermerkst das im Protokoll.
3. **Glossar pflegen:** Kommt ein neuer Begriff in den Kanon oder ändert sich eine Bedeutung, trag ihn in `meta/glossar.md` ein, in einem Satz. Nicht Entschiedenes kennzeichnest du als Vorschlag oder mit der offenen ID. Gestrichene Begriffe bleiben mit *Gestrichen* (Datum) stehen. Begriffe, die nur in `ideen.md` vorkommen, kommen nicht ins Glossar.
4. **Offenen Punkt schließen:** Den Abschnitt in `meta/offene-punkte.md` entfernen und in der Liste „Die wichtigsten fünf“ nachrücken lassen. Teilantworten: Punkt behalten, Stand eintragen.
5. **Folgen prüfen:** Welche anderen Punkte sind dadurch beantwortet, hinfällig oder neu? Welche Vorschläge in anderen Dateien passen nicht mehr? Passe sie an. Neue Punkte bekommen die nächste freie `OP-`Nummer. IDs werden nie neu vergeben oder umnummeriert.
6. **Widersprüche** zwischen Entscheidungen nicht selbst auflösen. Als offenen Punkt eintragen und in `fragen.md` stellen.
7. **Änderung an fremder Entscheidung:** Ändert jemand, was eine andere Person entschieden hat, markiere es mit „<Name> mitsehen“ (siehe `meta/arbeitsweise.md`). Du setzt die Markierung nur. Abgearbeitet und entfernt wird sie ausschließlich mit dem Skill `mitsehen`.
8. **Projektgrenzen prüfen** (README, Abschnitt „Leitplanken“): kurzes Spiel, Scherenschnitt, Inhalte nur als SVG/JSON. Betrifft eine Entscheidung Rätsel oder Gegenstände, prüfst du Fairness und Sackgassen nicht selbst, sondern nennst es im Bericht als Aufgabe für den Skill `raetsel`. Braucht eine Entscheidung eine Engine-Funktion, die es nicht gibt, trag sie in `meta/engine-bedarf.md` ein. Laut AGENTS.md wird daraus ein Story-Vorschlag. Du legst ihn nicht selbst als Issue an, ohne den Nutzer zu fragen.

### 4. `meta/protokoll.md` aktualisieren

- Entscheidungen: eine Zeile pro Entscheidung, oben einfügen
- Sitzungen: Datum, verarbeiteter Input, geänderte Dateien, HEAD-Commit zum Zeitpunkt der Sitzung
- Beobachtungen über die Arbeitsweise der Menschen (z. B. „mag knappe Optionen“) unter „Hinweise zur Zusammenarbeit“

Wird `protokoll.md` länger als 150 Zeilen, verschiebe die ältesten Einträge nach `meta/protokoll-archiv-<jahr>.md`. Keine Markdown-Datei im Repo darf über 200 Zeilen haben (EP-22).

### 5. `meta/fragen.md` neu schreiben

Nur dieser Skill schreibt `fragen.md`. Andere Creative-Skills legen ihre Fragen als `OP-` in `offene-punkte.md` an. Du ordnest sie in „Die wichtigsten fünf“ ein und stellst sie wie jeden anderen Punkt.

Wähle die nächsten **3 bis 5** Fragen nach diesen Regeln:

1. Nachfragen zu unklaren Antworten und Widersprüche zuerst.
2. Dann die Punkte aus „Die wichtigsten fünf“ in `offene-punkte.md`.
3. Mehrere eng verwandte IDs dürfen zu einer menschlichen Frage zusammengefasst werden.
4. Lieber eine richtungsweisende Frage als drei Details.

Format jeder Frage (strikt einhalten, kurz halten):

```markdown
## 1. <Frage in Alltagssprache>

<Ein bis zwei Sätze, warum das jetzt wichtig ist.>

- **A** <Option in einer Zeile>
- **B** <Option in einer Zeile>
- **C** <Option in einer Zeile>

Mein Vorschlag: <Buchstabe, ein Halbsatz Begründung>

**Deine Antwort:**

<sub>Details: [<ID>](offene-punkte.md#<anker>)</sub>
```

Regeln für `fragen.md`:

- Höchstens 5 Fragen, höchstens 3 bis 4 Optionen je Frage. Keine Unterfragen, keine Tabellen, keine Fachbegriffe ohne Erklärung.
- Oben ein Satz zum Stand. Unten „Zuletzt entschieden“ mit höchstens 5 Einzeilern und der Abschnitt „Sonstiger Input“ (leer, für freie Gedanken).
- Beantwortete Fragen fliegen raus. Ihre Antwort steht im Kanon und im Protokoll.
- Die Datei wird jedes Mal komplett neu geschrieben. Vorher sicherstellen, dass alle Antworten darin verarbeitet sind (Schritt 3).
- Links nur auf Dateien und Überschriften, die es gibt. Die CI prüft Links und Anker (EP-17).

### 6. Nicht committen

Du committest und pushst nicht selbst. Die Menschen prüfen deine Änderungen und committen sie. Nur wenn der Nutzer im Chat ausdrücklich darum bittet:

1. **Branch prüfen:** `git branch --show-current`. Auf `main` committest du nie (EP-02). Wechsle dann nicht selbst, sondern frag den Nutzer, auf welchem Branch die Story liegen soll.
2. **Nur Kanon-Dateien:** `git add docs/creative`. Andere geänderte Dateien bleiben liegen. Erwähne sie im Bericht.
3. **Commit:** Conventional Commits auf Deutsch, z. B. `docs(story): Lebensdauer der Homunkuli entschieden`. Im Betreff die wichtigste Entscheidung, im Text eine Zeile pro Entscheidung mit ID. Fehlt eine Git-Identität, committe nicht unter einem geratenen Namen, sondern melde es dem Nutzer.
4. **Push** nur, wenn der Nutzer auch darum bittet. Nie `--force` (EP-04), nie `--no-verify` (EP-12).

### 7. Im Chat berichten

Kurz, auf Deutsch:

- was verarbeitet wurde (ein Satz pro Entscheidung)
- welche Ideen neu in `ideen.md` stehen oder von dort in den Kanon gewandert sind
- was du im Hintergrund geändert oder neu angelegt hast (Dateien als Links), damit die Menschen es prüfen und committen können
- Aufgaben für andere Skills (`figur`, `raetsel`, `mitsehen`), falls vorhanden
- Widersprüche oder Punkte für die Architektur, falls vorhanden
- Hinweis auf [fragen.md](../../../docs/creative/meta/fragen.md) mit den neuen Fragen. Die Fragen auch im Chat kurz nennen (nur die Überschriften).

Wenn der Nutzer im Chat direkt diskutieren will, statt die Datei auszufüllen, geht das auch: Stell die Fragen aus `fragen.md` im Chat, verarbeite die Antworten und mach dann mit Schritt 3 weiter.

## Grundsätze

- **Herkunft mit Namen.** Schreib bei Antworten, Ideen und festgelegten Punkten immer, von wem sie kommen: mit Vornamen (z. B. *Benedict*, *Fabian*, *Mahmud*), bei gemeinsamen Ergebnissen *Treffen* oder beide Namen. Nie nur „Creative“, denn das sind mehrere Personen. Frag nach, wenn du nicht weißt, wer spricht.
- **Du schlägst vor, Menschen entscheiden.** Nie etwas als entschieden eintragen, das kein Mensch gesagt hat. Vorschläge sind als **Vorschlag (KI)** gekennzeichnet.
- **Menschliche Änderungen gewinnen.** Hat jemand eine Datei geändert, übernimm das und baue darauf auf. Nicht zurücksetzen. Einzige Ausnahme: Ideen verschiebst du nach `ideen.md` (Schritt 3.1).
- **Eigene Ideen** kommen als „Ideen (KI)“ in die passende Figuren- oder Themendatei, nie als Entscheidung und nicht nach `ideen.md`.
- **Ein Stand, keine Kopien.** Der Kanon enthält nur das Ergebnis. Begründungen stehen im Protokoll, alte Quellen im Archiv-Tag `archiv/creative-temp`. Lege keine Fragedokumente mit Optionslisten neben den Kanon.
- **Sprache und Stil:** Deutsch, kurze Sätze, keine Füllwörter, wie die übrigen Dokumente im Repo. Höchstens 200 Zeilen pro Datei, sonst aufteilen.
- **Keine Code-Änderungen.** Dieser Skill ändert nur Dateien in `docs/creative/`. Neue Themendateien sind erlaubt (im passenden Ordner unter `story/`, im README des Ordners eintragen). Neue Figurendateien legt der Skill `figur` an.
- **Kein automatischer Commit oder Push** (Schritt 6).
- **Keine Nachbauten** bekannter Spiele, Figuren oder Welten. Elemente als Inspiration ja, Kopien nein ([abgrenzung.md](../../../docs/creative/meta/abgrenzung.md)).
