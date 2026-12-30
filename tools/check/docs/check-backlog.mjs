// EP-21: jede Katalogzeile hat genau ein Issue mit unverändertem Wortlaut.
// docs.backlog_missing, docs.backlog_duplicate, docs.backlog_drift, docs.backlog_orphan.
// Auf `main` und beim direkten Aufruf zählt der ganze Katalog. In `run-all.mjs` prüft ein Branch nur die Zeilen, die er selbst
// ändert: Sonst macht ein neues Issue jeden fremden PR rot, bis seine Zeile auf `main` steht.
// Braucht die GitHub-CLI `gh` mit Zugriff auf das Repo. Issues mit Label `prozess` sind ausgenommen.
import { execFileSync } from "node:child_process";
import { CATALOG, CATALOG_DIR, ID_PATTERN, catalogOf, finding, readMarkdown, runIfMain } from "./lib.mjs";

const TITLE_ID = new RegExp(`^(${ID_PATTERN})\\b`);
const norm = (s) => s.replace(/\r/g, "").replace(/\s+/g, " ").trim();

export function section(body, name) {
  const m = new RegExp(`^### ${name}\\s*\\n([\\s\\S]*?)(?=^### |^---\\s*$|(?![\\s\\S]))`, "m").exec(body.replace(/\r/g, ""));
  return m ? norm(m[1]) : "";
}

function compare(row, issue) {
  const [, , , anf, kri] = row.cells;
  const out = [];
  if (section(issue.body ?? "", "Anforderung") !== norm(anf)) out.push("Anforderung");
  if (section(issue.body ?? "", "Akzeptanzkriterium") !== norm(kri)) out.push("Akzeptanzkriterium");
  return out.length ? [finding("docs.backlog_drift", row.id, 0, `#${issue.number}: ${out.join(" und ")} weicht vom Katalog ab`)] : [];
}

// Issues ohne Label `prozess`, gruppiert nach der ID im Titel.
function issuesById(issues) {
  const byId = new Map();
  for (const i of issues.filter((x) => !x.labels.includes("prozess"))) {
    const id = TITLE_ID.exec(i.title)?.[1];
    if (id) byId.set(id, [...(byId.get(id) ?? []), i]);
  }
  return byId;
}

function rowProblems(row, found) {
  if (!found.length) return [finding("docs.backlog_missing", row.id, 0, "kein Issue")];
  if (found.length > 1) return [finding("docs.backlog_duplicate", row.id, 0, `Issues ${found.map((i) => `#${i.number}`).join(", ")}`)];
  return compare(row, found[0]);
}

const active = (rows) => rows.filter((r) => !r.struck);

/** IDs, die der Branch hinzufügt, ändert oder entfernt. `before`: Katalog am Abzweig von `main` */
export function changedIds(rows, before) {
  const texts = (list) => new Map(active(list).map((r) => [r.id, norm(r.cells.join("|"))]));
  const now = texts(rows), then = texts(before);
  return new Set([...now.keys(), ...then.keys()].filter((id) => now.get(id) !== then.get(id)));
}

/** Mit `before` nur, was der Branch selbst ändert, ohne der ganze Katalog */
export function findBacklogProblems(rows, issues, before) {
  const byId = issuesById(issues), own = before && changedIds(rows, before), counts = (id) => !own || own.has(id);
  const catalog = new Set(active(rows).map((r) => r.id));
  const problems = active(rows).filter((r) => counts(r.id)).flatMap((row) => rowProblems(row, byId.get(row.id) ?? []));
  for (const [id, list] of byId)
    if (!catalog.has(id) && counts(id)) problems.push(finding("docs.backlog_orphan", id, 0, `#${list[0].number} steht nicht im Katalog`));
  return problems;
}

export function fetchIssues(root) {
  const jq = ".[] | select(.pull_request | not) | {number, title, body, labels: [.labels[].name]}";
  const out = execFileSync("gh", ["api", "--paginate", "repos/{owner}/{repo}/issues?state=all&per_page=100", "--jq", jq], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
  return out.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

const git = (root, ...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] });

/** Commit, an dem der Branch von `main` abzweigt. `undefined` in der CI außerhalb von Pull Requests und lokal auf `main` */
function branchPoint(root, env, run) {
  if (env.CI && !env.GITHUB_BASE_REF) return undefined;
  const base = run(root, "merge-base", "HEAD", `origin/${env.GITHUB_BASE_REF || "main"}`).trim();
  return !env.CI && base === run(root, "rev-parse", "HEAD").trim() ? undefined : base;
}

/** Der Katalog am Abzweig. `undefined` heißt: ganz prüfen, auch wenn der Stand nicht lesbar oder leer ist. */
export function catalogBefore(root, { env = process.env, run = git } = {}) {
  try {
    const base = branchPoint(root, env, run);
    if (!base) return undefined;
    const names = run(root, "ls-tree", "-r", "--name-only", base, "--", CATALOG, CATALOG_DIR).split("\n").filter(Boolean);
    const rows = catalogOf(Object.fromEntries(names.map((f) => [f, run(root, "show", `${base}:${f}`)])));
    return rows.length > 0 ? rows : undefined;
  } catch { return undefined; }
}

export function check(root, { load = fetchIssues, files = readMarkdown, before = catalogBefore } = {}) {
  let issues;
  try { issues = load(root); } catch (e) { return [finding("docs.backlog_unavailable", "gh", 0, `Issues nicht lesbar: ${String(e.message).split("\n")[0]}`)]; }
  return findBacklogProblems(catalogOf(files(root)), issues, before(root));
}
runIfMain(import.meta.url, (root) => check(root, { before: () => undefined }));
