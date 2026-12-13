// EP-06: prüft eine Commit-Nachricht nach Conventional Commits 1.0.0 (https://www.conventionalcommits.org/de/v1.0.0/).
// Aufruf durch den Git-Hook .githooks/commit-msg mit dem Pfad der Nachrichtendatei. Exit-Code 0, wenn gültig, sonst 1.
// Ein Fehler steht als `<regel> <datei>:<zeile> <meldung>` auf stderr, darunter die Regel und ein Beispiel.
// Nachrichten, die Git selbst erzeugt (Merge, Revert, Reapply, fixup!/squash!/amend!), gehen durch.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { finding, format } from "../check/docs/lib.mjs";

/** Erlaubte Typen: die Liste aus Conventional Commits (Angular) und `wip` aus der Historie des Projekts. */
export const TYPES = ["build", "chore", "ci", "docs", "feat", "fix", "perf", "refactor", "revert", "style", "test", "wip"];
export const FORM = "<typ>(<bereich>)!: <beschreibung>, Bereich und ! sind optional";
export const EXAMPLE = "feat(engine): Raum aus room.json laden (FA-E-01)";

const NO_HEADER = "Keine Kopfzeile: Die Nachricht ist leer oder hat nur Zeilen mit # am Anfang. Mit -m übernimmt Git solche Zeilen trotzdem.";
const SCISSORS =/^# -+ >8 -+$/;
const GIT_GENERATED = /^(Merge |Revert "|Reapply "|(fixup|squash|amend)! )/;
const HEADER = /^(?<type>[^\s(:!]+)(?<scope>\([^)]*\))?!?(?<sep>:\s*)(?<subject>.*)$/;

/** Zeilen, wie Git sie committet: ohne Kommentarzeilen, ohne alles ab der Schere, ohne führende Leerzeilen. */
export function messageLines(text) {
  const lines = [];
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    if (SCISSORS.test(raw)) break;
    if (raw.startsWith("#")) continue;
    if (lines.length === 0 && raw.trim() === "") continue;
    lines.push({ no: i + 1, text: raw.trimEnd() });
  }
  return lines;
}

// Grund, warum die Kopfzeile ungültig ist: [regel, meldung], oder null.
function headerProblem(header) {
  const m = header.match(HEADER);
  if (!m) return ["commit.header_invalid", `Kopfzeile „${header}“ hat nicht die erwartete Form.`];
  const { type, scope, sep, subject } = m.groups;
  if (!TYPES.includes(type.toLowerCase())) return ["commit.type_unknown", `Typ „${type}“ ist nicht erlaubt. Erlaubt: ${TYPES.join(", ")}.`];
  if (scope && !/^\([^()\s]+\)$/.test(scope)) return ["commit.scope_invalid", `Bereich „${scope}“ ist leer oder enthält Leerzeichen.`];
  if (subject.trim() === "") return ["commit.subject_empty", "Nach „<typ>: “ fehlt die Beschreibung."];
  if (sep !== ": ") return ["commit.header_invalid", "Nach dem Doppelpunkt folgt genau ein Leerzeichen, dann die Beschreibung."];
  return null;
}

/** Prüft eine Nachricht. Liefert den ersten Befund ({rule, file, line, message}) oder null. */
export function checkMessage(text, file = "COMMIT_EDITMSG") {
  const lines = messageLines(text);
  // Mit `-m` übernimmt Git Zeilen mit # am Anfang, `-m "#47 kaputt"` darf also nicht als leer durchgehen.
  if (lines.length === 0) return finding("commit.header_invalid", file, 1, NO_HEADER);
  const [header, second] = lines;
  if (GIT_GENERATED.test(header.text)) return null;
  const problem = headerProblem(header.text);
  if (problem) return finding(problem[0], file, header.no, problem[1]);
  if (second && second.text !== "") {
    return finding("commit.body_separator", file, second.no, "Zwischen Kopfzeile und Text steht eine Leerzeile.");
  }
  return null;
}

/** Fehlertext für das Terminal: Befund, Regel, Beispiel und wie die Nachricht zurückkommt. */
export function report(f) {
  return [
    format(f),
    `Regel (EP-06, Conventional Commits): ${FORM}.`,
    `Erlaubte Typen: ${TYPES.join(", ")}. Story-ID am Ende ist üblich, aber kein Muss.`,
    `Beispiel: ${EXAMPLE}`,
    `Die Nachricht ist nicht verloren: git commit -e -F "${f.file}"`,
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  const f = checkMessage(fs.readFileSync(file, "utf8"), file);
  if (f) console.error(report(f));
  process.exitCode = f ? 1 : 0;
}
