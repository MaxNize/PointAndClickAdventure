// EP-07: jede fertige Story hat mindestens einen Test mit ihrer ID im Namen.
// trace.test_missing, trace.unavailable.
// „Fertig“: Repo-Issue geschlossen, Grund nicht „not planned“ oder „duplicate“, Story-ID am Titelanfang.
// Issues mit Label `prozess` und Issues ohne ID im Titel zählen nicht (wie in EP-21).
// Tests: `test("<ID>: …")` oder `it(…)` in versionierten `*.test.mjs`, `*.test.ts` und `e2e/**/*.spec.ts`.
// Mehrere IDs im Namen: `test("EP-03, EP-04: …")` oder `test("NF-W-02/04/05: …")`. Die IDs stehen
// ganz am Anfang des Namens, danach folgt „:“ oder ein Leerzeichen.
// `test.skip`, `test.fixme` und auskommentierte Tests zählen nicht.
// Braucht die GitHub-CLI `gh` mit Lesezugriff auf die Issues des Repos (in der CI `GH_TOKEN`).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ID_PATTERN, finding, runIfMain, trackedFiles } from "./lib.mjs";

const TITLE_ID = new RegExp(`^(${ID_PATTERN})(?![\\w-])`);
const ONE_ID = `(?:${ID_PATTERN})(?:/\\d{2})*`;
const NAME_START = new RegExp(`^${ONE_ID}(?:,\\s*${ONE_ID})*(?![\\w-])`);
const NAME_IDS = new RegExp(`(${ID_PATTERN})((?:/\\d{2})*)`, "g");
const TEST_CALL = /^[ \t]*(?:test|it)\(\s*(["'`])((?:\\.|(?!\1).)*)\1/gm;
const NOT_DONE = new Set(["not_planned", "duplicate"]);
export const isTestFile = (f) => /\.test\.(mjs|ts)$/.test(f) || /^e2e\/.+\.spec\.ts$/.test(f);

// Alle IDs im Kopf eines Testnamens, „NF-W-02/04“ ergibt NF-W-02 und NF-W-04.
export function idsInName(name) {
  const head = NAME_START.exec(name)?.[0] ?? "";
  return [...head.matchAll(NAME_IDS)].flatMap(([, id, more]) => [id, ...more.split("/").filter(Boolean).map((n) => `${id.slice(0, -2)}${n}`)]);
}

export function testNames(source) {
  return [...source.matchAll(TEST_CALL)].map((m) => m[2]);
}

// IDs, die mindestens ein Test im Namen trägt.
export function coveredIds(sources) {
  return new Set(sources.flatMap((s) => testNames(s).flatMap(idsInName)));
}

// Fertige Stories: erstes Issue je ID gewinnt nicht, jedes zählt (Dubletten meldet EP-21).
export function doneStories(issues) {
  return issues
    .filter((i) => i.state === "closed" && !NOT_DONE.has(i.stateReason) && !i.labels.includes("prozess"))
    .flatMap((i) => (TITLE_ID.exec(i.title) ? [{ id: TITLE_ID.exec(i.title)[1], number: i.number }] : []))
    .sort((a, b) => a.number - b.number);
}

export function findUntested(issues, sources) {
  const covered = coveredIds(sources);
  return doneStories(issues)
    .filter((s) => !covered.has(s.id))
    .map((s) => finding("trace.test_missing", s.id, 0, `#${s.number} ist geschlossen, aber kein Test trägt „${s.id}:“ im Namen`));
}

export function fetchIssues(root) {
  const jq = ".[] | select(.pull_request | not) | {number, title, state, stateReason: .state_reason, labels: [.labels[].name]}";
  const out = execFileSync("gh", ["api", "--paginate", "repos/{owner}/{repo}/issues?state=closed&per_page=100", "--jq", jq], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
  return out.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

const readSources = (root) => trackedFiles(root).filter(isTestFile).map((f) => fs.readFileSync(path.join(root, f), "utf8"));

export function check(root, { load = fetchIssues, sources = readSources } = {}) {
  let issues;
  try { issues = load(root); } catch (e) { return [finding("trace.unavailable", "gh", 0, `Issues nicht lesbar: ${String(e.message).split("\n")[0]}`)]; }
  return findUntested(issues, sources(root));
}
runIfMain(import.meta.url, check);
