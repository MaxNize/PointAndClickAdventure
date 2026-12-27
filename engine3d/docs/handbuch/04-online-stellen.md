# Online stellen

So kommt der Prolog auf GitHub Pages, und so nimmst du ihn wieder weg. Von selbst geschieht nichts: Kein Merge und kein Push veröffentlicht etwas.

> **Vor dem ersten Mal** muss geklärt sein, wer Code, Grafiken und Namen zeigen darf ([#707](https://github.com/MaxNize/PointAndClickAdventure/issues/707)). Was einmal online war, holst du nicht zurück: Kopien bei anderen bleiben.

## Einmal einrichten

Das kann nur ein Verwalter des Repos, also der Product Owner. Die Reihenfolge zählt: Entsteht die Umgebung erst beim ersten Lauf, hat sie keine Schutzregeln.

1. **Umgebung anlegen:** Settings > Environments > New environment, Name genau `github-pages`.
2. **Nur `main` zulassen:** in der Umgebung unter „Deployment branches and tags“ die Auswahl „Selected branches and tags“, dann als Regel `main`. Ohne diese Regel könnte jeder mit Schreibrecht den Workflow auf einem eigenen Branch ändern und von dort veröffentlichen.
3. **Auf Wunsch eine Freigabe:** „Required reviewers“ einschalten. Dann wartet jede Veröffentlichung auf eine dieser Personen, das Zurücknehmen auch.
4. **Zuletzt Pages einschalten:** Settings > Pages > Source: „GitHub Actions“.

## Bauen und veröffentlichen

Das kann jeder mit Schreibrecht: Actions > „Prolog online stellen“ > Run workflow, Branch `main`. Das Feld entscheidet, was geschieht:

| Eingabe | Wirkung |
|---|---|
| leer | baut nur. Nichts wird hochgeladen. Die Zusammenfassung des Laufs nennt Dateizahl und Größe |
| `VEROEFFENTLICHEN` | baut und stellt online. `ci-status` muss für den Commit grün sein |
| `ZURUECKNEHMEN` | baut nichts und stellt eine Seite „Zurzeit nicht verfügbar“ online, auch bei roter CI |
| alles andere, auch klein geschrieben | bricht im ersten Schritt ab |

- **Probelauf zuerst:** Mit leerem Feld geht es auch, solange Pages aus ist.
- **Vorher spielen:** `npm run e2e:unterpfad` spielt den fertigen Build lokal durch. Die CI kann das nicht, sie hat keine Grafikkarte.
- **Datenmenge:** Jeder Bau, auch der Probelauf, lädt rund 44 MB Licht aus Git LFS. Enthalten sind 10 GiB im Monat für das ganze Repo.
- **Adresse:** `https://maxnize.github.io/PointAndClickAdventure/`. Sie steht nach dem Lauf auch beim Job `stellen`.

## Zurücknehmen

Läuft gerade noch eine Veröffentlichung, brich sie zuerst ab (im Lauf „Cancel workflow“). Sonst stellt sie den Prolog danach wieder online.

| Was | Wie | Wer |
|---|---|---|
| **sofort weg** | Run workflow mit `ZURUECKNEHMEN` | jeder mit Schreibrecht |
| **ganz abschalten** | Settings > Pages > „Unpublish site“ | nur ein Verwalter |
| **älterer Stand** | den alten Lauf öffnen, „Re-run all jobs“. Das geht bis 30 Tage nach dem Lauf | jeder mit Schreibrecht |
| **älterer Stand, länger her** | den Commit auf `main` per Pull Request zurücknehmen und neu veröffentlichen | jeder mit Schreibrecht |

Zurücknehmen löscht nur bei uns. Wer die Seite geladen hat, behält seine Kopie, ebenso Archive und Suchmaschinen. Browser zeigen den alten Stand oft noch einige Minuten.

## Wenn der Lauf rot ist

| Code | Bedeutung |
|---|---|
| `ci.pages_wrong_branch` | Der Lauf startete nicht auf `main` |
| `ci.pages_wrong_word` | Im Feld steht etwas anderes als die beiden Wörter |
| `ci.pages_not_green` | `ci-status` ist für diesen Commit nicht grün oder noch nicht fertig. Läuft die CI noch, warte. Hat ein neuerer Merge sie abgebrochen, starte sie noch einmal |
| `ci.pages_list_empty` | Die Dateiliste nennt keine Modelle oder kein Licht |
| `pages.*` | Die Auslieferung fand einen Fehler, siehe [Fehlercodes](../vertrag/fehlercodes.md) |

Wie der Workflow aufgebaut ist, steht unter [CI](../../../docs/architektur/ci.md#prolog-online-stellen).
