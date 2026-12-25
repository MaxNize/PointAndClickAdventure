// Gate-Lauf (EP-01): führt alle Prüfungen der Reihe nach aus und bricht beim ersten Fehler ab.
// Aufruf über `make ci`. Neue Gates kommen als Eintrag in `steps()` dazu.
// Die CI verteilt dieselben Schritte auf mehrere Jobs: `make ci-teil`, also `--teil <teil> [--anteil n/m]` (teile.mjs).
// Ein Fehler steht als `<regel> <datei> <meldung>` auf stderr, Exit-Code ungleich 0.
// `--steps <datei.json>` ersetzt die Schrittliste, nur für die Tests in run-ci.test.mjs.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { finding, format, repoRoot, trackedFiles } from "../check/docs/lib.mjs";
import { stepsOf } from "./teile.mjs";

const NODE = process.execPath;
const isTest = (f) => /\.test\.(mjs|ts)$/.test(f) && !f.startsWith("engine3d/"); // die der 3D-Engine startet engine3d.mjs

const e2e = (teil, args, extra) => ({
  id: "E2E-Tests", teil, rule: "ci.e2e_failed", file: "playwright.config.ts",
  cmd: [NODE, "node_modules/@playwright/test/cli.js", "test", ...args], hint: "Browser fehlt? `make setup` ausführen", ...extra,
});
const engine3d = (teil, name, extra) => ({
  id: `3D-Engine: ${name}`, teil: `engine3d-${teil}`, rule: "ci.engine3d_failed", file: "tools/ci/engine3d.mjs",
  cmd: [NODE, "tools/ci/engine3d.mjs", teil], ...extra,
});

// Ein Schritt: `id` (Story oder Gate), `rule` (Fehlercode), `file` (geprüfte Datei),
// `cmd` (Programm und Argumente), optional `expect` (erwartete Ausgabe) und `hint`.
// `teil` ordnet den Schritt einem Job der CI zu, `anteilig: true` heißt: `--anteil n/m` führt nur einen Teil davon aus.
// `optional: true` heißt: Fehlt das Programm `cmd[0]` (Probe: `cmd[0] ...probe`), wird der Schritt lokal
// sichtbar übersprungen (`story` und `install` stehen in der Meldung). In der CI (Umgebungsvariable `CI`) ist er Pflicht.
export function steps(root) {
  const tests = trackedFiles(root).filter(isTest).sort();
  return [
    {
      id: "EP-24 Hooks", teil: "gates", rule: "ci.hooks_missing", file: ".githooks",
      cmd: ["git", "config", "core.hooksPath"], expect: ".githooks", hint: "`make setup` ausführen",
    },
    {
      id: "NF-W-02/04/05 Lint", teil: "gates", rule: "ci.lint_failed", file: "eslint.config.mjs",
      cmd: [NODE, "tools/lint/lint.mjs"],
    },
    ...tests.map((file) => ({ id: "Test", teil: "gates", rule: "ci.test_failed", file, cmd: [NODE, "--test", file] })),
    {
      id: "EP-17 bis EP-23 Doku-Gates", teil: "gates", rule: "ci.step_failed", file: "tools/check/docs/run-all.mjs",
      cmd: [NODE, "tools/check/docs/run-all.mjs"],
    },
    {
      id: "NF-V-01 Inhalte", teil: "gates", rule: "ci.content_invalid", file: "tools/ci/validate-content.mjs",
      cmd: [NODE, "tools/ci/validate-content.mjs"], hint: "Fundliste oben, Einzelaufruf `npm run validate:demo`",
    },
    {
      id: "EP-09 Secrets", teil: "gates", story: "EP-09", rule: "ci.secrets_found", file: ".gitleaks.toml",
      cmd: ["gitleaks", "git", "--no-banner", "--verbose", "--redact", "--config", ".gitleaks.toml", "--log-opts=--all", "."],
      optional: true, probe: ["version"], install: "Installieren: docs/architektur/gates.md#secret-scan-ep-09",
      hint: "Bei Fund: Secret widerrufen, nicht allowlisten. Fehlt gitleaks: siehe docs/architektur/gates.md#secret-scan-ep-09",
    },
    {
      id: "LFS-Zeiger", teil: "gates", rule: "ci.lfs_failed", file: "tools/ci/lfs-zeiger.mjs",
      cmd: [NODE, "tools/ci/lfs-zeiger.mjs"], hint: "Git LFS einrichten: `git lfs install`",
    },
    engine3d("code", "Typen und Regeln"),
    engine3d("assets", "Assets bauen", { rule: "ci.assets3d_failed", anteilig: true }),
    engine3d("pruefen", "Räume, Assets, Licht"),
    engine3d("tests", "Tests", { anteilig: true }),
    engine3d("figuren", "Figuren", { anteilig: true }),
    // Zwei Schritte: `--shard` teilt nur ein Projekt, von dem kein anderes abhängt.
    e2e("e2e-spiel", ["--project=chromium"], { anteilig: true, anteilOption: "--shard=" }),
    e2e("e2e-inhalt", ["--project=aendert-inhalt", "--no-deps"]),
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
  const option = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
  const file = option("--steps");
  const list = file ? JSON.parse(fs.readFileSync(file, "utf8")) : stepsOf(steps(repoRoot()), option("--teil"), option("--anteil"));
  process.exit(runSteps(list));
}
