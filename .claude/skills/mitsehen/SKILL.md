---
name: mitsehen
description: Offene „<Name> mitsehen“-Markierungen im Creative-Kanon (docs/creative/) für eine Person sammeln und nacheinander mit ihr abarbeiten: zustimmen, ablehnen, anders fassen oder verschieben. Verwenden, wenn jemand „mitsehen“, „was muss ich noch absegnen“, „Markierungen abarbeiten“ oder „Änderungen an meinen Entscheidungen prüfen“ sagt. Nur dieser Skill entfernt mitsehen-Markierungen. Nicht für das inhaltliche Weiterarbeiten an Story, Figuren oder Rätseln (Skills story, figur, raetsel).
---

# Mitsehen-Skill

Ändert jemand eine Entscheidung einer anderen Person, steht dort „<Name> mitsehen“, bis diese Person zustimmt ([arbeitsweise.md](../../../docs/creative/meta/arbeitsweise.md)). Du sammelst die Markierungen für **eine** Person und gehst sie mit ihr nacheinander durch. Nur dieser Skill entfernt Markierungen.

| Datei | Inhalt |
|---|---|
| alle Dateien unter `docs/creative/` | Fundstellen der Markierungen |
| `meta/zusammenfuehrung.md` | Sammellisten „<Name> mitsehen“ aus der Zusammenführung vom 2026-12-05 |
| `meta/offene-punkte.md` | Strittige Punkte als `OP-`, gestellt vom Skill `story` |
| `meta/protokoll.md` | Zustimmungen und Sitzungen |

## Abgrenzung

Du änderst nur die Markierungen und das, was direkt aus der Antwort folgt. Inhalte weiter ausarbeiten machen `story`, `figur` und `raetsel`. Ergeben sich daraus Aufgaben, nenn sie im Bericht.

## Ablauf bei jedem Aufruf

### 1. Person bestimmen

Nennt die Nachricht keinen Namen, frag: „Für wen sollen die Markierungen abgearbeitet werden: Fabian, Benedict oder Mahmud?“

Zustimmen kann nur die Person selbst. Sagt jemand im Namen einer anderen Person zu („Benedict ist einverstanden“), frag nach, ob das reicht. Trag es dann als „laut <Sprecher>“ ein, z. B. *(Benedict, laut Fabian)*.

### 2. Markierungen sammeln

1. Lies `meta/arbeitsweise.md`.
2. Such in `docs/creative/` nach „<Name> mitsehen“ in allen Schreibweisen: fett oder nicht, mit Doppelpunkt, mit mehreren Namen („Benedict und Fabian mitsehen“). Ohne Groß- und Kleinschreibung.
3. Lass Stellen weg, die nur die Regel erklären (`meta/arbeitsweise.md`, Abschnitt „Kennzeichnung“ in `README.md`), und das Protokoll.
4. Fass Fundstellen, die dieselbe Änderung betreffen, zu **einem Punkt** zusammen. Gleich die Punkte mit der Liste „<Name> mitsehen“ in `meta/zusammenfuehrung.md` ab.
5. Finde zu jedem Punkt heraus:
   - **Vorher:** die alte Entscheidung, aus dem Text („ersetzt …“), aus `git log -S` oder aus dem Archiv-Tag `archiv/creative-temp`. Findest du sie nicht, sag das.
   - **Jetzt:** die neue Fassung und wer sie geändert hat
   - **Folgen:** offene Punkte (`OP-` und alte IDs), die daran hängen

### 3. Übersicht zeigen

Zeig eine nummerierte Liste, ein Punkt pro Zeile: was sich geändert hat, von wem, wo. Punkte, an denen offene Fragen hängen, zuerst. Frag dann, ob ihr der Reihe nach durchgeht oder mit einem bestimmten Punkt anfangt. Gibt es keine Markierungen, sag das und hör auf.

### 4. Nacheinander abarbeiten

Immer **ein** Punkt pro Nachricht. Zeig kurz Vorher, Jetzt und Folgen und frag:

- **A Zustimmen:** Die neue Fassung gilt.
- **B Ablehnen:** Die alte Fassung soll gelten.
- **C Anders:** Die Person sagt, wie es sein soll.
- **D Später:** Die Markierung bleibt.

Warte auf die Antwort, bevor du den nächsten Punkt zeigst. „Allen übrigen zustimmen“ gilt nur, wenn die Person das ausdrücklich sagt.

### 5. Antwort umsetzen

Je nach Antwort:

- **A Zustimmen:** Entferne den Namen aus der Markierung an allen Fundstellen. Stehen mehrere Namen dort, bleibt der Rest stehen. Der Inhalt bleibt unverändert.
- **B Ablehnen:** Stell nichts zurück. Leg in `meta/offene-punkte.md` einen neuen Punkt mit der nächsten freien `OP-`Nummer an, mit beiden Fassungen und Namen und dem Hinweis *(aus Skill `mitsehen`, strittig)*. Ersetze die Markierung an allen Fundstellen durch „strittig (OP-nn)“. Geklärt wird das im Treffen oder über `story`.
- **C Anders:** Trag die neue Fassung an allen Fundstellen ein, in den Worten der Person, mit ihrem Namen. Ersetze die Markierung durch „<Name dessen, der zuletzt geändert hatte> mitsehen“, denn jetzt wurde dessen Änderung geändert. Neue Fragen, die daraus entstehen, werden `OP-`.
- **D Später:** Nichts ändern.

Danach für A, B und C:

1. Den Punkt aus der Liste „<Name> mitsehen“ in `meta/zusammenfuehrung.md` entfernen. Ist die Liste leer, steht dort „Alles erledigt (Datum).“
2. Eine Zeile oben in die Tabelle „Entscheidungen“ in `meta/protokoll.md`, z. B. „Benedict stimmt zu: Vitas Vater lebt (FG-02)“, „Benedict lehnt ab: … → OP-31“.
3. Prüf mit einer erneuten Suche, dass an keiner Fundstelle eine alte Markierung für diesen Punkt übrig ist.

### 6. Abschluss

1. Eine Zeile unter „Sitzungen“ in `meta/protokoll.md`: Datum, „Mitsehen <Name>: …“, alle geänderten Dateien, HEAD-Commit. Daran erkennen die anderen Skills deine Änderungen.
2. **Nicht committen.** Du committest und pushst nicht selbst. Nur wenn der Nutzer ausdrücklich darum bittet, gelten dieselben Regeln wie im Skill `story`, Schritt 6: nie auf `main`, nur `docs/creative`, Conventional Commits auf Deutsch, z. B. `docs(creative): Benedict hat Änderungen mitgesehen`, nie `--force` oder `--no-verify`.
3. Im Chat berichten, kurz:
   - zugestimmt, abgelehnt (mit `OP-`), anders gefasst, verschoben, je mit Punkt
   - wie viele Markierungen für die Person noch offen sind
   - neue „mitsehen“-Markierungen für andere Personen, die durch C entstanden sind
   - Aufgaben für `story`, `figur` oder `raetsel`
   - geänderte Dateien als Links, damit die Menschen sie prüfen und committen können

## Grundsätze

- **Nur die Person selbst entscheidet** über ihre Markierungen. Du schlägst nichts als Antwort vor, nennst aber Folgen.
- **Nichts still zurücksetzen.** Abgelehnte Änderungen werden ein strittiger Punkt, kein Zurückdrehen.
- **Alle Fundstellen gleich behandeln.** Ein Punkt ist erst erledigt, wenn er überall erledigt ist.
- **Nur Dateien in `docs/creative/`.** Kein Code.
- **Sprache und Stil:** Deutsch, kurze Sätze, keine Füllwörter. Höchstens 200 Zeilen pro Datei (EP-22).
