// Inhaltsgraph als Befehl (FA-DEV-12), nur lesend: `npm run graph` liest content/, `npm run graph -- <ordner>` einen
// anderen Ordner. Der Graph (src/engine/core/content/graph.ts) geht als JSON auf stdout, mit `--out <datei>` in eine
// Datei. `--mermaid [<datei>.md]` schreibt ihn zusätzlich als Markdown mit Mermaid-Diagrammen, Standard
// `inhaltsgraph.md` (nicht eingecheckt), stdout bleibt dann ohne `--out` leer. Bericht auf stderr: Ladefehler und nie gesetzte Flags als
// `<code> <datei> <meldung>`, dann Exit-Code 1. Der Graph entsteht trotzdem, ohne die Dateien, die nicht laden.
// Hinweise (`graph.pickup-room-unknown`) stehen ebenso dort, ändern den Exit-Code aber nicht.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { contentGraph, implicitEnds } from "../../src/engine/core/content/graph.ts";
import { loadContent } from "../../src/engine/core/content/load.ts";
import { readContent } from "./readContent.mjs";

export const MERMAID_DEFAULT = "inhaltsgraph.md";

/** Graph eines Inhaltsordners und alles, was der Bericht meldet: `problems` (Exit-Code 1) und `hints`. */
export function graphDir(dir) {
  const read = readContent(dir);
  const { content, errors } = loadContent(read.files);
  const graph = contentGraph(content);
  const neverSet = graph.neverSet.map((f) => ({
    code: "content.flag-never-set", file: f.file, message: `${f.where}: Flag „${f.flag}“ wird nirgends gesetzt`,
  }));
  const hints = graph.pickUpRoomUnknown.map((p) => ({
    code: "graph.pickup-room-unknown", file: p.file,
    message: `${p.where}: pickUp „${p.item}“ außerhalb einer Raumdatei, setzt item.<raum>.${p.item}.taken für den Raum zur Laufzeit`,
  }));
  return { graph, problems: [...read.errors, ...errors, ...neverSet], hints };
}

const label = (text) => `"${String(text).replace(/"/g, "#quot;")}"`;

/** Ein Diagramm mit Knoten `n0`, `n1`, … (Inhalts-IDs wie `end` oder `a.b` taugen nicht als Mermaid-ID). */
function diagram() {
  const lines = ["flowchart LR"];
  const ids = new Map();
  const node = (key, text, [open, close] = ["[", "]"]) => {
    if (!ids.has(key)) {
      ids.set(key, `n${ids.size}`);
      lines.push(`  ${ids.get(key)}${open}${label(text)}${close}`);
    }
    return ids.get(key);
  };
  const edge = (from, text, to, arrow = "-->") => lines.push(`  ${from} ${arrow}|${label(text)}| ${to}`);
  return { lines, node, edge, file: (f) => node(`file:${f}`, f) };
}

const how = (s) => [s.via, s.implicit && "Standard"].filter(Boolean).join(", ");
const setLabel = (s) => `setzt ${how(s) ? `(${how(s)}) ` : ""}${s.where}`;
const itemLabel = (s) => `${s.use}${s.implicit ? " (Standard)" : ""} ${s.where}`;

/**
 * Flags und Gegenstände: Datei → setzt → Flag/Gegenstand → liest → Datei. Die Kante trägt den Ort in der Datei,
 * „Standard“ heißt: „Nehmen“ einer Platzierung ohne `verbs`, ohne Eintrag in der Datei.
 */
function usesDiagram(graph) {
  const d = diagram();
  for (const [flag, f] of Object.entries(graph.flags)) {
    const n = d.node(`flag:${flag}`, `Flag ${flag}`, ["{{", "}}"]);
    for (const s of f.set) d.edge(d.file(s.file), setLabel(s), n);
    for (const s of f.cleared) d.edge(d.file(s.file), `löscht ${s.where}`, n, "-.->");
    for (const s of f.read) d.edge(n, `liest ${s.where}`, d.file(s.file));
  }
  for (const [item, i] of Object.entries(graph.items)) {
    const n = d.node(`item:${item}`, `Gegenstand ${item}`, ["([", "])"]);
    for (const s of i.set) d.edge(d.file(s.file), itemLabel(s), n);
    for (const s of i.read) d.edge(n, itemLabel(s), d.file(s.file));
  }
  return d.lines;
}

/** Ein Dialog: Start → Knoten → Option → Knoten oder Ende. */
function dialogDiagram(id, dialog) {
  const d = diagram();
  const node = (n) => d.node(`node:${n}`, n);
  const start = d.node("start", `Dialog ${id}`, ["([", "])"]);
  d.edge(start, "start", node(dialog.start));
  for (const s of dialog.startedAt) d.edge(d.file(s.file), `startDialog ${s.where}`, start);
  for (const n of dialog.nodes) node(n.id);
  const end = () => d.node("end", "Ende", ["(((", ")))"]);
  for (const e of dialog.edges) d.edge(node(e.from), e.option, e.end ? end() : node(e.to));
  for (const n of implicitEnds(dialog)) d.edge(node(n.id), "ohne Optionen", end());
  return d.lines;
}

const block = (title, lines) => ["", `## ${title}`, "", "```mermaid", ...lines, "```"];

/** Markdown mit einem Diagramm für Flags und Gegenstände und einem je Dialog (GitHub begrenzt die Größe je Diagramm). */
export function graphMarkdown(graph, source) {
  const neverSet = graph.neverSet.map((f) => `- \`${f.flag}\` in \`${f.file}\` bei \`${f.where}\``);
  const pickUps = graph.pickUpRoomUnknown.map((p) => `- \`${p.item}\` in \`${p.file}\` bei \`${p.where}\``);
  return [
    "# Inhaltsgraph",
    "",
    `Erzeugt mit \`npm run graph -- --mermaid\` aus \`${source}\` (FA-DEV-12). Nicht von Hand ändern, nicht einchecken.`,
    "",
    "## Nie gesetzte Flags",
    "",
    ...(neverSet.length ? neverSet : ["Keine."]),
    "",
    "## pickUp ohne festen Raum",
    "",
    "Setzt `item.<raum>.<gegenstand>.taken` für den Raum, in dem es zur Laufzeit läuft, deshalb unter keinem Flag.",
    "",
    ...(pickUps.length ? pickUps : ["Keine."]),
    ...block("Flags und Gegenstände", usesDiagram(graph)),
    ...Object.entries(graph.dialogs).flatMap(([id, d]) => block(`Dialog ${id}`, dialogDiagram(id, d))),
    "",
  ].join("\n");
}

/** `[ordner] [--out <datei>] [--mermaid [<datei>.md]]` */
export function parseArgs(argv) {
  const opts = { dir: "content" };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--out") {
      if (!argv[i + 1] || argv[i + 1].startsWith("-")) return { error: "--out braucht einen Dateinamen" };
      opts.out = argv[++i];
    }
    else if (arg === "--mermaid") opts.mermaid = argv[i + 1]?.endsWith(".md") ? argv[++i] : MERMAID_DEFAULT;
    else if (arg.startsWith("-")) return { error: `unbekannte Option „${arg}“` };
    else opts.dir = arg;
  }
  return opts;
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.error) {
    console.error(`graph.usage tools/content/graph.mjs ${opts.error}. Aufruf: npm run graph -- [ordner] [--out <datei>] [--mermaid [<datei>.md]]`);
    return 2;
  }
  const dir = path.resolve(opts.dir);
  const source = path.relative(process.cwd(), dir).split(path.sep).join("/") || ".";
  const { graph, problems, hints } = graphDir(dir);
  const json = `${JSON.stringify(graph, null, 2)}\n`;
  if (opts.out) fs.writeFileSync(opts.out, json);
  else if (!opts.mermaid) process.stdout.write(json);
  if (opts.mermaid) fs.writeFileSync(opts.mermaid, graphMarkdown(graph, source));
  for (const p of [...problems, ...hints]) console.error(`${p.code} ${p.file} ${p.message}`);
  const count = (o) => Object.keys(o).length;
  console.error(`graph ${source}: ${count(graph.flags)} Flags, ${count(graph.items)} Gegenstände, ${count(graph.dialogs)} Dialoge, `
    + `${graph.neverSet.length} nie gesetzte Flags, ${problems.length} Meldungen, ${hints.length} Hinweise`);
  return problems.length ? 1 : 0;
}

// exitCode statt exit(): Sonst kann ein großer Graph auf stdout abgeschnitten werden.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
