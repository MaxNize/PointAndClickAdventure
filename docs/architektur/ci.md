# CI

Die CI führt den [Gate-Lauf](gates.md#gate-lauf-ep-01) aus, verteilt auf mehrere Jobs ([`ci.yml`](../../.github/workflows/ci.yml)).

## Aufteilung

Die CI verteilt dieselbe Schrittliste auf Jobs, die nebeneinander laufen. Jeder Schritt hat dafür ein Feld `teil`, ein Job startet `make ci-teil TEIL=<teil> [ANTEIL=n/m]`. Lokal geht das genauso, `TEIL=engine3d` nimmt alle Teile der 3D-Engine. `ci-jobs.test.mjs` prüft, dass die Jobs zusammen jeden Schritt, jeden Anteil und jeden E2E-Test genau einmal ausführen. `ci-status` sammelt die Ergebnisse und ist rot bei allem außer `success`, auch bei übersprungenen Jobs (`ci.job_failed`).

| Job | Teil | Warum getrennt |
|---|---|---|
| `gates` | Schritte 1 bis 7 | braucht die ganze History und die Issues |
| `e2e` (5 Läufe) | `e2e-spiel` in vier Anteilen, `e2e-inhalt` für `*.aendert-inhalt.spec.ts` | 380 s von 447 s des Gate-Laufs am 2026-12-23 |
| `engine3d-assets` (4 Läufe) | baut die GLB-Dateien, mit Zwischenspeicher je Anteil (siehe unten), und gibt sie an `-pruefen`, `-tests` und `-figuren` weiter | GLB liegen nie in Git |
| `engine3d-code`, `-pruefen`, `-tests` (4 Läufe), `-figuren` (3 Läufe) | Typen und Regeln; Räume, Assets, Licht; Tests; Figuren | `code` braucht keine Assets |

## 3D-Engine

[`tools/ci/engine3d.mjs`](../../tools/ci/engine3d.mjs) startet die Prüfschritte aus `engine3d/tools/check/steps/` (`ci.engine3d_failed`, beim Bauen `ci.assets3d_failed`). Ein neuer Prüfschritt läuft ohne Zuordnung in `engine3d-pruefen`. Fehlende oder veraltete GLB (`ci.engine3d_glb_missing`) und Tests außerhalb der Testordner (`ci.engine3d_test_missing`) sind rot. Schritte mit `browser: true` brauchen eine Grafikkarte: Sie laufen von Hand, das Protokoll steht im PR. Solange `engine3d/` fehlt, melden die Jobs, dass es nichts zu prüfen gibt.

**Zwischenspeicher der GLB:** Er gilt nur bei genau gleichen Quellen. Der Schlüssel umfasst `assets-src/`, `tools/assets/`, `tools/lib/`, die drei Dateien, die Assets aus `src/` importieren (`materials/names.ts`, `world/ik.ts`, `world/walk/leg.ts`), und `package-lock.json`. Importiert ein Asset eine weitere Datei aus `src/`, gehört sie in den Schlüssel. Das prüft `tools/assets/build.test.mjs`. Ein `restore-keys` gibt es bewusst nicht: Auf den eigenen Rechnern baut `build.mjs` nur, was sich nach dem Fingerabdruck je Asset geändert hat, die CI ist die Gegenprobe dazu. Jede Änderung an den Quellen baut dort alle Assets neu.

**Nichts Gemerktes in der CI:** Lokal merken sich Bau, `figuren`, ESLint und tsc ihre Ergebnisse ([Nur Geändertes neu rechnen](../../engine3d/docs/zwischenspeicher.md)). Ist `CI` gesetzt, ist das alles aus.

## Prolog online stellen

[`pages.yml`](../../.github/workflows/pages.yml) ist ein eigener Workflow und gehört nicht zum Gate-Lauf. Er startet nur von Hand (`workflow_dispatch`) und nur auf `main` (FA-E-61). Bedienung, Einrichtung und Zurücknehmen: [Handbuch](../../engine3d/docs/handbuch/04-online-stellen.md).

| Job | Aufgabe | Rechte |
|---|---|---|
| `pruefen` | Wort und Branch, vor dem Veröffentlichen auch `ci-status` dieses Commits | `checks: read` |
| `bauen` | Dateiliste, nur das Licht des Prologs aus Git LFS, nur seine Modelle, Seite. Reicht sie nur beim Veröffentlichen weiter | `contents: read` |
| `ersatzseite` | beim Zurücknehmen statt `bauen`: eine Seite „Zurzeit nicht verfügbar“ | keine |
| `stellen` | prüft Wort und Branch noch einmal, dann GitHub Pages | `pages: write`, `id-token: write` |

`tools/ci/pages.test.mjs` prüft alle Workflows: Schreibrechte hat nur `stellen`, jede Action ist auf einen Commit festgelegt. Die Schritte führt der Test aus, mit guten, leeren und falschen Eingaben. Modelle baut der Workflow immer neu, ohne Zwischenspeicher. Meldungen: `ci.pages_wrong_branch`, `ci.pages_wrong_word`, `ci.pages_not_green`, `ci.pages_list_empty`.

## Zeitlimit

10 Minuten je Job, 15 für `engine3d-assets`, 5 für `ci-status`. Das Limit fängt hängende Läufe ab. Dauert ein PR regelmäßig über 5 Minuten, kommen Anteile dazu, das Limit steigt nicht.

## Browser

Der Workflow hält den Chromium der E2E-Tests in einem Cache, Schlüssel ist `package-lock.json` mit der Playwright-Version. `make setup` installiert keine Systempakete nach (`playwright install` ohne `--with-deps`): Das Runner-Image `ubuntu-24.04` bringt die Bibliotheken mit, nachgeladen wurden nur Schriften. Der apt-Spiegel des Runners hing dabei wiederholt mehrere Minuten, drei von sechs Läufen am 2026-12-08 brachen am Zeitlimit von 10 Minuten ab. Fehlt einem neuen Image eine Bibliothek, meldet Playwright das beim Start der E2E-Tests (`ci.e2e_failed`).
