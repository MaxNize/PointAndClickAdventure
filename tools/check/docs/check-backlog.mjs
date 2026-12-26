// EP-21: jede Katalogzeile hat genau ein Issue mit unverändertem Wortlaut.
// docs.backlog_missing, docs.backlog_duplicate, docs.backlog_drift, docs.backlog_orphan.
// Braucht die GitHub-CLI `gh` mit Zugriff auf das Repo. Issues mit Label `prozess` sind ausgenommen.
import { execFileSync } from "node:child_process";
import { ID_PATTERN, catalogOf, finding, readMarkdown, runIfMain } from "./lib.mjs";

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

export function findBacklogProblems(rows, issues) {
  const byId = issuesById(issues);
  const active = rows.filter((r) => !r.struck);
  const catalog = new Set(active.map((r) => r.id));
  const problems = active.flatMap((row) => rowProblems(row, byId.get(row.id) ?? []));
  for (const [id, list] of byId)
    if (!catalog.has(id)) problems.push(finding("docs.backlog_orphan", id, 0, `#${list[0].number} steht nicht im Katalog`));
  return problems;
}

export function fetchIssues(root) {
  const jq = ".[] | select(.pull_request | not) | {number, title, body, labels: [.labels[].name]}";
  const out = execFileSync("gh", ["api", "--paginate", "repos/{owner}/{repo}/issues?state=all&per_page=100", "--jq", jq], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
  return out.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

export function check(root, { load = fetchIssues, files = readMarkdown } = {}) {
  let issues;
  try { issues = load(root); } catch (e) { return [finding("docs.backlog_unavailable", "gh", 0, `Issues nicht lesbar: ${String(e.message).split("\n")[0]}`)]; }
  return findBacklogProblems(catalogOf(files(root)), issues);
}
runIfMain(import.meta.url, check);
