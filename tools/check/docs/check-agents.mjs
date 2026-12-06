// EP-13: AGENTS.md enthält die Pflichtabschnitte Story-Referenz, Gate-Lauf, Worktree und verbotene Befehle.
// Geprüft werden Kernaussagen (Merkmale), keine ganzen Sätze, damit Umformulieren erlaubt bleibt.
// Regeln: docs.agents_missing (Datei fehlt), docs.agents_section_missing (Merkmal eines Abschnitts fehlt).
import fs from "node:fs";
import path from "node:path";
import { finding, runIfMain } from "./lib.mjs";

export const AGENTS_FILE = "AGENTS.md";

// Je Pflichtabschnitt die Merkmale, die alle vorkommen müssen. `label` steht in der Meldung.
export const SECTIONS = [
  {
    name: "Story-Referenz",
    markers: [
      { label: "Story-ID", pattern: /Story-ID|Story mit ID/ },
      { label: "ohne Story kein Code", pattern: /ohne Story[^.\n]*kein(en)? Code/i },
    ],
  },
  {
    name: "Gate-Lauf",
    markers: [
      { label: "`make ci`", pattern: /`make ci`/ },
      { label: "Exit-Code", pattern: /Exit-Code/ },
    ],
  },
  {
    name: "Worktree",
    markers: [
      { label: "Worktree", pattern: /Worktree/ },
      { label: "Hauptverzeichnis", pattern: /Hauptverzeichnis/ },
    ],
  },
  {
    name: "verbotene Befehle",
    markers: [
      { label: "Verboten", pattern: /verboten/i },
      { label: "`--no-verify`", pattern: /`--no-verify`/ },
      { label: "Force-Push", pattern: /Force-Push/i },
    ],
  },
];

// HTML-Kommentare zählen nicht: Eine auskommentierte Regel gilt nicht.
const visible = (text) => text.replace(/<!--[\s\S]*?-->/g, "");

export function findAgentsProblems(text) {
  if (text === null) return [finding("docs.agents_missing", AGENTS_FILE, 0, "Datei fehlt. Sie stellt die Arbeitsregeln für Agenten bereit")];
  const body = visible(text);
  return SECTIONS.flatMap((section) => section.markers
    .filter((m) => !m.pattern.test(body))
    .map((m) => finding("docs.agents_section_missing", AGENTS_FILE, 0, `Pflichtabschnitt „${section.name}“: Merkmal ${m.label} fehlt`)));
}

export function check(root) {
  const file = path.join(root, AGENTS_FILE);
  return findAgentsProblems(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null);
}

runIfMain(import.meta.url, check);
