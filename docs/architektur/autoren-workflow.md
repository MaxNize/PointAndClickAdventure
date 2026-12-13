# Autoren-Workflow

Wie Creative aus Assets ein spielbares Spiel baut. Entschieden am 2026-11-19 ([Entscheidungen](../entscheidungen.md)). Die Werkzeuge stehen als FA-DEV-07 bis FA-DEV-15 im [Katalog](../voranalyse/03-anforderungen.md).

## Grundsatz

Die Engine stellt **schlanke Werkzeuge** bereit. Sie schreiben oder zeigen nur die JSON-Dateien unter `content/`. Diese Dateien bleiben die einzige Wahrheit: Der Validator prüft sie, Git zeigt jede Änderung als Diff, Agenten können sie lesen und schreiben.

| Weg | Bewertung |
|---|---|
| Spiellogik komplett von Hand in den Assets | verworfen. Räumliche Daten (Polygone, Laufpunkte, Drehpunkte) lassen sich ohne Blick aufs Bild nicht verlässlich setzen. Fehler fallen erst spät auf. |
| Eigenes Adventure-Studio mit Timeline- und Knoten-Editor | verworfen. Übersteigt die Kapazität des Teams im Semester und konkurriert mit der Engine. |
| **Schlanke Werkzeuge über dem JSON-Vertrag** | gewählt. Räumliches setzt Creative im Spiel, Erzählerisches schreibt ein Agent aus einer Prosa-Beschreibung. |

## Wer schreibt was

| Daten | Autor | Werkzeug |
|---|---|---|
| Grafik (SVG) | Creative mit Claude Design | [Briefing](claude-design-briefing.md) |
| Räumliches: begehbare Fläche, `walkTo`, Spawns, Tiefe, Basislinien, Platzierungen | Creative | Raum-Overlay (FA-DEV-10) |
| Drehpunkte | Creative | in der Figuren-Vorschau setzen, Schreibweg FA-DEV-10 |
| Animations-Keyframes | Agent aus Beschreibung, Creative prüft | Figuren-Vorschau (FA-DEV-15) |
| Erzählerisches: Hotspot-Aktionen, Bedingungen, Dialoge, Zwischensequenzen | **Agent aus Prosa-Beschreibung**, Creative prüft im Spiel | Agenten-Skills, Dialog direkt starten (FA-DEV-13), Sequenz ab Schritt (FA-DEV-14), Inhaltsgraph (FA-DEV-12) |
| Gegenstände und Rezepte: Typ, Höchstmenge, Zutaten, Meilenstein | Agent aus der Gegenstands- und Rezeptliste von Creative (Issue #76) | Gerüst (FA-DEV-09), Inhaltsgraph (FA-DEV-12) |
| Lösungsweg mit Checkpoints | Creative | Lösungsweg-Rekorder (FA-DEV-11) |

## Ablauf für einen neuen Raum

1. **Gerüst anlegen:** `make new-room ID=<raum-id>` erzeugt Ordner, `room.json` und einen leeren SVG-Rahmen (FA-DEV-09).
2. **Grafik erzeugen:** Raum-SVG mit Claude Design nach [Briefing](claude-design-briefing.md), ablegen als `room.svg`.
3. **Validator grün:** Der Validator im Watch-Modus zeigt Fehlercodes direkt im Spiel (FA-DEV-07).
4. **Räumliches setzen:** Im Entwicklungsmodus das Raum-Overlay öffnen. Begehbare Fläche, Spawns, `walkTo`-Punkte, Tiefe und Basislinien per Klick setzen, Figur zur Probe durch den Raum ziehen. Speichern schreibt `room.json` (FA-DEV-10). Stand: Das Overlay verschiebt bisher nur die Punkte der begehbaren Fläche, der Rest steht noch im JSON.
5. **Interaktionen beschreiben:** In Prosa nach der Vorlage unten. Ein Agent schreibt daraus Hotspot-Aktionen, Dialoge und Zwischensequenzen und führt den Validator aus.
6. **Im Spiel prüfen:** Hot Reload zeigt jede gespeicherte Änderung unter `content/` ohne Neuladen der Seite. Raum, Position, Blickrichtung, Flags und Inventar bleiben (FA-DEV-08). Dialoge und Sequenzen lassen sich direkt starten (FA-DEV-13, FA-DEV-14). Der Inhaltsgraph zeigt, wo Flags und Gegenstände gesetzt und gelesen werden (FA-DEV-12).
7. **Lösungsweg ergänzen:** Im Entwicklungsmodus durchspielen, der Rekorder schreibt die Schritte in `walkthrough.json`, Checkpoints per Knopf (FA-DEV-11). Stand: Die Aufnahme beginnt beim Spielstart und ersetzt die Datei, Weiterspielen ab einem Checkpoint geht noch nicht. Regeln im [Asset-Vertrag](asset-vertrag/ablauf.md#lösungsweg).
8. **PR:** Validator und Lösungsweg-Test laufen im Gate (NF-V-01, NF-V-02). Review freiwillig ([Entwicklungsprozess](../prozess/entwicklungsprozess.md#review-freiwillig), EP-03).

## Vorlage Prosa-Beschreibung

Creative beschreibt einen Raum so, ein Agent übersetzt ihn in JSON nach dem [Asset-Vertrag](asset-vertrag/README.md). Unklare Stellen fragt der Agent nach, statt sie zu erfinden.

```
Raum: <raum-id>
Kurzbeschreibung: <1–2 Sätze>

Hotspots (je einer):
- hotspot-<name> „<Anzeigename>“
  Ansehen: <Text>
  Weitere Verben: <Nehmen/Benutzen/Öffnen/Reden: was passiert>
  Gegenstand anwenden: <Gegenstand> → <was passiert>
  Bedingungen: <z. B. nur wenn X schon passiert ist>
  Ausgang: <Zielraum, Eintrittspunkt, ggf. Bedingung>

Gegenstände im Raum: <Gegenstand, ungefähre Lage, Alchemie oder Quest>
Figuren im Raum: <Figur, ungefähre Lage, worüber man reden kann>
Dialoge: <Skizze: Begrüßung, Optionen, was eine Option auslöst>
Zwischensequenzen: <wann, was passiert>
Beim Betreten: <einmalige oder wiederkehrende Ereignisse>
```

Positionen beschreibt Creative nur grob. Die genauen Koordinaten setzt Creative danach im Raum-Overlay.

## Werkzeuge

| ID | Werkzeug | Art | Ergebnis |
|---|---|---|---|
| FA-DEV-07 | Validator im Watch-Modus | Overlay im Spiel | Fehlercode und Datei sichtbar |
| FA-DEV-08 | Hot Reload von `content/` | Entwicklungs-Build | Änderung sichtbar, Spielzustand bleibt |
| FA-DEV-09 | Gerüst-Generator | `make new-room`, `make new-character`, `make new-item`, `make new-recipe` | vertragskonforme Startdateien |
| FA-DEV-10 | Raum-Overlay, Drehpunkte in der Figuren-Vorschau | Overlay im Spiel und in `/?dev=figuren`, schreibend | Koordinaten in `room.json`, Drehpunkte in `character.json` |
| FA-DEV-11 | Lösungsweg-Rekorder | Entwicklungsmodus, Knopf „Rekorder“ unten rechts | `walkthrough.json` mit Checkpoints |
| FA-DEV-12 | Inhaltsgraph | Skript, nur lesend: `npm run graph` | Graph als JSON: wo jedes Flag und jeder Gegenstand gesetzt und gelesen wird, Dialogverläufe, nie gesetzte Flags. Mit `--mermaid` zusätzlich als Diagramm (siehe unten) |
| FA-DEV-13 | Dialog direkt starten | URL-Parameter `?dialog=<id>&node=<knoten>` | Dialog am gewählten Knoten |
| FA-DEV-14 | Zwischensequenz ab Schritt | URL-Parameter `?cutscene=<id>&step=<n>`, Schritte davor vorgespult | Sequenz ab Schritt n |
| FA-DEV-15 | Figuren-Vorschau | Seite im Entwicklungsmodus, `/?dev=figuren` | alle Animationen je Ansicht abspielbar |
| FA-DEV-17 bis FA-DEV-25 | Testraum | Seite im Entwicklungsmodus, `/?dev=testraum`, Einstellungen in der URL ([Testraum](testraum.md)). Schreibend nur „Werte abstimmen“ über den Schreibweg | Figuren und Gegenstände auf einer Bühne oder in einem Raum: laufen lassen, Animationen einzeln oder in Schleife, Pause und Zeitlupe, Hilfslinien, `height`, `speed` und `duration` abstimmen und speichern, Galerie aller Assets samt Props |

**Agenten-Skills** (Projektdateien, keine FA): „Raum aus Prosa-Beschreibung anlegen“, „Dialog anlegen“, „Zwischensequenz anlegen“, „Animation anlegen“. Jeder Skill liest den Asset-Vertrag, schreibt nur unter `content/` und endet mit dem Validator-Lauf (`npm run validate`). Die ersten drei liegen unter [`.claude/skills/`](../../.claude/skills/), „Animation anlegen“ folgt mit der Figuren-Vorschau (FA-DEV-15). Einstieg für Creative: [Mit der Engine arbeiten](../creative/guides/mit-der-engine-arbeiten.md).

**Schreibweg:** Werkzeuge im Browser schreiben über einen Endpunkt des Vite-Dev-Servers (`/__dev/content`). Er nimmt nur JSON-Dateien unter `content/` an und existiert nur im Entwicklungs-Build (FA-DEV-06). Neu anlegen darf er nur `content/walkthrough.json` (FA-DEV-11). SVG-Dateien schreibt kein Werkzeug.

Umgesetzt mit FA-DEV-10: Plugin in `tools/dev/devContent.mjs`, registriert in `vite.config.ts` nur für den Dev-Server (`apply: "serve"`), Browser-Seite in `src/engine/dev/schreibweg/devContent.ts`.

| Anfrage | Antwort |
|---|---|
| `GET /__dev/content?path=content/<…>.json` | 200, Dateitext unverändert |
| `PUT /__dev/content?path=content/<…>.json`, Body JSON, `Content-Type: application/json` | 200, `{ "path": "<pfad>" }`. Body ist das ganze Dokument. Eine vorhandene Datei behält ihr Format (FA-DEV-26, siehe unten), eine neue bekommt 2 Leerzeichen Einrückung und Zeilenumbruch am Ende. Schlüssel in der Reihenfolge des Bodys |
| Fehler | 4xx/5xx, `{ "code": "dev.<grund>", "message": "…" }`, Codes in den [Fehlercodes](asset-vertrag/fehlercodes.md) |

`path` ist der logische Pfad wie in den Fehlermeldungen. Er zeigt auf eine vorhandene Datei im Inhaltsordner (`CONTENT_DIR`, im E2E-Lauf `e2e/fixtures/content`). Werkzeuge lesen die Datei frisch, ändern nur ihre Felder und schreiben die ganze Datei zurück, so bleiben Schlüsselreihenfolge und Änderungen von außen erhalten.

**Format erhalten (FA-DEV-26):** Der Endpunkt vergleicht das Dokument aus dem Body mit dem Dateitext und ersetzt nur die Textstellen geänderter Werte (`tools/dev/jsonPreserve.mjs`). Jede Zeile ohne geänderten Wert bleibt, ebenso Zeilenende (`\n` oder `\r\n`), Zeilenumbruch am Dateiende und Schreibweisen wie `1.0`. Kompakte Zeilen wie `"outer": [[100, 700], …]` bleiben einzeilig. Ein neuer Schlüssel am Ende eines Objekts, etwa ein neues Teil in `pivots.<ansicht>`, steht im Stil seiner Geschwister. In einer mehrzeiligen Datei bekommt dabei die Zeile davor ein Komma. Ändert sich die Länge eines Arrays, fehlt ein Schlüssel oder stimmt die Reihenfolge nicht mehr, wird der kleinste umschließende Wert neu geschrieben, im Stil des alten Werts und mit dem Originaltext unveränderter Teile. Lässt sich das Format so nicht erhalten, etwa bei doppelten Schlüsseln oder ungültigem JSON in der Datei, schreibt der Endpunkt die Datei ganz neu mit 2 Leerzeichen, Zeilenende und Dateiende bleiben. Das gilt für jedes Werkzeug, auch für den Rekorder, wenn `walkthrough.json` schon existiert.

**Inhaltsgraph (FA-DEV-12):** `npm run graph` liest `content/` (`npm run graph -- demo` einen anderen Ordner) mit demselben Kern wie der Validator (`src/engine/core/content/graph.ts`, Befehl in `tools/content/graph.mjs`) und gibt den Graphen als JSON auf stdout aus, `--out <datei>` schreibt ihn in eine Datei. Je Flag stehen die Stellen mit `setFlag` (`set`), `clearFlag` (`cleared`) und Bedingungen (`read`), je Gegenstand die setzenden (`addItem`, `pickUp`, Platzierung `placed`) und lesenden Stellen (`hasItem`, `removeItem`, `useItem`, `give`, `combine`), je Dialog Knoten, Übergänge und die Stellen mit `startDialog`. Eine Stelle ist Datei plus Ort wie in den Fehlermeldungen. `--mermaid [<datei>.md]` schreibt zusätzlich Markdown mit Mermaid-Diagrammen, Standard `inhaltsgraph.md` im Repo-Root, nicht eingecheckt (`.gitignore`). Das JSON geht dann nur mit `--out` in eine Datei, nicht ins Terminal. Nie gesetzte Flags und Ladefehler stehen auf stderr als `<code> <datei> <meldung>`, dann ist der Exit-Code 1, der Graph entsteht trotzdem. `item.<raum>.<gegenstand>.taken` setzt `pickUp` selbst: Steht `pickUp` in einer Raumdatei, führt der Graph die Stelle unter `set` dieses Flags mit `via: "pickUp"`, auch das „Nehmen“ einer Platzierung ohne `verbs` (`implicit: true`, Ort `items.<n>.verbs.take`). Ein `pickUp` in Dialog, Zwischensequenz oder Kombination hat keinen festen Raum, es gilt der Raum zur Laufzeit. Solche Stellen stehen unter `pickUpRoomUnknown` und als Hinweis `graph.pickup-room-unknown` auf stderr, der Exit-Code bleibt davon unberührt. Ein taken-Flag gilt nie als „nie gesetzt“, wie beim Validator. Knoten ohne Optionen beenden den Dialog (`nodes[].end`), im Diagramm als Pfeil „ohne Optionen“ zum Ende.

**Bewusst nicht gebaut:** Timeline-Editor für Zwischensequenzen, grafischer Dialog-Editor, eigenes Zeichenwerkzeug.

## Persona-Vorschlag P-04

Für Creative als Autor gibt es noch keine Persona. Vorschlag zur Aufnahme in die [Personas](../voranalyse/02-personas.md), Entscheidung durch den PO.

| | |
|---|---|
| Name | Robin, aus dem Creative-Team |
| Stakeholder / Rolle | SH-02 / SR-02 Entwickler |
| Steckbrief | Teammitglied in Creative, gestaltet Räume und Figuren mit Claude Design, schreibt keinen Code |
| Gerät | Desktop, Entwicklungs-Build, Claude Design im Browser |
| Arbeitsweise | Baut einen Raum vom Bild bis zum spielbaren Abschnitt, beschreibt Rätsel und Dialoge in Prosa, lässt einen Agenten das JSON schreiben |
| Ziel | Einen neuen Raum spielbar machen, ohne auf Entwickler zu warten |
| Frust | Koordinaten raten, Fehler erst im Review sehen, für jede Kleinigkeit neu laden und von vorn spielen |
| Zitat | „Ich will sehen, wo die Figur laufen kann, und es mit der Maus verschieben.“ |
| Treibt | FA-DEV-07 bis FA-DEV-15, NF-W-01, NF-V-01 |
