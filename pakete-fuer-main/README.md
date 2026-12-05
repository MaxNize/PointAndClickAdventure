# Pakete für `main`

Hier liegt das Wichtigste aus `creative/temp`, sortiert und so vorbereitet, dass es ohne weitere Änderung auf `main` passt. Jedes Paket spiegelt den Repo-Root: Was in `pr1-story/docs/…` liegt, gehört nach `docs/…` auf `main`.

**Dieser Ordner selbst kommt nicht auf `main`.** Nur der Inhalt der Pakete.

| Paket | Kommt nach | Inhalt |
|---|---|---|
| `pr1-story/` | `docs/creative/kanon/`, `.claude/skills/story/` | Kanon von Story und Welt (vorher „Story-Bibel“), Story-Skill auf den Kanon umgestellt |
| `pr2-charaktere/` | `docs/creative/charaktere/` | Figurenquellen, Styleguide (aufgeteilt), Export-Skripte |

Reihenfolge: **erst PR 1, dann PR 2.** Das README in `charaktere/` verlinkt auf den Kanon.

## Was sich gegenüber `creative/temp` geändert hat

**PR 1**

- `docs/creative/story-bibel/` heißt jetzt `docs/creative/kanon/`. „Kanon“ sagt, was der Ordner ist: der gemeinsame Stand, im Unterschied zu den alten Quellen. Punkte mit „… mitsehen“ brauchen noch die Zustimmung der genannten Person.
- Neu: `meta/fragen.md` (Fragen an Creative) und `meta/protokoll.md` (Entscheidungen, Sitzungen). Sie ersetzen `story/fragen.md` und `story/ki-plan.md`.
- Der Skill `story` arbeitet jetzt mit `docs/creative/kanon/`. Ablauf, Commit-Regel und Grundsätze sind gleich geblieben.
- Verweise auf `creative/temp` zeigen auf den Archiv-Tag `archiv/creative-temp`, Verweise auf Assets auf `docs/creative/charaktere/`.

**PR 2**

- Doppelte Ordnerebenen entfernt (`Lehrling/lehrling/lehrling/` → `lehrling/`), Ordnernamen klein.
- Alchemistin: `assets/` heißt jetzt `svg/` wie bei allen Figuren.
- Zwei doppelte HTML-Dateien weggelassen (`Akademie der Alchemie – Demo-Szene(1).html`, `Lehrling – Charakter & Laufanimation.html`). Sie waren byte-gleich mit `alchemistin/index.html` und `lehrling/lehrling_vorschau.html`.
- Styleguide (447 Zeilen) in sechs Dateien unter `styleguide/` geteilt. Auf `main` sind höchstens 200 Zeilen pro Markdown-Datei erlaubt (EP-22). Der Text ist unverändert.
- Export-Skripte und ihr README auf die neuen Pfade umgestellt.

**Nicht in den Paketen** (bleibt im Archiv): `docs/creative/story/`, `Zusammenfassung und Aenderungsvorschlaege/`, `docs/creative/meta/kapitel-zitate.md` (alle im Kanon aufgegangen), `docs/creative/temp/` (Original der Figuren), `content/` (kommt mit PR 3).

## So übernimmst du ein Paket

Beispiel für PR 1, in Git Bash aus dem Repo-Root:

```bash
git fetch origin
git worktree add ../pca-kanon -b creative/kanon origin/main
cp -r pakete-fuer-main/pr1-story/. ../pca-kanon/
cd ../pca-kanon
git add docs/creative/kanon .claude/skills/story
git status
make ci
git commit -m "docs(creative): Kanon von Story und Welt, Story-Skill umgestellt"
git push -u origin creative/kanon
```

Danach PR auf GitHub öffnen, mit Vorlage und `Closes #n`. Benedict als Reviewer: Der Kanon enthält eine Liste „Benedict mitsehen“ (`meta/zusammenfuehrung.md`).

PR 2 genauso, mit `pr2-charaktere`, Branch `creative/charaktere` und `git add docs/creative/charaktere`.

Im Explorer geht es auch: Inhalt des Paketordners in den Root des neuen Worktrees kopieren. Bei PR 1 den versteckten Ordner `.claude` nicht vergessen.

## Danach: den temp-Branch archivieren

Der Kanon verweist für seine Quellen auf `archiv/creative-temp`. Den Tag anlegen, **bevor** `creative/temp` gelöscht wird:

```bash
git tag archiv/creative-temp origin/creative/temp
git push origin archiv/creative-temp
```
