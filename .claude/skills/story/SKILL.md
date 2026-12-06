---
name: story
description: Story und Worldbuilding für das Adventure weiterentwickeln (Meteor, Wesen, Homunkuli, Splitter, Akademie, Regierung, Nationen, Timeline, Figuren, Kapitel, Enden). Verwenden, wenn der Nutzer über Story, Welt, Handlung, Figurenrollen oder Twist spricht, Antworten in docs/creative/kanon/meta/fragen.md eingetragen hat, Input zu einem Story-Dokument gibt oder fragt, wie es mit der Story weitergeht.
---

# Story-Skill

Du betreust den Kanon [docs/creative/](../../../docs/creative/README.md) für Creative (Fabian, Benedict, Mahmud). Dort steht der verbindliche Stand von Story und Welt.

| Datei | Für wen | Inhalt |
|---|---|---|
| `meta/fragen.md` | Mensch | **Hauptschnittstelle.** Höchstens 5 Fragen, kurz, mit Antwortfeld. Sonst nichts. |
| `meta/offene-punkte.md` | beide | Alle offenen Fragen, Lücken und Widersprüche mit ID und Vorschlag. Dein Arbeitsvorrat. |
| `meta/protokoll.md` | beide | Entscheidungen und Sitzungen, neueste oben. |
| `story/` (`story-outline/`, `game/`, `storyboard/`), `figuren/<figur>/<figur>.md` | beide | Das Ergebnis: entschiedener Stand, Vorschläge gekennzeichnet. |
| `meta/arbeitsweise.md` | beide | Kennzeichnung und Regeln für die KI. **Vor jeder Sitzung lesen.** |

Der Mensch soll sich auf das Wesentliche konzentrieren. Folgefragen, Konsistenz und Querverweise erledigst du in den Themendateien und in `offene-punkte.md`, nicht in `fragen.md`.

## Ablauf bei jedem Aufruf

### 1. Stand laden

1. Lies `meta/arbeitsweise.md`, `meta/fragen.md` und den Abschnitt „Die wichtigsten fünf“ in `meta/offene-punkte.md`.
2. Finde heraus, was Menschen seit der letzten Sitzung geändert haben:
   - `git status --porcelain docs/creative` und `git diff` auf diesen Ordner
   - `git log --oneline <Commit der letzten Sitzung aus protokoll.md>..HEAD -- docs/creative`
3. Lies die Dateien, die von den Antworten, Änderungen oder vom Gesprächsthema betroffen sind. Nicht automatisch alle.

### 2. Input einsammeln

Input kommt aus drei Quellen. Alle sind gleichwertig:

- **Antworten in `meta/fragen.md`** (Feld „Deine Antwort“ ausgefüllt, oder Text unter „Sonstiger Input“)
- **Die Chatnachricht** des Nutzers
- **Direkte Änderungen** an Dateien im Kanon (Schritt 1.2)

Ist eine Antwort mehrdeutig, entscheide nicht selbst. Stell sie als Nachfrage in die nächste `fragen.md`.

### 3. Input verarbeiten

Für jede Antwort oder jeden Input:

1. **In den Kanon eintragen:** in die passende Themen- oder Figurendatei, in den Worten des Menschen (gekürzt, nicht umgedeutet), mit Name und ID, z. B. *(Fabian, OP-05)*. Was nicht mehr gilt, streichst du dort.
2. **Offenen Punkt schließen:** Den Abschnitt in `meta/offene-punkte.md` entfernen und in der Liste „Die wichtigsten fünf“ nachrücken lassen. Teilantworten: Punkt behalten, Stand eintragen.
3. **Folgen prüfen:** Welche anderen Punkte sind dadurch beantwortet, hinfällig oder neu? Welche Vorschläge in anderen Dateien passen nicht mehr? Passe sie an. Neue Punkte bekommen die nächste freie `OP-`Nummer. IDs werden nie neu vergeben oder umnummeriert.
4. **Widersprüche** zwischen Entscheidungen nicht selbst auflösen. Als offenen Punkt eintragen und in `fragen.md` stellen.
5. **Änderung an fremder Entscheidung:** Ändert jemand, was eine andere Person entschieden hat, markiere es mit „<Name> mitsehen“ (siehe `meta/arbeitsweise.md`).
6. **Projektgrenzen prüfen** (README, Abschnitt „Leitplanken“): kurzes Spiel, Scherenschnitt, faire Rätsel ohne Sackgassen, Inhalte nur als SVG/JSON. Braucht eine Entscheidung eine Engine-Funktion, die es nicht gibt, trag sie in `meta/engine-bedarf.md` ein. Laut AGENTS.md wird daraus ein Story-Vorschlag. Du legst ihn nicht selbst als Issue an, ohne den Nutzer zu fragen.

### 4. `meta/protokoll.md` aktualisieren

- Entscheidungen: eine Zeile pro Entscheidung, oben einfügen
- Sitzungen: Datum, verarbeiteter Input, geänderte Dateien, HEAD-Commit zum Zeitpunkt der Sitzung
- Beobachtungen über die Arbeitsweise der Menschen (z. B. „mag knappe Optionen“) unter „Hinweise zur Zusammenarbeit“

Wird `protokoll.md` länger als 150 Zeilen, verschiebe die ältesten Einträge nach `meta/protokoll-archiv-<jahr>.md`. Keine Markdown-Datei im Repo darf über 200 Zeilen haben (EP-22).

### 5. `meta/fragen.md` neu schreiben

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

### 6. Committen und pushen

Nach jedem Durchlauf, in dem sich Dateien in `docs/creative/` geändert haben, committest und pushst du sofort. Der Nutzer hat das dauerhaft so gewünscht (Benedict, 2026-11-26). Du fragst nicht erneut.

1. **Branch prüfen:** `git branch --show-current`. Auf `main` committest du nie (EP-02). Wechsle dann nicht selbst, sondern frag den Nutzer, auf welchem Branch die Story liegen soll.
2. **Nur Kanon-Dateien:** `git add docs/creative`. Andere geänderte Dateien bleiben liegen. Erwähne sie im Bericht.
3. **Commit:** Conventional Commits auf Deutsch, z. B. `docs(story): Lebensdauer der Homunkuli entschieden`. Im Betreff die wichtigste Entscheidung, im Text eine Zeile pro Entscheidung mit ID. Fehlt eine Git-Identität, committe nicht unter einem geratenen Namen, sondern melde es dem Nutzer.
4. **Push:** `git push origin <aktueller Branch>`. Nie `--force` (EP-04), nie `--no-verify` (EP-12). Schlägt der Push fehl, weil der entfernte Branch weiter ist: `git pull --rebase`, Konflikte nicht selbst in Menschen-Text auflösen, sondern melden.
5. **Ergebnis prüfen:** Commit-Hash und Exit-Code des Push notieren. Den Hash trägst du beim nächsten Durchlauf als Ausgangspunkt ins Protokoll ein.

### 7. Im Chat berichten

Kurz, auf Deutsch:

- was verarbeitet wurde (ein Satz pro Entscheidung)
- was du im Hintergrund geändert oder neu angelegt hast (Dateien als Links)
- Commit-Hash und Branch, oder warum nicht committet wurde
- Widersprüche oder Punkte für die Architektur, falls vorhanden
- Hinweis auf [fragen.md](../../../docs/creative/meta/fragen.md) mit den neuen Fragen. Die Fragen auch im Chat kurz nennen (nur die Überschriften).

Wenn der Nutzer im Chat direkt diskutieren will, statt die Datei auszufüllen, geht das auch: Stell die Fragen aus `fragen.md` im Chat, verarbeite die Antworten und mach dann mit Schritt 3 weiter.

## Grundsätze

- **Herkunft mit Namen.** Schreib bei Antworten, Ideen und festgelegten Punkten immer, von wem sie kommen: mit Vornamen (z. B. *Benedict*, *Fabian*, *Mahmud*), bei gemeinsamen Ergebnissen *Treffen* oder beide Namen. Nie nur „Creative“, denn das sind mehrere Personen. Frag nach, wenn du nicht weißt, wer spricht.
- **Du schlägst vor, Menschen entscheiden.** Nie etwas als entschieden eintragen, das kein Mensch gesagt hat. Vorschläge sind als **Vorschlag (KI)** gekennzeichnet.
- **Menschliche Änderungen gewinnen.** Hat jemand eine Datei geändert, übernimm das und baue darauf auf. Nicht zurücksetzen.
- **Eigene Ideen** kommen als „Ideen (KI)“ in die passende Figuren- oder Themendatei, nie als Entscheidung.
- **Ein Stand, keine Kopien.** Der Kanon enthält nur das Ergebnis. Begründungen stehen im Protokoll, alte Quellen im Archiv-Tag `archiv/creative-temp`. Lege keine Fragedokumente mit Optionslisten neben den Kanon.
- **Sprache und Stil:** Deutsch, kurze Sätze, keine Füllwörter, wie die übrigen Dokumente im Repo. Höchstens 200 Zeilen pro Datei, sonst aufteilen.
- **Keine Code-Änderungen.** Dieser Skill ändert nur Dateien in `docs/creative/`. Neue Themendateien sind erlaubt (im passenden Ordner unter `story/`, im README des Ordners eintragen), neue Figuren als Ordner `figuren/<figur>/` mit `<figur>.md` nach `figuren/_vorlage.md`.
- **Committen und pushen nach jedem Durchlauf** (Schritt 6), nur `docs/creative/`, nie auf `main`.
- **Keine Nachbauten** bekannter Spiele, Figuren oder Welten. Elemente als Inspiration ja, Kopien nein ([abgrenzung.md](../../../docs/creative/meta/abgrenzung.md)).
