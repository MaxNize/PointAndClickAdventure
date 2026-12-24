// Ausnahmeliste zu NF-W-04 und NF-W-05 (tools/lint/ausnahmen.json). Die Regeln bleiben bei 10 und 200, übernommener
// 3D-Code steht mit seinen Verstößen einzeln in der Liste. Sie darf nur kleiner werden:
// - Fund ohne Eintrag oder mit höherem Wert: rot wie ohne Liste.
// - Eintrag besser oder weg: lint.exception_stale, `node tools/lint/lint.mjs --nachziehen` schreibt nur nach unten.
// - Mehr oder höher als auf main (ladeBasis): lint.exception_grown.
// Form: { "uebertragung"?: true, "dateien": { "<datei>": { "complexity": { "<name>": [48, 14] }, "max-lines": 310 } } }.
// Mehrere Funktionen gleichen Namens (auch „Arrow function“) stehen als absteigende Werte unter einem Schlüssel.
// `uebertragung: true` erlaubt Einträge zu Dateien, die es noch nicht gibt, solange die 3D-Engine in Schritten ankommt.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { finding } from "../check/docs/lib.mjs";

export const LISTE = "tools/lint/ausnahmen.json";
const MAIN = "origin/main";

/** Liest Name und Wert aus einer ESLint-Meldung. Unbekannter Wortlaut ergibt null und bleibt damit ein Verstoß. */
export function lies({ ruleId, message }) {
  const m = ruleId === "complexity" ? /^(.+) has a complexity of (\d+)\./.exec(message) : ruleId === "max-lines" ? /^(File) has too many lines \((\d+)\)/.exec(message) : null;
  return m && { rule: ruleId, name: m[1], value: Number(m[2]) };
}

/** Erlaubte Werte eines Eintrags, absteigend. */
function werte(eintrag, rule, name) {
  if (rule === "max-lines") return eintrag?.["max-lines"] === undefined ? [] : [eintrag["max-lines"]];
  return eintrag?.complexity?.[name] ?? [];
}

/** Alle Werte einer Datei als [regel, name, werte]. */
const zeilen = (eintrag) => [
  ...Object.entries(eintrag?.complexity ?? {}).map(([name, list]) => ["complexity", name, list]),
  ...(eintrag?.["max-lines"] === undefined ? [] : [["max-lines", "File", [eintrag["max-lines"]]]]),
];

/** Funde von ESLint in der Form der Liste. */
export function funde(messages) {
  const out = {};
  for (const f of messages.map(lies).filter(Boolean)) {
    if (f.rule === "max-lines") out["max-lines"] = f.value;
    else ((out.complexity ??= {})[f.name] ??= []).push(f.value);
  }
  for (const list of Object.values(out.complexity ?? {})) list.sort((a, b) => b - a);
  return out;
}

/** Meldungen, die kein Eintrag deckt. Je Name zählen die Werte absteigend: Der größte Fund braucht den größten Eintrag. */
export function ungedeckt(messages, eintrag) {
  const offen = [], platz = new Map();
  const sortiert = messages.map((m) => ({ m, f: lies(m) })).sort((a, b) => (b.f?.value ?? 0) - (a.f?.value ?? 0));
  for (const { m, f } of sortiert) {
    const key = f && `${f.rule} ${f.name}`, i = platz.get(key) ?? 0;
    if (f) platz.set(key, i + 1);
    if (!f || !(werte(eintrag, f.rule, f.name)[i] >= f.value)) offen.push(m);
  }
  return messages.filter((m) => offen.includes(m));
}

const datei = (liste, file) => (Object.hasOwn(liste.dateien, file) ? liste.dateien[file] : undefined);

/** Einträge, die besser sind als nötig oder ins Leere zeigen (lint.exception_stale). */
export function veraltet(liste, gefunden, exists) {
  const out = [];
  let offen = 0;
  for (const [file, eintrag] of Object.entries(liste.dateien)) {
    if (!exists(file)) {
      offen++;
      if (!liste.uebertragung) out.push(finding("lint.exception_stale", file, 0, "Datei gibt es nicht mehr"));
      continue;
    }
    for (const [rule, name, list] of zeilen(eintrag)) {
      const ist = werte(gefunden[file], rule, name);
      if (list.some((v, i) => v > (ist[i] ?? 0))) out.push(finding("lint.exception_stale", file, 0, `${rule} ${name}: Liste ${list.join(", ")}, gemessen ${ist.join(", ") || "kein Verstoß"}`));
    }
  }
  if (liste.uebertragung && !offen) out.push(finding("lint.exception_stale", LISTE, 0, "alle Dateien sind da, das Feld „uebertragung“ entfällt"));
  return out;
}

/** Was die Liste mehr oder höher erlaubt als die Liste auf main (lint.exception_grown). */
export function gewachsen(neu, alt) {
  const out = neu.uebertragung && !alt.uebertragung ? [finding("lint.exception_grown", LISTE, 0, "„uebertragung“ steht nicht auf main")] : [];
  for (const [file, eintrag] of Object.entries(neu.dateien)) for (const [rule, name, list] of zeilen(eintrag)) {
    const main = werte(datei(alt, file), rule, name);
    if (list.some((v, i) => !(main[i] >= v))) out.push(finding("lint.exception_grown", file, 0, `${rule} ${name}: Liste ${list.join(", ")}, auf main ${main.join(", ") || "kein Eintrag"}`));
  }
  return out;
}

/** Neue Liste, in der jeder Wert höchstens so hoch ist wie bisher. Fügt nie etwas hinzu. */
export function nachgezogen(liste, gefunden, exists) {
  const kleiner = (list, ist) => list.map((v, i) => Math.min(v, ist[i] ?? 0)).filter((v) => v > 0);
  const dateien = {};
  for (const [file, eintrag] of Object.entries(liste.dateien)) {
    if (!exists(file)) { if (liste.uebertragung) dateien[file] = eintrag; continue; }
    const complexity = Object.fromEntries(Object.entries(eintrag.complexity ?? {}).map(([name, list]) => [name, kleiner(list, werte(gefunden[file], "complexity", name))]).filter(([, list]) => list.length));
    const [lines] = kleiner(werte(eintrag, "max-lines", "File"), werte(gefunden[file], "max-lines", "File"));
    const neu = { ...(Object.keys(complexity).length ? { complexity } : {}), ...(lines ? { "max-lines": lines } : {}) };
    if (Object.keys(neu).length) dateien[file] = neu;
  }
  const fehlt = Object.keys(dateien).some((f) => !exists(f));
  return { ...(liste.uebertragung && fehlt ? { uebertragung: true } : {}), dateien };
}

export const schreibe = (root, liste) => fs.writeFileSync(path.join(root, LISTE), `${JSON.stringify(liste, null, 2).replace(/\[\s+([\d,\s]+?)\s+\]/g, (_, v) => `[${v.replace(/\s+/g, " ")}]`)}\n`);

export function ladeListe(root) {
  const file = path.join(root, LISTE);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { dateien: {} };
}

/**
 * Liste auf dem Stand von main, von dem HEAD ausgeht. Nicht die Spitze von main: Wird die Liste dort kleiner, blieben
 * sonst ältere Branches hängen. Beim PR prüft die CI den Merge-Commit, da ist es die Spitze. Steht HEAD schon auf main
 * (Push auf main), zählt der erste Elterncommit, also main vor dem Merge.
 * `{ fehlt: true }`: Die Liste gab es dort noch nie. `{ unbekannt: true }`: Der Stand ist hier nicht da.
 */
export function ladeBasis(root, main = MAIN) {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }).trim();
  let basis;
  try {
    basis = git("merge-base", "HEAD", main);
    if (basis === git("rev-parse", "HEAD")) basis = git("rev-parse", "--verify", "HEAD^1");
  } catch { return { unbekannt: true }; }
  if (git("ls-tree", "--name-only", basis, "--", LISTE)) return { liste: JSON.parse(git("show", `${basis}:${LISTE}`)) };
  // Gelöscht heißt leer, sonst ließe sich die Liste löschen und danach beliebig groß neu anlegen.
  return git("log", "-1", "--full-history", "--format=%H", basis, "--", LISTE) ? { liste: { dateien: {} } } : { fehlt: true };
}
