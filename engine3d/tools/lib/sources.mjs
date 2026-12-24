// Woraus besteht ein Programm? Findet aus dem Quelltext alle Dateien und Pakete, die eine Datei direkt oder über andere benutzt,
// und macht daraus einen Fingerabdruck. Benutzt vom Bau der Assets und vom Prüfschritt `figuren`.
// Im Zweifel zählt eine Datei mit: Einmal zu viel rechnen ist besser als ein veraltetes Ergebnis.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { isBuiltin } from "node:module";
import path from "node:path";
import ts from "typescript";
import { ALIAS, packageDir, ROOT } from "./alias.mjs";

const CODE = /\.(ts|tsx|mjs|js)$/;
/** Text, der wie ein Dateiname aussieht. Gibt es die Datei neben dem Code, zählt sie: `new URL("./daten.json", import.meta.url)`. */
const FILE_NAME = /^[\w./@-]+\.\w+$/;

const isFile = (file) => fs.statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
/** Name für Fingerabdruck und Meldungen, auf jedem Rechner gleich */
export const nameOf = (file) => path.relative(ROOT, file).replaceAll("\\", "/");

/** Code, der selbst Dateien lesen, Programme starten oder etwas nachladen kann, das nicht als Text dasteht. Tests halten eine Liste davon. */
const READS = /["'](?:node:)?(?:fs|child_process|worker_threads|http|https|net|sqlite|vm)(?:\/\w+)?["']|\bfetch\(|\bcreateRequire\b|\bprocess\.(env|binding|getBuiltinModule)\b|\bimport\((?!["'][^"'`]+["']\))/;
/** Namen der Dateien aus `collect`, auf die das zutrifft */
export const readersIn = (files) => [...files].filter(([file, bytes]) => CODE.test(file) && bytes && READS.test(String(bytes))).map(([file]) => nameOf(file));

const isTypeOnly = (node) => (ts.isImportDeclaration(node) && node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword) || (ts.isExportDeclaration(node) && node.isTypeOnly);
const isDynamicImport = (node) => ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword;
/** Der Teil einer Einbindung, in dem das Ziel steht. `undefined`, wenn `node` keine ist. */
const targetOf = (node) => (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier : isDynamicImport(node) ? node.arguments[0] : undefined);

/** Alle Einbindungen und alle Texte einer Datei. `import type` zählt nicht: Node streicht es, es kann nichts am Ergebnis ändern. */
export function textsOf(file, code) {
  const specifiers = new Set(), texts = new Set();
  const visit = (node) => {
    if (isTypeOnly(node)) return;
    const target = targetOf(node);
    if (target && ts.isStringLiteralLike(target)) specifiers.add(target.text);
    if (ts.isStringLiteralLike(node) && FILE_NAME.test(node.text)) texts.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, false));
  return { specifiers: [...specifiers], texts: [...texts] };
}

const packageOf = (specifier) => specifier.split("/").slice(0, specifier.startsWith("@") ? 2 : 1).join("/");

/** Datei hinter einer Einbindung, `undefined` bei Paketen. Dieselben Kürzel wie zur Laufzeit. */
function fileOf(specifier, from) {
  const plain = specifier.replace(/\?.*$/, ""), alias = Object.keys(ALIAS).find((name) => plain === name || plain.startsWith(`${name}/`));
  if (alias) return path.join(ALIAS[alias], plain.slice(alias.length));
  return plain.startsWith(".") ? path.resolve(path.dirname(from), plain) : undefined;
}

const parsed = new Map();
/** Einbindungen und Texte einer Datei, gemerkt, solange ihr Inhalt gleich bleibt */
function parse(file, code) {
  if (parsed.get(file)?.code !== code) parsed.set(file, { code, ...textsOf(file, code) });
  return parsed.get(file);
}

/** Dateien und Pakete, die `file` selbst nennt */
function direct(file, bytes) {
  const { specifiers, texts } = parse(file, bytes.toString("utf8")), files = texts.map((t) => path.resolve(path.dirname(file), t)).filter(isFile), packages = [];
  for (const s of specifiers) {
    const target = fileOf(s, file);
    if (target) files.push(target);
    else if (!isBuiltin(s)) packages.push(packageOf(s));
  }
  return { files, packages };
}

/** Pfad und Inhalt, `bytes` fehlt ohne Datei */
function read(file) {
  const bytes = isFile(file) ? fs.readFileSync(file) : undefined;
  return { bytes, ...(bytes && CODE.test(file) ? direct(file, bytes) : { files: [], packages: [] }) };
}

const versionOf = (name) => JSON.parse(fs.readFileSync(path.join(packageDir(name), "package.json"), "utf8")).version;
const memo = (cache, key, make) => { if (!cache.has(key)) cache.set(key, make(key)); return cache.get(key); };

/** Blick auf den Quelltext von jetzt: Jede Datei wird höchstens einmal gelesen. Wer eine Änderung sehen will, öffnet neu. */
export function openSources() {
  const known = new Map(), versions = new Map();
  return {
    /** Inhalt einer Datei, `undefined`, wenn es sie nicht gibt */
    bytes: (file) => memo(known, path.resolve(file), read).bytes,
    /**
     * Folgt allen Einbindungen ab `entries`. `extra`: Dateien, die nur mit ihrem Inhalt zählen. Gibt den Inhalt je Datei (`undefined`:
     * fehlt) und die Namen der Pakete zurück. Pakete zählen mit ihrer Fassung, in sie hinein geht die Suche nicht.
     */
    collect(entries, extra = []) {
      const files = new Map(), packages = new Set(), queue = entries.map((f) => path.resolve(f));
      for (let file; (file = queue.shift());) {
        if (files.has(file)) continue;
        const found = memo(known, file, read);
        files.set(file, found.bytes);
        queue.push(...found.files);
        for (const name of found.packages) packages.add(name);
      }
      for (const file of extra.map((f) => path.resolve(f))) if (!files.has(file)) files.set(file, memo(known, file, read).bytes);
      return { files, packages };
    },
    /** Fingerabdruck aus Namen und Inhalt aller Dateien, den Fassungen der Pakete und `more` */
    fingerprint({ files, packages }, more = "") {
      const hash = createHash("sha256"), sorted = [...files].map(([file, bytes]) => [nameOf(file), bytes]).sort(([a], [b]) => (a < b ? -1 : 1));
      for (const [name, bytes] of sorted) hash.update(`${name} ${bytes ? bytes.length : "fehlt"}\n`).update(bytes ?? "");
      for (const name of [...packages].sort()) hash.update(`${name} ${memo(versions, name, versionOf)}\n`);
      return hash.update(more).digest("hex").slice(0, 16);
    },
  };
}
