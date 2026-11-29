// Code-Gates NF-W-02, NF-W-04, NF-W-05: prüft alle Code-Dateien mit ESLint (Regeln in eslint.config.mjs).
// Die Dateiliste kommt aus Git: versionierte und neue Dateien, ohne alles, was .gitignore oder .git/info/exclude
// ausschließt. Exit-Code 0 ohne Befund, sonst 1.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ESLint } from "eslint";
import { repoRoot } from "../check/docs/lib.mjs";

const CODE = /\.(ts|tsx|mjs|js)$/;

/** Filtert eine Git-Dateiliste auf Code-Dateien. Gelöschte, aber noch versionierte Dateien fallen über `exists` raus. */
export const codeFiles = (files, exists = () => true) => files.filter((f) => CODE.test(f) && exists(f));

/** Versionierte und neue Dateien, ohne ignorierte (.gitignore, .git/info/exclude). */
export function lintTargets(root) {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" });
  const files = [...new Set(out.split("\0").filter(Boolean))].sort();
  return codeFiles(files, (f) => fs.existsSync(path.join(root, f)));
}

export async function lint(root) {
  const files = lintTargets(root);
  const eslint = new ESLint({ cwd: root });
  const results = await eslint.lintFiles(files);
  const text = await (await eslint.loadFormatter("stylish")).format(results);
  if (text) console.error(text);
  const findings = results.reduce((n, r) => n + r.errorCount + r.warningCount, 0);
  if (findings === 0) console.log(`NF-W-02/04/05: ${files.length} Dateien ohne Befund.`);
  return findings === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await lint(repoRoot());
}
