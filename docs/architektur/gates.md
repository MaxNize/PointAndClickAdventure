# Gates

## Gate-Lauf (EP-01)

`make ci` führt alle Prüfungen der Reihe nach aus, lokal in einem Lauf, in der CI auf mehrere Jobs verteilt. Der erste Fehler bricht ab. Die Schrittliste steht in [`tools/ci/run-ci.mjs`](../../tools/ci/run-ci.mjs). Ein neues Gate kommt dort als Eintrag dazu, nicht als eigener Schritt im Workflow.

| Schritt | Prüfung | Regel bei Fehler |
|---|---|---|
| 1 | `git config core.hooksPath` ist `.githooks` (EP-24), sonst `make setup` | `ci.hooks_missing` |
| 2 | Code-Gates NF-W-02, NF-W-04, NF-W-05 mit ESLint über `tools/lint/lint.mjs` | `ci.lint_failed` |
| 3 | jede versionierte `*.test.mjs` und `*.test.ts` außerhalb von `engine3d/` einzeln mit `node --test` | `ci.test_failed` |
| 4 | Doku-Gates EP-07, EP-13 und EP-17 bis EP-23 über `run-all.mjs` | `ci.step_failed` |
| 5 | Inhalte konsistent (NF-V-01): Content-Validator über `demo/` (Pflicht) und `content/` (sobald Dateien darin liegen, sonst „übersprungen“ in der Ausgabe) über `tools/ci/validate-content.mjs`, 0 Fehler. Einzeln: `npm run validate:demo`, `npm run validate`. Noch nicht geprüft: Rezepte erzeugen keine Questgegenstände (blockiert durch #160). | `ci.content_invalid` |
| 6 | Secret-Scan EP-09: gitleaks über die gesamte Git-History, Konfiguration [`.gitleaks.toml`](../../.gitleaks.toml). Fehlt gitleaks, überspringt `make ci` den Schritt lokal sichtbar, in der CI ist er Pflicht. Siehe [Secret-Scan](#secret-scan-ep-09). | `ci.secrets_found` |
| 7 | Dateien mit `filter=lfs` stehen als LFS-Zeiger im Git-Index (`tools/ci/lfs-zeiger.mjs`, läuft ohne Git LFS). Sonst: `git lfs install`, dann `git add --renormalize <datei>` | `ci.lfs_failed`, je Datei `ci.lfs_not_pointer` |
| 8 | Prüfungen der 3D-Engine in fünf Teilen, siehe unten | `ci.engine3d_failed`, `ci.assets3d_failed` |
| 9 | E2E-Tests im Browser (Playwright, Chromium) über `playwright.config.ts` (eigener Port je Worktree aus `tools/e2e/port.mjs`, `E2E_PORT` setzt ihn fest, in der CI 5180, EP-14), Testinhalte aus `e2e/fixtures/content/`. Specs, die dort Dateien ändern, heißen `*.aendert-inhalt.spec.ts` und laufen nach allen anderen und nacheinander. | `ci.e2e_failed` |

Ein Fehler steht als `<regel> <datei> <meldung>` auf stderr, darüber die Ausgabe der Prüfung selbst (z. B. `docs.link_broken <datei>:<zeile>` oder der rote Test). Exit-Code ungleich 0.

**Voraussetzungen:** GNU Make (Windows: `scoop install make`), Node ≥ 22.18 (`.nvmrc`; ab dieser Version führt Node TypeScript-Dateien ohne Build-Schritt aus), `gh` angemeldet (für EP-21 und EP-07), einmal pro Klon `make setup`, optional [gitleaks](#secret-scan-ep-09) (ohne läuft EP-09 lokal nicht). Es setzt die Hooks und installiert die Abhängigkeiten mit `npm ci`. Ohne `node_modules` schlägt der Test des Projektgerüsts fehl (EP-16).

**CI:** Wie sich die Schritte auf Jobs verteilen, Zeitlimits, Browser-Cache und Prüfungen der 3D-Engine: [CI](ci.md).

## Secret-Scan (EP-09)

Gitleaks prüft die gesamte Git-History auf Secrets (Zusage: 0 Funde). Der Schritt steht in `make ci` (Regel `ci.secrets_found`), nicht als eigener Workflow-Schritt. Der Aufruf ist `gitleaks git --no-banner --verbose --redact --config .gitleaks.toml --log-opts=--all .`: alle Commits aller Branches, Funde stehen mit Datei, Commit und Regel in der Ausgabe, der Secret-Wert ist geschwärzt. Merge-Commits tragen keinen eigenen Diff und zählen nicht als gescannte Commits. In der CI zählen auch Remote-Branches: Ein Secret auf einem fremden, noch nicht gemergten Branch macht jeden PR rot, bis es widerrufen und der Branch bereinigt ist.

| Wo | Verhalten |
|---|---|
| CI (Job `gates`) | Pflicht. Der Workflow holt die volle History (`fetch-depth: 0`), bricht bei einem flachen Klon ab, lädt gitleaks **8.30.1** als Binary von GitHub und prüft die SHA-256-Summe, bevor es auf den `PATH` kommt. Eine neue Version heißt: `GITLEAKS_VERSION` und `GITLEAKS_SHA256` in `.github/workflows/ci.yml` zusammen ändern. Das CLI statt `gitleaks-action`, weil die Action bei Organisationen eine Lizenz braucht und das Binary gepinnt und prüfbar ist. |
| Lokal | Ist gitleaks installiert (`scoop install gitleaks`, `winget install gitleaks.gitleaks` oder `brew install gitleaks`), läuft der Schritt. Sonst meldet `make ci` „EP-09 übersprungen: gitleaks fehlt“ und am Ende „n übersprungen“, kein stilles Grün. Gilt als Hinweis, nicht als Freigabe: Die CI prüft trotzdem. |

**Bei einem Fund:** das Secret beim Anbieter widerrufen, dann erst Code und History bereinigen. Die History wird nie umgeschrieben (EP-04). Einen Fund versteckt man nicht und gibt ihn nicht pauschal frei.

**Konfiguration** [`.gitleaks.toml`](../../.gitleaks.toml) (Gate-Datei, EP-11): erweitert die Default-Regeln (`useDefault = true`). Ausnahmen nur einzeln, mit Begründung und konkretem Fingerprint oder Muster, nicht nach Pfad oder Regel. Aktuell gibt es keine.

## Code-Gates

ESLint mit genau den Regeln aus dem Katalog, keine weiteren. Konfiguration in [`eslint.config.mjs`](../../eslint.config.mjs) (Gate-Datei, EP-11), Aufruf `make ci` (Schritt 2) oder einzeln `node tools/lint/lint.mjs`.

| ID | Regel | Gilt für |
|---|---|---|
| NF-W-02 | `no-restricted-imports` (`react`, `react-dom`, `gsap`, `three`, auch Unterpfade und Typ-Importe), `no-restricted-globals` (`window`, `document`, `localStorage`, `fetch`) | `src/engine/core/**` |
| NF-W-04 | `complexity` ≤ 10 je Funktion | alle Code-Dateien |
| NF-W-05 | `max-lines` ≤ 200, Leer- und Kommentarzeilen zählen mit | alle Code-Dateien außer Tests (`*.test.mjs`, `*.test.ts`, `e2e/**/*.spec.ts`) |

**Welche Dateien:** `.ts`, `.tsx`, `.mjs`, `.js` aus `git ls-files --cached --others --exclude-standard`. Neue Dateien werden also schon vor `git add` geprüft. Was `.gitignore` oder `.git/info/exclude` ausschließt, bleibt außen vor. ESLint-Kommentare im Code (`eslint-disable`, `eslint complexity: off`) wirken in diesem Lauf nicht: Eine zu komplexe Funktion wird zerlegt. Unter `engine3d/` gelten dieselben Regeln, auch wenn dort zusätzlich eine eigene ESLint-Konfiguration liegt.

**Ausnahmeliste** [`tools/lint/ausnahmen.json`](../../tools/lint/ausnahmen.json) (Gate-Datei): Der übernommene 3D-Code verletzt NF-W-04 in 227 Funktionen (höchster Wert 48) und NF-W-05 in 13 Dateien. Die Grenzen bleiben bei 10 und 200, jeder dieser Fälle steht einzeln mit seinem Wert in der Liste. Ein Fund ohne Eintrag oder über dem Eintrag ist rot wie immer. Die Liste darf nur kleiner werden:

| Regel | Wann | Abhilfe |
|---|---|---|
| `lint.exception_stale` | Ein Eintrag ist höher als nötig, oder die Datei gibt es nicht mehr | `node tools/lint/lint.mjs --nachziehen`, schreibt nur nach unten |
| `lint.exception_grown` | Die Liste erlaubt mehr als die auf `main` (Vergleichsstand siehe unten), auch nach dem Umbenennen einer Funktion oder Datei | Funktion zerlegen, die Liste nicht von Hand ändern |
| `lint.exception_base_missing` | `origin/main` fehlt in der CI (lokal nur eine Meldung) | `git fetch origin` |

Vergleichsstand ist der Commit von `main`, von dem der Branch ausgeht (`git merge-base HEAD origin/main`), beim Push auf `main` der erste Elterncommit. Wird die Liste auf `main` kleiner, bleiben ältere Branches also grün. Wurde sie dort gelöscht, zählt sie als leer und lässt sich nicht neu anlegen.

Das Feld `uebertragung` erlaubt Einträge zu Dateien, die noch nicht da sind, solange die 3D-Engine in Schritten ankommt. Mit der letzten Datei meldet `lint.exception_stale`, dass es entfällt. Danach lässt es sich nicht wieder setzen.

**Vor dem Push (EP-05):** [`.githooks/pre-push.d/20-lint`](../../.githooks/pre-push.d/20-lint) startet denselben Lint bei jedem `git push`, nach der Sprint-Zuordnung (EP-24), die weiter nie blockiert. Bei einem Befund steht unter der ESLint-Ausgabe `hook.lint_failed tools/lint/lint.mjs …`, der Push bricht mit Exit-Code 1 ab. Fehlt Node, bricht er mit `hook.node_missing` ab. Geprüft wird der Arbeitsstand wie bei `make ci`, also auch noch nicht committete Dateien. Laufzeit des ganzen Hooks am 2026-11-29 unter Windows: 5,4 bis 6,1 s, davon Lint 1,8 bis 2,3 s (Grenze 60 s, der Test prüft den Lint-Schritt). Aktiv nach `make setup`. Die CI wiederholt die Prüfung in Schritt 2.

## Isolation (EP-14)

Jede Agentenaufgabe läuft in einem eigenen Worktree. Skript: [`tools/repo/worktree.mjs`](../../tools/repo/worktree.mjs), Tests in temporären Repos (`worktree.test.mjs`, läuft in Schritt 3). Bedienung und Namensregel im [Entwicklungsprozess](../prozess/entwicklungsprozess.md#branches-und-worktrees).

| Aufruf | Wirkung | Regel bei Fehler |
|---|---|---|
| `make worktree STORY=<id> [NAME=…] [TYPE=…]` | `git fetch origin`, Story im Katalog auf `origin/main` suchen, `git worktree add --no-track -b <typ>/<id>-<kurzname> ../worktrees/<kurzname> origin/main` | `worktree.` + `story_missing`, `story_unknown`, `name_invalid`, `type_invalid`, `branch_exists`, `path_exists`, `fetch_failed`, `catalog_missing`, `add_failed` |
| `make check-worktree` | Exit-Code 0 in einem verknüpften Worktree, 1 im Hauptverzeichnis (auch in Unterordnern) | `worktree.main_dir`, `worktree.no_repo` |

**Hauptverzeichnis:** der Arbeitsbaum, dessen Git-Verzeichnis das gemeinsame ist (`git rev-parse --git-dir` gleich `--git-common-dir`). Das Skript endet dort mit Exit-Code 1. `make` selbst meldet bei jedem fehlgeschlagenen Ziel 2.

**Nicht in `make ci`:** Die CI checkt ins Hauptverzeichnis aus, und Menschen dürfen dort `make ci` laufen lassen. Agenten rufen `make check-worktree` vor Arbeitsbeginn auf, so steht es in `AGENTS.md`.

## Doku-Gates

Prüfen Katalog (`03-anforderungen.md` und alle Dateien unter `docs/voranalyse/anforderungen/`), Doku und Backlog. Reines Node ohne Pakete, die Skripte liegen in [`tools/check/docs/`](../../tools/check/docs/). `make ci` startet sie (Schritt 4).

| ID | Gate | Skript | Regel bei Fund | Netz nötig |
|---|---|---|---|---|
| EP-17 | Links und Anker | `check-links.mjs` | `docs.link_broken` | nein |
| EP-18 | ID doppelt definiert | `check-ids.mjs` | `docs.id_duplicate` | nein |
| EP-19 | ID-Verweis ins Leere | `check-ids.mjs` | `docs.id_undefined`, `docs.id_baseline_stale` | nein |
| EP-20 | Zusage-Zahlen | `check-counts.mjs` | `docs.count_mismatch` | nein |
| EP-21 | Katalog und Issues | `check-backlog.mjs` | `docs.backlog_missing`, `_duplicate`, `_drift`, `_orphan`, `_unavailable` | ja, `gh` |
| EP-07 | Fertige Storys haben einen Test | `check-traceability.mjs` | `trace.test_missing`, `trace.unavailable` | ja, `gh` |
| EP-22 | Markdown-Größe | `check-doc-size.mjs` | `docs.file_too_long` | nein |
| EP-23 | Repo-Root | `check-root.mjs` | `docs.root_unexpected` | nein |
| EP-13 | Agentenregeln in `AGENTS.md` | `check-agents.mjs` | `docs.agents_missing`, `docs.agents_section_missing` | nein |

**EP-13 prüft Merkmale, keine Sätze.** Jeder Pflichtabschnitt braucht alle seine Merkmale irgendwo in `AGENTS.md`, außerhalb von HTML-Kommentaren. Story-Referenz: „Story-ID“ oder „Story mit ID“ und „ohne Story … kein Code“. Gate-Lauf: `` `make ci` `` und „Exit-Code“. Worktree: „Worktree“ und „Hauptverzeichnis“. Verbotene Befehle: „verboten“, `` `--no-verify` `` und „Force-Push“. Die Liste steht in `SECTIONS` in [`check-agents.mjs`](../../tools/check/docs/check-agents.mjs).<br>**EP-21 prüft im Pull Request nur eigene Anforderungen.** Verglichen wird mit dem Katalog am Abzweig von `main`: Es zählt jede Zeile, die der Branch hinzufügt, ändert, streicht oder entfernt. Ein neues Issue zu einer Anforderung, die erst in einem anderen PR steht, macht ihn nicht mehr rot. Den ganzen Katalog prüft die CI auf `main`, ebenso der direkte Aufruf `node tools/check/docs/check-backlog.mjs`. Ist der Stand am Abzweig nicht lesbar, zählt auch im PR alles. `main` ist also rot, solange ein Issue ohne Katalogzeile offen ist: Leg es erst an, wenn der Katalog-PR fertig ist.

### Aufruf einzeln

```sh
node tools/check/docs/run-all.mjs            # alle Doku-Gates, Abbruch beim ersten Fund
node tools/check/docs/run-all.mjs --offline  # ohne EP-21 und EP-07 (melden „übersprungen (--offline)“)
node --test "tools/check/docs/*.test.mjs"    # Tests der Gates
```

Ein Fund steht als `<regel> <datei>:<zeile> <meldung>` auf stderr, Exit-Code 1.

### Konfiguration (Gate-Dateien, Freigabe durch Architekten freiwillig, EP-11)

| Datei | Inhalt |
|---|---|
| `counts.config.json` | Fundstellen der Zusage-Zahlen. Verschwindet eine Fundstelle, schlägt EP-20 an. |
| `ids.baseline.json` | Vorläufige IDs aus den Vorschlägen der Architektur, die der Katalog noch nicht kennt (EP-19). Darf nur schrumpfen: Eine inzwischen definierte oder nirgends mehr verwiesene ID muss raus. |
| `limits.json` | Zeilengrenze für Markdown (200, wird nur gesenkt) |
| `root-allowlist.json` | Erlaubte Einträge im Root, `*` als Platzhalter |

### Was die Doku-Gates ausnehmen

- Nur versionierte Dateien (`git ls-files`).
- IDs: nur Projekt-IDs nach dem Schema `FA-(E|G|DEV)-nn`, `NF-(A|V|E|W)-nn`, `EP-nn`. Die Original-IDs von Creative und Architektur (`FA-01`, `E-01`) sind fremd.
- Zeilen mit „gestrichen“ zählen in EP-20 nicht.
- EP-21 überspringt Issues mit Label `prozess` und Issues ohne ID im Titel.
- EP-07 zählt eine Story als fertig, wenn ihr Repo-Issue geschlossen ist (Grund nicht „not planned“ oder „duplicate“) und die ID am Titelanfang steht. Issues mit Label `prozess` und ohne ID zählen nicht, sonst gibt es keine Unterschiede nach Typ: FA, NF und EP, auch Enabler. Einen Test erkennt das Gate an `test("<ID>: …")` oder `it(…)` in versionierten `*.test.mjs`, `*.test.ts` und `e2e/**/*.spec.ts`. Die ID steht am Anfang des Namens, mehrere gehen als `EP-03, EP-04:` oder `NF-W-02/04/05:`. `test.skip`, `test.fixme` und auskommentierte Tests belegen nichts. Es gibt keine Ausnahmeliste. Kann das Gate die Issues nicht lesen (`trace.unavailable`), ist der Lauf rot. In der CI liest `GH_TOKEN` (Recht `issues: read`) die Repo-Issues, nicht das Projekt.

### Offen

- markdownlint kommt, sobald das Projektgerüst (npm) steht.
- Ein Skript, das die Zusage-Zahlen automatisch schreibt, ist nicht zugesagt.

## Commit-Format (EP-06)

Der Hook [`.githooks/commit-msg`](../../.githooks/commit-msg) lehnt jede Commit-Nachricht ab, die nicht [Conventional Commits 1.0.0](https://www.conventionalcommits.org/de/v1.0.0/) folgt. Die Logik steht in [`tools/hooks/commit-msg.mjs`](../../tools/hooks/commit-msg.mjs), der Hook ruft nur Node auf. Aktiv nach `make setup`.

Form der Kopfzeile: `<typ>(<bereich>)!: <beschreibung>`, Bereich und `!` optional, z. B. `feat(engine): Raum aus room.json laden (FA-E-01)`. Die Story-ID am Ende ist üblich, aber kein Muss.

| Regel bei Fehler | Prüfung |
|---|---|
| `commit.header_invalid` | Kopfzeile hat die Form oben, nach dem Doppelpunkt genau ein Leerzeichen |
| `commit.type_unknown` | Typ ist einer von `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`, `test`, `wip` (Groß- und Kleinschreibung egal) |
| `commit.scope_invalid` | Bereich in Klammern ist nicht leer und ohne Leerzeichen |
| `commit.subject_empty` | Beschreibung nach `<typ>: ` fehlt |
| `commit.body_separator` | Zwischen Kopfzeile und Text steht eine Leerzeile |
| `hook.node_missing` | Node fehlt im `PATH` |

Der Fehler steht als `<regel> <datei>:<zeile> <meldung>` auf stderr, darunter Form, erlaubte Typen und ein Beispiel. Git behält die abgelehnte Nachricht, `git commit -e -F <datei>` holt sie zurück.

**Was durchgeht:** Nachrichten, die Git selbst schreibt: `Merge …` (auch `git merge origin/main` mit Konflikten), `Revert "…"`, `Reapply "…"`, `fixup!`, `squash!`, `amend!`. Kommentarzeilen (`#`) und alles ab der Schere von `git commit -v` zählen nicht. Bleibt danach nichts übrig, lehnt der Hook ab (`commit.header_invalid`), denn mit `-m` übernimmt Git Zeilen mit `#`.

**Zwischenstände:** Statt `git stash` (der Stash gehört dem ganzen Repo und damit allen Worktrees paralleler Sitzungen) gilt ein Commit mit dem Typ `wip`, z. B. `wip(engine): Raumwechsel halb fertig`. Conventional Commits 1.0.0 erlaubt außer `feat` und `fix` beliebige weitere Typen, `wip` verletzt den Standard also nicht. Die Projektliste führt ihn ausdrücklich, damit das Gate Zwischenstände nicht ablehnt. Das Gate verlangt nicht, `wip`-Commits vor dem PR zusammenzufassen.

**Offen:** Die CI prüft die Commit-Nachrichten noch nicht nach. Das verlangt erst EP-12.

## GitHub-Ruleset

Schützt `main` auf GitHub. Die Datei [`.github/rulesets/main.json`](../../.github/rulesets/main.json) ist die Quelle, im Format der REST-API. Ausnahmen gibt es keine, auch nicht für Admins. Eine Freigabe ist freiwillig (EP-03, EP-11). Die Zuordnung der Gate-Dateien an Architekten (EP-11) steht in `CODEOWNERS`, das Ruleset erzwingt dafür nichts.

| ID | Regel im Ruleset | Wirkung |
|---|---|---|
| EP-02 | `required_status_checks` | Merge nur bei grünem Check `ci-status` (Job in [`ci.yml`](../../.github/workflows/ci.yml)) aus GitHub Actions (`integration_id` 15368). Der Branch muss nicht auf dem neuesten Stand von `main` sein (`strict_required_status_checks_policy: false`). |
| EP-03 | `pull_request` | Merge nur per PR. Eine Freigabe ist freiwillig (0 Approvals). |
| EP-04 | `non_fast_forward` | Force-Push auf `main` wird abgewiesen. |

Den Job `ci-status` nicht umbenennen und ihm keinen Pfadfilter geben: Sonst wartet jeder PR auf einen Check, der nie kommt. `tools/repo/ruleset.test.mjs` prüft das. Auch `if: always()` muss bleiben: Einen übersprungenen Pflicht-Check wertet GitHub als erfüllt.

**Stand 2026-12-06:** Auf GitHub ist das Ruleset noch nicht eingespielt (`rules/branches/main` liefert `[]`). Bis dahin erzwingt GitHub keine der Regeln.

Einspielen kann nur ein Admin des Repos, vom aktuellen `main` aus:

```sh
gh api --method POST repos/MaxNize/PointAndClickAdventure/rulesets --input .github/rulesets/main.json   # anlegen
gh api repos/MaxNize/PointAndClickAdventure/rulesets --jq '.[] | select(.name=="main") | .id'          # ID
gh api --method PUT repos/MaxNize/PointAndClickAdventure/rulesets/<id> --input .github/rulesets/main.json  # aktualisieren
gh api repos/MaxNize/PointAndClickAdventure/rules/branches/main                                        # prüfen, mit Schreibrecht
```

### Nachweis nach dem Einspielen

Wegwerf-PRs, die nie gemergt werden. Danach PR schließen und Branch löschen.

- **EP-02:** Branch von `main`, eine Datei `tools/repo/rot.test.mjs` mit einem fehlschlagenden Test, PR auf `main`. Ist `ci-status` rot, zeigt `gh pr view <nr> --json mergeStateStatus` `BLOCKED`, `gh pr merge <nr> --merge` wird abgewiesen, auch für Admins.
- **EP-11:** Erst nach dem Merge wirksam, weil GitHub `CODEOWNERS` aus `main` liest. Ein Nicht-Architekt öffnet einen PR, der eine Zeile in `tools/check/docs/limits.json` ändert (z. B. `_comment`). GitHub fordert die Architekten automatisch als Reviewer an. Der PR bleibt auch ohne deren Freigabe mergbar, solange `ci-status` grün ist (EP-02). Vorher `gh api repos/MaxNize/PointAndClickAdventure/codeowners/errors` prüfen, Erwartung `{"errors":[]}`.

Notfall: Ein Admin setzt `enforcement` vorübergehend auf `disabled` und danach wieder auf `active`. `node --test tools/repo/ruleset.test.mjs` prüft nur die Datei.

## Gate-Dateien und CODEOWNERS

[`.github/CODEOWNERS`](../../.github/CODEOWNERS) ordnet jede Gate-Datei den Architekten zu (PR-03: Lars `@lbolender`, Benedict `@BenedictGlatz`). GitHub fordert beim PR automatisch beide als Reviewer an. Die Freigabe ist freiwillig (EP-11), das Ruleset verlangt kein Code-Owner-Review. Verzeichnis-Muster erfassen auch neue Dateien, z. B. neue Hooks.

| Bereich | Muster |
|---|---|
| Gate-Lauf, Pipeline | `/.github/workflows/`, `/Makefile`, `/tools/ci/` |
| Git-Hooks | `/.githooks/`, `/tools/hooks/` (Skripte der Hooks, EP-05, EP-06). `pre-push` lädt zuerst die Dateien aus Git LFS hoch |
| Prüfungen der 3D-Engine | `/engine3d/tools/check/`, `/engine3d/eslint.config.*`, `/engine3d/.gitattributes` |
| Lint- und Test-Konfiguration | `/eslint.config.*`, `/tools/lint/`, `/playwright.config.*`, `/tools/e2e/` (Port der E2E-Läufe, EP-14), dazu vorab die Konfigurationen aus `root-allowlist.json` (`vitest`, `commitlint`, `knip`, `jscpd`, `gitleaks`, `prettier`) |
| Doku-Gates und Schwellenwerte | `/tools/check/` |
| Ruleset, Schutz der Gates, Agentenregeln | `/.github/rulesets/`, `/tools/repo/`, `/.github/CODEOWNERS`, `/AGENTS.md`, `/CLAUDE.md` |

Bewusst keine Gates: `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.*` (Build, kein Schritt von `make ci`), Vorlagen in `.github/ISSUE_TEMPLATE/`, `pull_request_template.md` und `CONTRIBUTING.md` (Prozess), `tools/content/`, `tools/dev/`, `tools/project/`, `tools/scaffold/` (Werkzeuge, keine Prüfung), `.claude/skills/` (Anleitungen für Inhalte).

`tools/repo/codeowners.test.mjs` prüft offline: Jede versionierte Datei im Root, in `.github/`, `.githooks/`, `.claude/` und `tools/` gehört laut `CODEOWNERS` den Architekten (die letzte passende Zeile zählt) oder steht in der Liste `NOT_GATES` des Tests. Hooks des Agenten-Werkzeugs (EP-12, EP-15) in `.claude/` brauchen also auch eine Entscheidung. Zeilen für andere Eigentümer außerhalb dieser Bereiche, z. B. Creative für `content/`, bleiben möglich. Kommt dort eine neue Datei ohne Entscheidung dazu, wird der Test rot. Beide Dateien gehören selbst den Architekten.

**Folge:** Ein Architekt kann eigene Änderungen an Gate-Dateien auch allein mergen. Der Wert von `CODEOWNERS` liegt in der Zuordnung: Die Architekten sehen jede Änderung an Gate-Dateien als angeforderten Review und können sie prüfen (Beschluss der Retro, [Entscheidungen](../entscheidungen.md)).
