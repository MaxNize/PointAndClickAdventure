// Mit und ohne Zwischenspeicher muss dasselbe herauskommen, auch wenn der Fehler schon beim vorigen Lauf da war.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ESLint } from "eslint";
import { builtinRules } from "eslint/use-at-your-own-risk";
import { ROOT } from "../lib/alias.mjs";
import { cacheFile, lintCacheName } from "./cache.mjs";
import eslint from "./steps/eslint.mjs";
import tsc from "./steps/tsc.mjs";

async function inProject(files, run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "zwischenspeicher-")), put = (name, text) => fs.writeFileSync(path.join(root, name), text);
  for (const [name, text] of Object.entries(files)) put(name, text);
  try { await run(root, put); } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
/** Meldungen mit Zwischenspeicher, verglichen mit einem Lauf ohne */
const both = async (step, root) => { const [cached, full] = [await step.run({ root, env: {} }), await step.run({ root, env: { CI: "true" } })]; assert.deepEqual(cached, full); return cached.errors.join("\n"); };

test("FA-E-32: tsc findet mit Zwischenspeicher dieselben Fehler, auch in einer Datei, die nur von der geänderten abhängt", () =>
  inProject({ "tsconfig.json": '{ "compilerOptions": { "strict": true, "noEmit": true, "module": "ESNext", "moduleResolution": "bundler", "allowImportingTsExtensions": true, "types": [] }, "include": ["*.ts"] }', "a.ts": "export const a: number = 1;", "b.ts": 'import { a } from "./a.ts"; export const b: number = a;' }, async (root, put) => {
    assert.equal(await both(tsc, root), "");
    put("a.ts", 'export const a: string = "1";');
    for (let i = 0; i < 2; i++) assert.match(await both(tsc, root), /b\.ts[^]*TS2322/);
    put("a.ts", "export const a: number = 2;");
    assert.equal(await both(tsc, root), "");
  }));

test("FA-E-32: ESLint findet mit Zwischenspeicher dieselben Fehler, auch nach einer Änderung der Regeln", () =>
  inProject({ "eslint.config.js": 'export default [{ rules: { eqeqeq: "error" } }];', "package.json": '{ "type": "module" }', "a.js": "export const a = 1 === 1;" }, async (root, put) => {
    assert.equal(await both(eslint, root), "");
    put("a.js", "export const a = 1 == 1;");
    for (let i = 0; i < 2; i++) assert.match(await both(eslint, root), /eqeqeq/);
    put("eslint.config.js", "export default [{ rules: {} }];");
    assert.equal(await both(eslint, root), "");
    put("eslint.config.js", 'export default [{ rules: { "no-restricted-exports": ["error", { restrictedNamedExports: ["a"] }] } }];');
    assert.match(await both(eslint, root), /no-restricted-exports/);
  }));

test("FA-E-32: keine Regel der 3D-Engine schaut über Dateigrenzen, sonst bliebe ein Fehler im Zwischenspeicher unbemerkt", async () => {
  const lint = new ESLint({ cwd: ROOT }), plugins = new Map(), own = new Set();
  for (const file of ["src/main.tsx", "assets-src/uhr/index.ts", "tools/check/run.mjs", "vite.config.ts"]) {
    const config = await lint.calculateConfigForFile(path.join(ROOT, file)), options = config.languageOptions.parserOptions ?? {};
    assert.ok(!options.project && !options.projectService && !options.programs, file);
    for (const [name, plugin] of Object.entries(config.plugins ?? {})) plugins.set(name, plugin);
    for (const [name, [level]] of Object.entries(config.rules)) if (level) own.add(name);
  }
  assert.ok(own.size > 20);
  // Ein neues Plugin kann über Dateigrenzen schauen, ohne Typen zu brauchen (`import/no-cycle`). Erst nachsehen, dann hier eintragen.
  assert.deepEqual([...plugins.keys()].filter((name) => name !== "@").sort(), ["@typescript-eslint", "react-hooks"]);
  const ruleOf = (name) => { const cut = name.lastIndexOf("/"); return cut < 0 ? builtinRules.get(name) : plugins.get(name.slice(0, cut))?.rules[name.slice(cut + 1)]; };
  assert.deepEqual([...own].filter((name) => !ruleOf(name) || ruleOf(name).meta?.docs?.requiresTypeChecking), []);
});

test("FA-E-32: eine andere Fassung von ESLint, seinen Regeln oder TypeScript beginnt einen neuen Zwischenspeicher, in der CI gibt es keinen", () => {
  const names = ["eslint", "typescript-eslint", "eslint-plugin-react-hooks", "typescript"], name = (changed) => lintCacheName(ROOT, (n) => (n === changed ? "neu" : "alt"));
  assert.equal(new Set([name(), ...names.map(name)]).size, names.length + 1);
  for (const env of [{ CI: "true" }, { ENGINE3D_STORE: "aus" }]) assert.equal(cacheFile(ROOT, "x", env), undefined);
});
