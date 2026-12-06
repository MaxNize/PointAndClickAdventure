// Prüft das versionierte Ruleset für `main` (.github/rulesets/main.json), ohne Netz.
// Ob GitHub es wirklich anwendet, zeigt `gh api repos/<owner>/<repo>/rules/branches/main`.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ruleset = JSON.parse(fs.readFileSync(path.join(root, ".github/rulesets/main.json"), "utf8"));
const rule = (type) => ruleset.rules.find((r) => r.type === type);
const ciWorkflow = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8").replace(/\r\n/g, "\n");

// App-ID von GitHub Actions. Ein Status gleichen Namens aus einer anderen Quelle erfüllt den Check nicht.
const GITHUB_ACTIONS_APP_ID = 15368;

test("EP-03: Ruleset erzwingt den Weg über einen PR, verlangt aber kein Approval", () => {
  assert.equal(ruleset.target, "branch");
  assert.equal(ruleset.enforcement, "active");
  assert.ok(ruleset.conditions.ref_name.include.includes("~DEFAULT_BRANCH"));
  assert.deepEqual(ruleset.conditions.ref_name.exclude, []);
  const pr = rule("pull_request");
  assert.ok(pr, "Regel pull_request fehlt");
  assert.equal(pr.parameters.required_approving_review_count, 0);
});

test("EP-03: eine Freigabe ist freiwillig, auch nach einem neuen Push", () => {
  const { parameters } = rule("pull_request");
  assert.equal(parameters.require_last_push_approval, false);
  assert.equal(parameters.require_code_owner_review, false);
});

test("EP-04: Ruleset lehnt Force-Pushes auf main ab", () => {
  assert.ok(rule("non_fast_forward"), "Regel non_fast_forward fehlt");
});

test("EP-03, EP-04: niemand darf das Ruleset umgehen", () => {
  assert.deepEqual(ruleset.bypass_actors, []);
});

test("EP-02: Merge in main nur bei grünem Pflicht-Check ci-status aus GitHub Actions", () => {
  const checks = rule("required_status_checks");
  assert.ok(checks, "Regel required_status_checks fehlt");
  assert.deepEqual(checks.parameters.required_status_checks, [
    { context: "ci-status", integration_id: GITHUB_ACTIONS_APP_ID },
  ]);
  assert.equal(checks.parameters.do_not_enforce_on_create, false);
  // Bewusst false, weil viele PRs parallel laufen: docs/entscheidungen.md, 2026-11-29.
  assert.equal(checks.parameters.strict_required_status_checks_policy, false);
});

test("EP-02: Job ci-status in ci.yml läuft für jeden PR auf main und behält seinen Namen", () => {
  const job = ciWorkflow.match(/^ {2}ci-status:\n((?: {4}.*\n|\n)*)/m);
  assert.ok(job, "Job ci-status fehlt in .github/workflows/ci.yml");
  assert.doesNotMatch(job[1], /^ {4}(name|strategy):/m, "name oder Matrix ändert den Namen des Checks");
  assert.match(ciWorkflow, /^ {2}pull_request:\n {4}branches: \[main\]$/m);
  assert.doesNotMatch(ciWorkflow, /^\s*(paths|paths-ignore):/m, "Pfadfilter: Pflicht-Check bliebe bei manchen PRs aus");
});

test("EP-11: CODEOWNERS ordnet Gate-Dateien zu, das Ruleset macht die Freigabe eines Code-Owners nicht zur Pflicht", () => {
  assert.equal(rule("pull_request").parameters.require_code_owner_review, false);
  assert.equal(rule("pull_request").parameters.required_approving_review_count, 0);
});
