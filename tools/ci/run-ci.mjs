// Gate-Lauf (EP-01): führt alle Prüfungen der Reihe nach aus und bricht beim ersten Fehler ab.
// Aufruf über `make ci`, lokal und in der CI gleich. Neue Gates kommen als Eintrag in `steps()` dazu.
// Ein Fehler steht als `<regel> <datei> <meldung>` auf stderr, Exit-Code ungleich 0.
// `--steps <datei.json>` ersetzt die Schrittliste, nur für die Tests in run-ci.test.mjs.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { finding, format, repoRoot, trackedFiles } from "../check/docs/lib.mjs";

const NODE = process.execPath;

// Ein Schritt: `id` (Story oder Gate), `rule` (Fehlercode), `file` (geprüfte Datei),
// `cmd` (Programm und Argumente), optional `expect` (erwartete Ausgabe) und `hint`.
// `optional: true` heißt: Fehlt das Programm `cmd[0]` (Probe: `cmd[0] ...probe`), wird der Schritt lokal
// sichtbar übersprungen (`story` und `install` stehen in der Meldung). In der CI (Umgebungsvariable `CI`) ist er Pflicht.
export function steps(root) {
  const tests = trackedFiles(root).filter((f) => f.endsWith(".test.mjs")).sort();
  return [
    {
      id: "EP-24 Hooks", rule: "ci.hooks_missing", file: ".githooks",
      cmd: ["git", "config", "core.hooksPath"], expect: ".githooks", hint: "`make setup` ausführen",
    },
    {
      id: "NF-W-02/04/05 Lint", rule: "ci.lint_failed", file: "eslint.config.mjs",
      cmd: [NODE, "tools/lint/lint.mjs"],
    },
    ...tests.map((file) => ({ id: "Test", rule: "ci.test_failed", file, cmd: [NODE, "--test", file] })),
    {
      id: "EP-17 bis EP-23 Doku-Gates", rule: "ci.step_failed", file: "tools/check/docs/run-all.mjs",
      cmd: [NODE, "tools/check/docs/run-all.mjs"],
    },
    {
      id: "NF-V-01 Inhalte", rule: "ci.content_invalid", file: "tools/ci/validate-content.mjs",
      cmd: [NODE, "tools/ci/validate-content.mjs"], hint: "Fundliste oben, Einzelaufruf `npm run validate:demo`",
    },
    {
      id: "EP-09 Secrets", story: "EP-09", rule: "ci.secrets_found", file: ".gitleaks.toml",
      cmd: ["gitleaks", "git", "--no-banner", "--verbose", "--redact", "--config", ".gitleaks.toml", "--log-opts=--all", "."],
      optional: true, probe: ["version"], install: "Installieren: docs/architektur/gates.md#secret-scan-ep-09",
      hint: "Bei Fund: Secret widerrufen, nicht allowlisten. Fehlt gitleaks: siehe docs/architektur/gates.md#secret-scan-ep-09",
    },
    {
      id: "E2E-Tests", rule: "ci.e2e_failed", file: "playwright.config.ts",
      cmd: [NODE, "node_modules/@playwright/test/cli.js", "test"], hint: "Browser fehlt? `make setup` ausführen",
    },
  ];
}

function exec(step, cwd) {
  const capture = step.expect !== undefined;
  const r = spawnSync(step.cmd[0], step.cmd.slice(1), {
    cwd, encoding: "utf8", stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  });
  return { status: r.error ? null : r.status, stdout: r.stdout ?? "", error: r.error };
}

// Grund, warum ein Schritt fehlgeschlagen ist, oder null, wenn er grün ist.
function failureReason(step, r) {
  if (r.error) return `nicht startbar (${r.error.code ?? r.error.message})`;
  const got = r.status === 0 ? r.stdout.trim() : "";
  if (step.expect !== undefined && got !== step.expect) return `erwartet „${step.expect}“, gefunden „${got || "nicht gesetzt"}“`;
  return r.status !== 0 ? `Exit-Code ${r.status}` : null;
}

// Gibt den Fehler aus und liefert den Exit-Code: den des Schritts, sonst 1.
function reportFailure(step, r, reason) {
  const hint = step.hint ? `. ${step.hint}` : "";
  console.error(format(finding(step.rule, step.file, 0, `${step.id}: ${reason}${hint}`)));
  console.error(`make ci: Abbruch bei ${step.id} (${step.file}).`);
  return Number.isInteger(r.status) && r.status !== 0 && step.expect === undefined ? r.status : 1;
}

// Ist das Programm eines optionalen Schritts installiert? Nur ein Startfehler gilt als „fehlt“.
function installed(step, cwd) {
  return !spawnSync(step.cmd[0], step.probe ?? ["--version"], { cwd, stdio: "ignore" }).error;
}

// Sichtbare Meldung für einen übersprungenen Schritt, nie stilles Grün.
function reportSkip(step) {
  const wo = `${step.story ?? step.id} übersprungen: ${step.cmd[0]} fehlt (lokal; in der CI ist der Schritt Pflicht).`;
  console.log(step.install ? `${wo} ${step.install}` : wo);
}

// Nur ein optionaler Schritt, nur lokal, nur wenn das Programm fehlt.
function skippable(step, ci, isInstalled) {
  return Boolean(step.optional) && !ci && !isInstalled();
}

function summary(total, skipped) {
  return skipped ? `${total - skipped} von ${total} Schritten ok, ${skipped} übersprungen` : `alle ${total} Schritte ok`;
}

// Führt die Schritte aus und gibt den Exit-Code zurück: 0, wenn alle grün sind.
// Optionale Schritte ohne Programm überspringt es nur lokal (`ci` false), sichtbar und gezählt.
export function runSteps(list, options = {}) {
  const { cwd = repoRoot(), run = exec, ci = Boolean(process.env.CI), has = installed } = options;
  let skipped = 0;
  for (const step of list) {
    if (skippable(step, ci, () => has(step, cwd))) {
      reportSkip(step);
      skipped++;
      continue;
    }
    const r = run(step, cwd);
    const reason = failureReason(step, r);
    if (reason) return reportFailure(step, r, reason);
    console.log(`${step.id} ${step.file}: ok`);
  }
  console.log(`make ci: ${summary(list.length, skipped)}.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf("--steps");
  const list = i > 0 ? JSON.parse(fs.readFileSync(process.argv[i + 1], "utf8")) : steps(repoRoot());
  process.exit(runSteps(list));
}
