// Isolation (EP-14): legt für eine Story einen eigenen Worktree mit Branch an und prüft,
// ob das aktuelle Verzeichnis ein verknüpfter Worktree ist.
//   node tools/repo/worktree.mjs create --story <id> [--name <kurzname>] [--type <typ>]   (make worktree)
//   node tools/repo/worktree.mjs check                                                    (make check-worktree)
// Alles bezieht sich auf das Repo im aktuellen Verzeichnis, nie auf den Ort dieses Skripts.
// Ein Fehler steht als `<regel> <datei> <meldung>` auf stderr, Exit-Code 1.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CATALOG, catalogRows, finding, format, isCatalogFile } from "../check/docs/lib.mjs";

const BASE = "origin/main";
// Typen nach Conventional Commits (EP-06).
export const TYPES = ["feat", "fix", "docs", "ci", "test", "refactor", "chore", "build", "perf", "style"];
const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Kurzname aus dem Bereich der Katalogzeile: „Klick außerhalb“ → „klick-ausserhalb“.
export function slugify(text) {
  const map = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };
  return text.toLowerCase().replace(/[äöüß]/g, (c) => map[c]).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// Enabler (EP) sind Prozess-Gates und laufen als `ci`, alles andere als `feat`.
export const defaultType = (id) => (id.startsWith("EP-") ? "ci" : "feat");

// Sucht die Story im Katalog, gestrichene Zeilen zählen nicht. Ergebnis: { id, row } oder { error }.
function findStory(catalogText, story) {
  const id = (story ?? "").trim().toUpperCase();
  if (!id) return { error: finding("worktree.story_missing", CATALOG, 0, "STORY fehlt. Aufruf: make worktree STORY=<id>, z. B. STORY=FA-E-07") };
  const row = catalogRows(catalogText).find((r) => r.id === id && !r.struck);
  if (!row) return { error: finding("worktree.story_unknown", CATALOG, 0, `Story ${id} steht nicht im Katalog auf ${BASE}`) };
  return { id, row };
}

// Prüft die Eingaben gegen den Katalog. Ergebnis: { branch, dir } oder { error }.
export function plan(catalogText, { story, name, type }, worktreesDir) {
  const { id, row, error } = findStory(catalogText, story);
  if (error) return { error };
  const short = name?.trim() || slugify(row.cells[1] ?? "");
  if (!NAME.test(short)) return { error: finding("worktree.name_invalid", "NAME", 0, `„${short}“ ist kein Kurzname aus a-z, 0-9 und Bindestrich`) };
  const kind = type?.trim() || defaultType(id);
  if (!TYPES.includes(kind)) return { error: finding("worktree.type_invalid", "TYPE", 0, `„${kind}“ ist kein Typ. Erlaubt: ${TYPES.join(", ")}`) };
  return { branch: `${kind}/${id.toLowerCase()}-${short}`, dir: path.join(worktreesDir, short) };
}

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  return { ok: !r.error && r.status === 0, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() || r.error?.message || "" };
}

const same = (a, b) => {
  const norm = (p) => path.resolve(p).toLowerCase();
  return process.platform === "win32" ? norm(a) === norm(b) : path.resolve(a) === path.resolve(b);
};

// Ort des Repos: gemeinsames Git-Verzeichnis, Git-Verzeichnis dieses Arbeitsbaums, Hauptverzeichnis.
function locate(cwd) {
  const r = git(cwd, ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"]);
  if (!r.ok) return { error: finding("worktree.no_repo", cwd, 0, `kein Git-Repo: ${r.err}`) };
  const [gitDir, commonDir] = r.out.split(/\r?\n/);
  return { gitDir, commonDir, mainRoot: path.dirname(commonDir), isMain: same(gitDir, commonDir) };
}

// EP-14: Exit-Code 1 im Hauptverzeichnis, 0 in einem verknüpften Worktree.
export function check(cwd) {
  const repo = locate(cwd);
  if (repo.error) return { errors: [repo.error] };
  if (repo.isMain) {
    const msg = "Das ist das Hauptverzeichnis, kein eigener Worktree. Erst `make worktree STORY=<id>`, dann im neuen Worktree arbeiten";
    return { errors: [finding("worktree.main_dir", repo.mainRoot, 0, msg)] };
  }
  return { errors: [], lines: [`EP-14: eigener Worktree ${cwd}`] };
}

function existing(cwd, branch, dir) {
  if (fs.existsSync(dir)) return finding("worktree.path_exists", dir, 0, "Verzeichnis gibt es schon. Anderen Kurzname mit NAME=<kurzname> wählen");
  for (const ref of [`refs/heads/${branch}`, `refs/remotes/origin/${branch}`]) {
    if (git(cwd, ["show-ref", "--verify", "--quiet", ref]).ok) {
      return finding("worktree.branch_exists", branch, 0, `Branch gibt es schon (${ref}). Anderen Kurzname mit NAME=<kurzname> wählen`);
    }
  }
  return null;
}

// Der Text aller Katalogdateien auf origin/main: { out } oder { file, err }.
function readBaseCatalog(cwd) {
  const list = git(cwd, ["ls-tree", "-r", "--full-tree", "--name-only", "-z", BASE, "--", path.posix.dirname(CATALOG)]);
  if (!list.ok) return { file: CATALOG, err: list.err };
  const files = list.out.split("\0").filter(isCatalogFile).sort();
  if (!files.length) return { file: CATALOG, err: "keine Katalogdatei gefunden" };
  const texts = [];
  for (const file of files) {
    const shown = git(cwd, ["show", `${BASE}:${file}`]);
    if (!shown.ok) return { file, err: shown.err };
    texts.push(shown.out);
  }
  return { out: texts.join("\n") };
}

// EP-14: holt origin, prüft die Story und legt Worktree und Branch auf origin/main an.
export function create(cwd, opts) {
  const repo = locate(cwd);
  if (repo.error) return { errors: [repo.error] };
  const early = findStory("", opts.story).error;
  if (early?.rule === "worktree.story_missing") return { errors: [early] };
  const fetched = git(cwd, ["fetch", "origin"]);
  if (!fetched.ok) return { errors: [finding("worktree.fetch_failed", "origin", 0, `git fetch origin fehlgeschlagen: ${fetched.err}`)] };
  const catalog = readBaseCatalog(cwd);
  if (catalog.out === undefined) return { errors: [finding("worktree.catalog_missing", catalog.file, 0, `nicht lesbar auf ${BASE}: ${catalog.err}`)] };
  const p = plan(catalog.out, opts, path.join(path.dirname(repo.mainRoot), "worktrees"));
  if (p.error) return { errors: [p.error] };
  const clash = existing(cwd, p.branch, p.dir);
  if (clash) return { errors: [clash] };
  const added = git(cwd, ["worktree", "add", "--no-track", "-b", p.branch, p.dir, BASE]);
  if (!added.ok) return { errors: [finding("worktree.add_failed", p.dir, 0, `git worktree add fehlgeschlagen: ${added.err}`)] };
  return {
    errors: [], branch: p.branch, dir: p.dir,
    lines: [`EP-14: Worktree ${p.dir}`, `EP-14: Branch ${p.branch} auf ${BASE}`, `Weiter: cd "${p.dir}" && make deps`],
  };
}

export function parseArgs(argv) {
  const [command, ...rest] = argv;
  const opts = {};
  for (let i = 0; i < rest.length; i += 2) opts[rest[i].replace(/^--/, "")] = rest[i + 1];
  return { command, opts };
}

function main(argv, cwd) {
  const { command, opts } = parseArgs(argv);
  if (command === "check") return check(cwd);
  if (command === "create") return create(cwd, opts);
  return { errors: [finding("worktree.usage", "tools/repo/worktree.mjs", 0, "Aufruf: create --story <id> [--name <kurzname>] [--type <typ>] | check")] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = main(process.argv.slice(2), process.cwd());
  for (const line of result.lines ?? []) console.log(line);
  for (const f of result.errors) console.error(format(f));
  process.exit(result.errors.length ? 1 : 0);
}
