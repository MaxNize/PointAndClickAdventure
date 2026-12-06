// Tests für EP-09 (Secret-Scan mit gitleaks über die gesamte History).
// Das Fake-Secret entsteht erst zur Laufzeit, damit der Scan dieses Repos die Testdatei nicht meldet.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { steps } from "./run-ci.mjs";
import { repoRoot } from "../check/docs/lib.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNNER = path.join(HERE, "run-ci.mjs");
const ROOT = repoRoot();
const NODE = process.execPath;
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const gitleaksInstalled = !spawnSync("gitleaks", ["version"], { stdio: "ignore" }).error;

function runSteps(list, env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-ci-ep09-"));
  const file = path.join(dir, "steps.json");
  fs.writeFileSync(file, JSON.stringify(list));
  return spawnSync(NODE, [RUNNER, "--steps", file], { encoding: "utf8", env: { ...process.env, ...env } });
}

const fehlt = { id: "EP-09 Secrets", story: "EP-09", rule: "ci.secrets_found", file: ".gitleaks.toml", cmd: ["gitleaks-gibt-es-nicht-ep09"], optional: true, probe: ["version"], install: "Installieren: siehe Doku" };

test("EP-09: Schrittliste scannt die gesamte History mit .gitleaks.toml und redigiert Funde", () => {
  const s = steps(ROOT).find((x) => x.rule === "ci.secrets_found");
  assert.ok(s, "gitleaks-Schritt fehlt");
  assert.equal(s.cmd[0], "gitleaks");
  assert.equal(s.optional, true);
  for (const arg of ["git", "--verbose", "--redact", "--log-opts=--all", ".gitleaks.toml"]) assert.ok(s.cmd.includes(arg), `Argument fehlt: ${arg}`);
});

test("EP-09: fehlendes gitleaks wird lokal sichtbar übersprungen und gezählt, kein stilles Grün", () => {
  const r = runSteps([fehlt], { CI: "" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^EP-09 übersprungen: gitleaks-gibt-es-nicht-ep09 fehlt/m);
  assert.match(r.stdout, /1 übersprungen/);
  assert.doesNotMatch(r.stdout, /alle \d+ Schritte ok/);
});

test("EP-09: fehlendes gitleaks ist in der CI ein Fehler", () => {
  const r = runSteps([fehlt], { CI: "true" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^ci\.secrets_found \.gitleaks\.toml EP-09 Secrets: nicht startbar/m);
});

test("EP-09: .gitleaks.toml erweitert die Default-Regeln und hat keine Pfad-Allowlist", () => {
  const toml = read(".gitleaks.toml");
  assert.match(toml, /^useDefault = true$/m);
  assert.doesNotMatch(toml, /^\s*paths\s*=/m, "Allowlist nach Pfad ist verboten, Ausnahmen nur einzeln begründet");
});

test("EP-09: gitleaks läuft im Job ci-status über die ganze History, mit gepinnter Version und Prüfsumme", () => {
  const yml = read(".github/workflows/ci.yml").replaceAll("\r\n", "\n");
  const job = yml.slice(yml.indexOf("\n  ci-status:"));
  assert.ok(yml.includes("\n  ci-status:"), "Job ci-status fehlt");
  assert.match(job, /fetch-depth: 0/, "checkout ohne fetch-depth: 0");
  assert.match(job, /is-shallow-repository/);
  assert.match(job, /GITLEAKS_VERSION: \d+\.\d+\.\d+/);
  assert.match(job, /GITLEAKS_SHA256: [0-9a-f]{64}/);
  assert.match(job, /sha256sum --check/);
  assert.ok(job.indexOf("fetch-depth: 0") < job.indexOf("GITLEAKS_VERSION"), "History muss vor gitleaks geholt werden");
  assert.ok(job.indexOf("GITLEAKS_VERSION") < job.indexOf("run: make ci"), "gitleaks muss vor `make ci` installiert werden");
  assert.ok(fs.existsSync(path.join(ROOT, ".gitleaks.toml")), ".gitleaks.toml fehlt");
});

test("EP-09: gitleaks findet ein Secret in der History und meldet es ohne Wert", { skip: !gitleaksInstalled && "gitleaks fehlt (lokal übersprungen, in der CI Pflicht)" }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ep09-repo-"));
  const secret = `ghp_${crypto.randomBytes(27).toString("base64url").replace(/[^0-9a-zA-Z]/g, "a").slice(0, 36)}`;
  const git = (...a) => spawnSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.org", "-c", "commit.gpgsign=false", ...a], { encoding: "utf8" });
  git("init", "-q");
  fs.writeFileSync(path.join(dir, "config.txt"), `token = "${secret}"\n`);
  git("add", ".");
  git("commit", "-q", "-m", "test: fake");
  fs.writeFileSync(path.join(dir, "config.txt"), "token = entfernt\n");
  git("commit", "-q", "-am", "test: entfernt");
  const cmd = steps(ROOT).find((x) => x.rule === "ci.secrets_found").cmd;
  const args = cmd.slice(1).map((a) => (a === ".gitleaks.toml" ? path.join(ROOT, ".gitleaks.toml") : a));
  const r = spawnSync(cmd[0], args, { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 1, "Secret nur in älterem Commit muss gefunden werden: " + r.stderr);
  const out = r.stdout + r.stderr;
  assert.match(out, /File:\s+config\.txt/, "Fund muss die Datei nennen");
  assert.match(out, /RuleID:\s+github-pat/, "Fund muss die Regel nennen");
  assert.match(out, /Commit:\s+[0-9a-f]{40}/, "Fund muss den Commit nennen");
  assert.doesNotMatch(out, new RegExp(secret), "der Wert darf nicht in der Ausgabe stehen");
});
