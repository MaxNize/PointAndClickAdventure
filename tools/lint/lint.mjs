// Code-Gates NF-W-02, NF-W-04, NF-W-05: prüft alle Code-Dateien mit ESLint (Regeln in eslint.config.mjs).
// Die Dateiliste kommt aus Git: versionierte und neue Dateien, ohne alles, was .gitignore oder .git/info/exclude
// ausschließt. Verstöße gegen NF-W-04 und NF-W-05 aus der Ausnahmeliste zählen nicht (ausnahmen.mjs).
// Exit-Code 0 ohne Befund, sonst 1.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ESLint } from "eslint";
import { finding, format, repoRoot } from "../check/docs/lib.mjs";
import { LISTE, funde, gewachsen, ladeBasis, ladeListe, nachgezogen, schreibe, ungedeckt, veraltet } from "./ausnahmen.mjs";

const CODE = /\.(ts|tsx|mjs|js)$/;

/** Filtert eine Git-Dateiliste auf Code-Dateien. Gelöschte, aber noch versionierte Dateien fallen über `exists` raus. */
export const codeFiles = (files, exists = () => true) => files.filter((f) => CODE.test(f) && exists(f));

/** Versionierte und neue Dateien, ohne ignorierte (.gitignore, .git/info/exclude). */
export function lintTargets(root) {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" });
  const files = [...new Set(out.split("\0").filter(Boolean))].sort();
  return codeFiles(files, (f) => fs.existsSync(path.join(root, f)));
}

/** Vergleich mit dem Stand auf main, von dem der Branch ausgeht. Fehlt origin/main, ist das in der CI ein Fehler, lokal eine sichtbare Meldung. */
export function gegenMain(root, liste, { basis = ladeBasis(root), ci = Boolean(process.env.CI) } = {}) {
  if (!liste.uebertragung && !Object.keys(liste.dateien).length) return []; // leer kann nicht gewachsen sein
  if (basis.liste) return gewachsen(liste, basis.liste);
  if (basis.fehlt) return [];
  if (ci) return [finding("lint.exception_base_missing", LISTE, 0, "origin/main fehlt, Vergleich nicht möglich")];
  console.log("NF-W-04/05: origin/main fehlt, Vergleich der Ausnahmeliste übersprungen (in der CI Pflicht).");
  return [];
}

/** Nimmt aus den Ergebnissen, was die Liste deckt, und meldet, was an der Liste nicht stimmt. */
export function pruefeListe(root, results, liste, options) {
  const exists = (f) => fs.existsSync(path.join(root, f));
  const name = (r) => path.relative(root, r.filePath).replaceAll("\\", "/");
  const gefunden = Object.fromEntries(results.map((r) => [name(r), funde(r.messages)]));
  const probleme = [
    ...veraltet(liste, gefunden, exists),
    ...gegenMain(root, liste, options),
  ];
  const offen = results.map((r) => ({ ...r, messages: ungedeckt(r.messages, Object.hasOwn(liste.dateien, name(r)) ? liste.dateien[name(r)] : undefined) }));
  return { offen, probleme, kleiner: () => nachgezogen(liste, gefunden, exists) };
}

// ESLint sucht sonst ab der geprüften Datei nach der nächsten Konfiguration und nähme für engine3d/ dessen eigene.
// Kommentare wie `eslint complexity: off` oder `eslint-disable` wirken nicht: Sie wären ein Weg an der Ausnahmeliste vorbei.
export const eslintFuer = (root) => new ESLint({ cwd: root, overrideConfigFile: path.join(root, "eslint.config.mjs"), allowInlineConfig: false });

export async function lint(root, { nachziehen = false, ...options } = {}) {
  const files = lintTargets(root), eslint = eslintFuer(root);
  const results = await eslint.lintFiles(files);
  const { offen, probleme, kleiner } = pruefeListe(root, results, ladeListe(root), options);
  if (nachziehen) {
    schreibe(root, kleiner());
    console.log(`${LISTE} nachgezogen, nur nach unten. Danach ohne --nachziehen prüfen.`);
    return 0;
  }
  const rest = offen.map((r) => ({ ...r, errorCount: r.messages.filter((m) => m.severity === 2).length, warningCount: r.messages.filter((m) => m.severity !== 2).length }));
  const text = await (await eslint.loadFormatter("stylish")).format(rest);
  if (text) console.error(text);
  for (const p of probleme) console.error(format(p));
  if (probleme.some((p) => p.rule === "lint.exception_stale")) console.error("Ausnahmeliste kleiner machen: node tools/lint/lint.mjs --nachziehen");
  const findings = probleme.length + rest.reduce((n, r) => n + r.messages.length, 0);
  if (findings === 0) console.log(`NF-W-02/04/05: ${files.length} Dateien ohne Befund.`);
  return findings === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await lint(repoRoot(), { nachziehen: process.argv.includes("--nachziehen") });
}
