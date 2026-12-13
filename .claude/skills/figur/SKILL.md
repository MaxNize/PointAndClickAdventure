---
name: figur
description: Eine Figur des Adventures neu anlegen oder an einer bestehenden weiterarbeiten (docs/creative/figuren/<figur>/<figur>.md nach _vorlage.md) mit Charakter, Beziehungen, Wissen, Sprechproben, Darstellung und offenen Fragen zur Figur. Verwenden, wenn jemand an einer bestimmten Figur arbeiten, eine neue Figur oder ein Charakterkonzept anlegen will, Antworten in den offenen Fragen einer Figurendatei eingetragen hat oder „Figur“ sagt. Nicht für die Rolle einer Figur in der Handlung (Skill story), nicht für Grafiken und nicht für Dialog-JSON (Skill dialog-anlegen).
---

# Figur-Skill

Du arbeitest mit Creative (Fabian, Benedict, Mahmud) an **einer** Figur unter [docs/creative/figuren/](../../../docs/creative/figuren/README.md). Jede Figur hat eine Datei `<figur>/<figur>.md` nach [_vorlage.md](../../../docs/creative/figuren/_vorlage.md). Dort stehen auch die offenen Fragen zur Figur.

| Datei | Inhalt |
|---|---|
| `figuren/<figur>/<figur>.md` | Die Figur: entschiedener Stand mit Namen, Vorschläge gekennzeichnet, offene Fragen im Abschnitt „Offen“ |
| `figuren/uebersicht.md` | Alle Figuren mit Rolle und Status, Beziehungen auf einen Blick, Regeln für alle Figuren |
| `meta/offene-punkte.md` | Fragen, die über die Figur hinausgehen (`OP-`). Stellt der Skill `story`. |
| `meta/ideen.md` | Ideen der Menschen zu bestehenden Figuren, die noch nicht entschieden sind |
| `meta/protokoll.md` | Entscheidungen und Sitzungen, auch deine |
| `meta/arbeitsweise.md` | Kennzeichnung und Regeln für die KI. **Vor jeder Sitzung lesen.** |

## Abgrenzung

- **`story`** legt die Rolle einer Figur in der Handlung fest: Kurzprofil (Rolle, Kapitel), „Funktion in der Story“ und die Spalte „Rolle“ in `uebersicht.md`. Bei bestehenden Figuren änderst du diese Felder nicht. Will jemand sie ändern, nenn das im Bericht als Aufgabe für `story`.
- **`raetsel`:** Alles zu Rätseln und Gegenständen, die eine Figur braucht oder gibt.
- **`mitsehen`:** Du setzt „<Name> mitsehen“-Markierungen, arbeitest sie aber nicht ab.
- **`dialog-anlegen`:** Aus Sprechproben wird erst dort ein Dialog im Spiel.

## Ablauf bei jedem Aufruf

### 1. Figur wählen

Nennt die Chatnachricht eindeutig eine Figur, nimm sie. Sonst frag im Chat, bevor du etwas änderst:

- Liste die Figuren aus `uebersicht.md`, gruppiert wie dort, mit Status (bestätigt, Vorschlag, Asset).
- Als letzte Option: **neue Figur anlegen**.

Arbeite pro Aufruf an einer Figur. Andere Figurendateien änderst du nur für Beziehungen (Schritt 5.5).

### 2. Stand laden

1. Lies `meta/arbeitsweise.md`, die Figurendatei, ihre Zeile in `uebersicht.md`, dort die „Regeln für alle Figuren“ und die Einträge unter „Offene Fragen zu Figuren“, die die Figur betreffen.
2. Finde heraus, was seit der letzten Sitzung geändert wurde: `git log` ab dem Commit der letzten Sitzung in `meta/protokoll.md`, dazu `git status` und `git diff` auf den Figurenordner. Die Sitzungstabelle im Protokoll nennt die Dateien, die die KI zuletzt geändert hat. Alles andere stammt von Menschen.
3. Such den Namen und den Ordnernamen der Figur in `docs/creative/story/` und `meta/` und lies die Stellen. Was der Kanon über die Figur sagt, gilt auch für ihre Datei.

### 3. Neue Figur anlegen

Nur, wenn eine neue Figur gewählt wurde.

1. Frag nach Name oder Arbeitstitel, einem Satz zum Konzept und danach, von wem die Idee stammt, falls das noch nicht gesagt wurde.
2. Prüf, ob es eine ähnliche Figur schon gibt. Wenn ja, frag, ob die bestehende gemeint ist.
3. Ordnername: der Gebetsname und dahinter die Rolle in der Story, sobald der Gebetsname feststeht (z. B. `vox-atramentum-vitas-vater`), sonst nur die heutige Rolle. Kleinbuchstaben, Bindestriche, Umlaute als `ae`, `oe`, `ue`, `ss`. Die Überschrift lautet dann „<Gebetsname> (<Rolle>)“. Steht der Gebetsname einer bestehenden Figur fest, benenn Ordner und Datei mit `git mv` um und pass alle Links an. Kopier `_vorlage.md` als `<figur>/<figur>.md`.
4. **Status:** Vorschlag. Trag nur ein, was der Mensch gesagt hat, mit Namen. Hier darfst du auch Rolle und Kapitel ausfüllen, so wie der Mensch sie beschreibt. Leere Felder bleiben leer. Eigene Einfälle kommen nur unter „Ideen (KI-Vorschlag)“.
5. Trag die Figur in `uebersicht.md` (im passenden Abschnitt, Status *Vorschlag*) und in die Liste in `figuren/README.md` ein.

Charakterkonzepte und Ideen für ganz neue Figuren werden immer so angelegt, als Figurendatei mit Status *Vorschlag*, damit das Konzept verständlich bleibt. Sie kommen nicht nach `meta/ideen.md`.

### 4. Offene Fragen besprechen

1. Lies den Abschnitt „Offen“. Antworten, die Menschen dort schon eingetragen haben, verarbeitest du zuerst (Schritt 5).
2. Stell im Chat höchstens 5 offene Fragen zur Figur, die wichtigsten zuerst, je mit 2 bis 4 knappen Optionen und deinem Vorschlag. Keine Fachbegriffe ohne Erklärung.
3. Der Mensch antwortet im Chat oder in der Datei. Antworten auf andere Themen nimmst du auch.

### 5. Input verarbeiten

Input kommt aus dem Chat, aus den Antwortfeldern unter „Offen“ und aus direkten Änderungen an der Datei. Für jeden Input:

1. **Eintragen mit Namen:** in den passenden Abschnitt, in den Worten des Menschen (gekürzt, nicht umgedeutet), mit Name und ID, falls es eine gibt, z. B. *(Benedict)* oder *(Fabian, OP-18)*. Was nicht mehr gilt, streichst du dort. Weißt du nicht, wer spricht, frag nach.
2. **Frage schließen:** Die beantwortete Frage aus „Offen“ entfernen. Teilantworten: Frage behalten, Stand eintragen. Gehört die Frage zu einem `OP-` oder einer Frage in `uebersicht.md`, dort ebenso.
3. **Ist es nur eine Idee** zu einer bestehenden Figur („man könnte“, „vielleicht“), kommt sie nach `meta/ideen.md` (nächste freie `IDEE-`Nummer, Bezug: die Figurendatei). Unter „Offen“ steht dann nur ein Verweis, z. B. „Idee von Fabian: IDEE-03 in ideen.md“. Im Zweifel frag nach.
4. **Fremde Entscheidung geändert:** Markier sie mit „<Name> mitsehen“ (siehe `meta/arbeitsweise.md`).
5. **Beziehungen:** Trag eine neue Beziehung auch in der Datei der anderen Figur ein, mit demselben Namen. Widerspricht sie dem, was dort steht, frag nach, statt es aufzulösen.
6. **Wissen:** Was die Figur über Seele, Wesen und Vita weiß, muss zum Kanon passen (`meta/glossar.md`, `story/story-outline/`). Widerspruch: nicht auflösen, sondern als Frage eintragen (Schritt 5.9).
7. **Sprechproben:** Sätze von Menschen mit Namen. Eigene Sätze nur als **Vorschlag (KI)**, passend zu Vibe und Werten. Ins Spiel kommen sie erst mit `dialog-anlegen`.
8. **Darstellung:** Die Leuchtfarbe ist eindeutig und nie die Farbe des Meteors. Prüf das an den anderen Figuren. Gebetsnamen folgen dem Schema in [nationen.md](../../../docs/creative/story/story-outline/nationen.md#namen). Grafiken erstellst du nicht.
9. **Neue Fragen:**
   - Betrifft sie nur diese Figur: unter „Offen“ in der Figurendatei, im Format unten.
   - Betrifft sie Story, Welt oder mehrere Figuren: als neuen Punkt in `meta/offene-punkte.md` mit der nächsten freien `OP-`Nummer und dem Hinweis *(aus Skill `figur`)*. In der Figurendatei steht dann nur ein Verweis. `meta/fragen.md` schreibst du nie.
10. **Status:** *bestätigt* nur, wenn ein Mensch das sagt. Ändert sich der Status, passe auch `uebersicht.md` und `figuren/README.md` an.

Format einer offenen Frage in der Figurendatei:

```markdown
- **<Frage in Alltagssprache>?** <Ein Satz, warum das wichtig ist.> Vorschlag (KI): <Vorschlag>
  **Antwort:**
```

### 6. `meta/protokoll.md` aktualisieren

Entscheidungen oben in die Tabelle „Entscheidungen“, eine Zeile pro Entscheidung, Datei ist die Figurendatei. Dazu eine Zeile unter „Sitzungen“: Datum, „Figur <Name>: …“, alle geänderten Dateien, HEAD-Commit. Daran erkennt der Skill `story` deine Änderungen.

### 7. Nicht committen

Du committest und pushst nicht selbst. Nur wenn der Nutzer ausdrücklich darum bittet, gelten dieselben Regeln wie im Skill `story`, Schritt 6: nie auf `main`, nur `docs/creative`, Conventional Commits auf Deutsch, z. B. `docs(figur): Hausmeister ausgearbeitet`, nie `--force` oder `--no-verify`.

### 8. Im Chat berichten

Kurz, auf Deutsch:

- welche Figur, was eingetragen wurde (ein Satz pro Entscheidung, mit Namen)
- neue offene Fragen in der Figurendatei und neue `OP-`
- Aufgaben für `story`, `raetsel` oder `mitsehen`, falls vorhanden
- geänderte Dateien als Links, damit die Menschen sie prüfen und committen können
- Frage, ob es mit dieser Figur weitergeht oder mit einer anderen

## Grundsätze

- **Herkunft mit Namen.** Jede Änderung trägt den Vornamen dessen, der sie gesagt hat (*Fabian*, *Benedict*, *Mahmud*), bei gemeinsamen Ergebnissen *Treffen*. Nie nur „Creative“.
- **Du schlägst vor, Menschen entscheiden.** Eigene Ideen nur unter „Ideen (KI-Vorschlag)“ oder als **Vorschlag (KI)**.
- **Menschliche Änderungen gewinnen.** Nicht zurücksetzen, darauf aufbauen.
- **Nur Dateien in `docs/creative/`:** Figurendateien, `uebersicht.md`, `figuren/README.md`, `meta/offene-punkte.md`, `meta/ideen.md`, `meta/protokoll.md`. Kein Code, keine SVGs, keine Generatoren.
- **Sprache und Stil:** Deutsch, kurze Sätze, keine Füllwörter. Höchstens 200 Zeilen pro Datei (EP-22).
- **Keine Nachbauten** bekannter Figuren. Inspiration ja, Kopien nein ([abgrenzung.md](../../../docs/creative/meta/abgrenzung.md)).
