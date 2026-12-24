// Prüft .github/CODEOWNERS ohne Netz (EP-11): Jede Gate-Datei gehört den Architekten.
// Gate-Bereiche sind der Repo-Root (nur Dateien), .github/, .githooks/, .claude/ und tools/. Jede
// versionierte Datei dort gehört laut CODEOWNERS den Architekten oder steht ausdrücklich in NOT_GATES.
// Eine neue Datei ohne Entscheidung macht den Test rot. src/, docs/, e2e/ und content/ enthalten keine
// Gates; Zeilen für andere Eigentümer dort (z. B. Creative für content/) prüft der Test nicht.
// Ob GitHub die Datei fehlerfrei liest, zeigt `gh api "repos/<owner>/<repo>/codeowners/errors?ref=<branch>"`.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trackedFiles } from "../check/docs/lib.mjs";
import { steps } from "../ci/run-ci.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Architekten laut PR-03 (docs/voranalyse/01-stakeholder-und-rollen.md): Lars, Benedict.
const ARCHITECTS = ["@BenedictGlatz", "@lbolender"];

// Dateien in Gate-Bereichen, die bewusst keine Gates sind (Muster wie in CODEOWNERS).
const NOT_GATES = [
  "/.gitignore", "/.gitattributes", "/.editorconfig", "/.nvmrc", "/README.md", "/LICENSE",
  "/index.html", "/package.json", "/package-lock.json", "/tsconfig*.json", "/vite.config.*",
  "/.github/ISSUE_TEMPLATE/", "/.github/pull_request_template.md", "/.github/CONTRIBUTING.md",
  "/tools/content/", "/tools/dev/", "/tools/project/", "/tools/scaffold/", "/.claude/skills/",
];

// Gate-Dateien aus AGENTS.md und gates.md, die immer erfasst sein müssen, auch wenn es sie noch nicht gibt.
const REQUIRED = [
  ".github/workflows/ci.yml", ".github/rulesets/main.json", ".github/CODEOWNERS",
  ".githooks/pre-push", ".githooks/pre-push.d/10-sprint-zuordnung", ".githooks/commit-msg",
  ".githooks/pre-commit.d/10-beispiel", "tools/hooks/commit-msg.mjs", "Makefile", "AGENTS.md", "CLAUDE.md",
  "eslint.config.mjs", "playwright.config.ts", "commitlint.config.mjs",
  "tools/ci/run-ci.mjs", "tools/lint/lint.mjs", "tools/lint/ausnahmen.json",
  "engine3d/tools/check/run.mjs", "engine3d/eslint.config.js", "engine3d/.gitattributes", "tools/check/docs/run-all.mjs",
  "tools/check/docs/limits.json", "tools/check/docs/counts.config.json",
  "tools/check/docs/ids.baseline.json", "tools/check/docs/root-allowlist.json",
  "tools/repo/ruleset.test.mjs", "tools/repo/codeowners.test.mjs",
];

// Nur diese Teilmenge der CODEOWNERS-Syntax: verankert mit `/`, Verzeichnis mit `/` am Ende,
// `*` höchstens im letzten Abschnitt. Alles andere würde der Matcher hier falsch auswerten.
const SUPPORTED = /^\/(?:[\w.-]+\/)*[\w.-]*\*?[\w.-]*$/;

function parseRules(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((line) => {
    const [pattern, ...owners] = line.split(/\s+/);
    return { line, pattern, owners };
  });
}

function matches(pattern, file) {
  if (pattern.endsWith("/")) return file.startsWith(pattern.slice(1));
  const glob = pattern.slice(1).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*");
  return new RegExp(`^${glob}(?:/.*)?$`).test(file);
}

// Wie GitHub: Die letzte passende Zeile bestimmt die Eigentümer.
function ownersOf(rules, file) {
  const hit = rules.filter((r) => matches(r.pattern, file)).at(-1);
  return hit ? [...hit.owners].sort() : null;
}

const inGateArea = (f) => !f.includes("/") || /^(\.github|\.githooks|\.claude|tools)\//.test(f);
const sameOwners = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const rules = parseRules(fs.readFileSync(path.join(root, ".github/CODEOWNERS"), "utf8"));
const files = trackedFiles(root);

test("EP-11: CODEOWNERS nutzt nur Muster, die der Test sicher auswertet", () => {
  assert.ok(rules.length > 0, "CODEOWNERS ist leer");
  for (const r of [...rules, ...NOT_GATES.map((pattern) => ({ pattern, line: pattern }))]) {
    assert.match(r.pattern, SUPPORTED, `Muster nicht unterstützt: ${r.line}`);
  }
});

test("EP-11: CODEOWNERS deckt CI, Hooks, Lint- und Test-Konfiguration, Schwellenwerte und Agentenregeln ab", () => {
  for (const f of REQUIRED) assert.deepEqual(ownersOf(rules, f), ARCHITECTS, `nicht erfasst: ${f}`);
});

test("EP-11: jede Datei, die der Gate-Lauf als Prüfung nennt, gehört den Architekten", () => {
  const gateFiles = steps(root).filter((s) => s.id !== "Test").map((s) => s.file);
  assert.ok(gateFiles.length >= 4, "Schrittliste von make ci nicht gefunden");
  for (const f of gateFiles) {
    const probe = fs.statSync(path.join(root, f)).isDirectory() ? `${f}/neu` : f;
    assert.deepEqual(ownersOf(rules, probe), ARCHITECTS, `nicht erfasst: ${f}`);
  }
});

test("EP-11: jede versionierte Datei in Gate-Bereichen gehört den Architekten oder ist ausdrücklich kein Gate", () => {
  const unclassified = [];
  const both = [];
  for (const f of files.filter(inGateArea)) {
    const gate = sameOwners(ownersOf(rules, f), ARCHITECTS);
    const notGate = NOT_GATES.some((p) => matches(p, f));
    if (gate && notGate) both.push(f);
    if (!gate && !notGate) unclassified.push(f);
  }
  assert.deepEqual(unclassified, [], "Datei ohne Architekten als Eigentümer: in .github/CODEOWNERS eintragen oder in NOT_GATES begründen");
  assert.deepEqual(both, [], "Datei gehört laut CODEOWNERS den Architekten und steht in NOT_GATES");
});
