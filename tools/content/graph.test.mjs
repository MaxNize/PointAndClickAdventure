// Tests zum Inhaltsgraphen (FA-DEV-12): Testinhalt mit bekannten Verweisen, die erwarteten Fundstellen und Übergänge
// stehen von Hand ausgeschrieben unten, nicht aus demselben Code abgeleitet. Eigener Mini-Inhalt statt der E2E-Fixtures,
// damit Änderungen dort diesen Test nicht verschieben.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { contentGraph, edgeCount } from "../../src/engine/core/content/graph.ts";
import { loadContent } from "../../src/engine/core/content/load.ts";
import { validateContent } from "../../src/engine/core/content/validate.ts";
import { repoRoot } from "../check/docs/lib.mjs";
import { graphDir, graphMarkdown, MERMAID_DEFAULT, parseArgs } from "./graph.mjs";

const SCRIPT = path.join(repoRoot(), "tools", "content", "graph.mjs");
const R = "content/rooms/labor/room.json";
const D = "content/dialogs/wache.json";
const C = "content/cutscenes/intro.json";
const T = "content/items/trank/item.json";

const say = (text) => ({ type: "say", text });
const set = (flag) => ({ type: "setFlag", flag });
const at = { x: 50, y: 50 };

function room() {
  return {
    schemaVersion: 1, id: "labor", name: "Labor",
    walkable: { outer: [[0, 0], [100, 0], [100, 100]] },
    depth: { far: { y: 0, scale: 0.5 }, near: { y: 100, scale: 1 } },
    spawns: { start: { x: 10, y: 10, facing: "front" } },
    hotspots: {
      "hotspot-tuer": {
        name: "Tür", walkTo: at, visibleIf: { flag: "strom-an" }, verbs: { look: [say("Eine Tür.")] },
        exit: {
          room: "keller", spawn: "start",
          if: { all: [{ flag: "tuer-offen" }, { hasItem: "schluessel" }] },
          else: [say("Zu."), set("tuer-versucht")],
        },
      },
      "hotspot-kiste": {
        name: "Kiste", walkTo: at,
        verbs: { look: [], open: [set("tuer-offen"), { type: "addItem", item: "schluessel" }] },
        useItem: { trank: [{ type: "removeItem", item: "trank" }, { type: "clearFlag", flag: "strom-an" }] },
      },
    },
    parts: { licht: { visibleIf: { not: { flag: "strom-an" } } }, sirene: { visibleIf: { flag: "alarm" } } },
    items: [
      { item: "trank", x: 20, y: 20, walkTo: at, verbs: { take: [{ type: "pickUp", item: "trank" }] } },
      // ohne verbs: „Nehmen“ führt pickUp aus, ohne Eintrag in der Datei
      { item: "schluessel", x: 40, y: 40, walkTo: at },
    ],
    characters: [{
      character: "wache", x: 30, y: 30, facing: "left", walkTo: at, visibleIf: { flag: "item.labor.trank.taken" },
      verbs: { look: [], talk: [{ type: "startDialog", dialog: "wache" }] },
      give: { schluessel: [set("wache-bestochen")] },
    }],
    onEnter: [{
      type: "if", cond: { any: [{ flag: "wache-bestochen" }, { flag: "geist" }] },
      then: [set("strom-an")], else: [{ type: "startCutscene", cutscene: "intro" }],
    }],
  };
}

const line = (speaker) => [{ speaker, text: "…" }];
const dialog = {
  schemaVersion: 1, id: "wache", start: "hallo",
  nodes: {
    hallo: {
      lines: line("wache"), effects: [set("gegruesst")],
      options: [
        { id: "frage", text: "Frage", if: { flag: "strom-an" }, next: "antwort" },
        { id: "gehen", text: "Gehen", next: "abschied" },
      ],
    },
    antwort: {
      lines: line("wache"),
      options: [
        { id: "zurueck", text: "Zurück", next: "hallo", effects: [{ type: "addItem", item: "trank" }] },
        { id: "ende", text: "Ende", if: { hasItem: "schluessel" }, end: true },
      ],
    },
    abschied: { lines: line("player") },
  },
};

const item = (id, extra) => ({ schemaVersion: 1, id, name: id, description: id, ...extra });
const FILES = {
  "content/game.json": {
    schemaVersion: 1, title: "Test", startRoom: "labor", startSpawn: "start", player: "held",
    defaults: { look: "a", useItem: "b", give: "c", combine: "d" }, text: { minMs: 1000, msPerChar: 50 },
  },
  [R]: room(),
  "content/rooms/labor/room.svg": "<svg/>",
  [D]: dialog,
  [C]: {
    schemaVersion: 1, id: "intro",
    steps: [
      say("Los."), { type: "if", cond: { hasItem: "schluessel" }, then: [set("intro-gesehen")] },
      { type: "clearFlag", flag: "alarm" }, { type: "pickUp", item: "trank" },
    ],
  },
  "content/items/schluessel/item.json": item("schluessel", { type: "quest", maxCount: 1 }),
  [T]: item("trank", {
    type: "alchemie",
    combine: { schluessel: [{ type: "removeItem", item: "schluessel" }, set("gemischt")] },
  }),
};

// Erwartung von Hand: je Flag und Gegenstand die setzenden und lesenden Stellen, je Dialog Knoten und Übergänge.
const s = (file, where, use) => (use ? { file, where, use } : { file, where });
const taken = (where, implicit) => ({ ...s(R, where), via: "pickUp", ...(implicit && { implicit: true }) });
const flag = ({ set = [], cleared = [], read = [] }) => ({ set, cleared, read });
const FLAGS = {
  "alarm": flag({ cleared: [s(C, "steps.2")], read: [s(R, "parts.sirene.visibleIf")] }),
  "gegruesst": flag({ set: [s(D, "nodes.hallo.effects.0")] }),
  "geist": flag({ read: [s(R, "onEnter.0.cond")] }),
  "gemischt": flag({ set: [s(T, "combine.schluessel.1")] }),
  "intro-gesehen": flag({ set: [s(C, "steps.1.then.0")] }),
  "item.labor.schluessel.taken": flag({ set: [taken("items.1.verbs.take", true)] }),
  "item.labor.trank.taken": flag({ set: [taken("items.0.verbs.take.0")], read: [s(R, "characters.0.visibleIf")] }),
  "strom-an": flag({
    set: [s(R, "onEnter.0.then.0")],
    cleared: [s(R, "hotspots.hotspot-kiste.trank.1")],
    read: [s(R, "hotspots.hotspot-tuer.visibleIf"), s(R, "parts.licht.visibleIf"), s(D, "nodes.hallo.options.0.if")],
  }),
  "tuer-offen": flag({ set: [s(R, "hotspots.hotspot-kiste.verbs.open.0")], read: [s(R, "hotspots.hotspot-tuer.exit.if")] }),
  "tuer-versucht": flag({ set: [s(R, "hotspots.hotspot-tuer.exit.else.1")] }),
  "wache-bestochen": flag({ set: [s(R, "characters.0.schluessel.0")], read: [s(R, "onEnter.0.cond")] }),
};
const ITEMS = {
  schluessel: {
    set: [
      s(R, "hotspots.hotspot-kiste.verbs.open.1", "addItem"), s(R, "items.1", "placed"),
      { ...s(R, "items.1.verbs.take", "pickUp"), implicit: true },
    ],
    read: [
      s(R, "hotspots.hotspot-tuer.exit.if", "hasItem"), s(R, "characters.0.schluessel", "give"),
      s(D, "nodes.antwort.options.1.if", "hasItem"), s(C, "steps.1.cond", "hasItem"),
      s(T, "combine.schluessel", "combine"), s(T, "combine.schluessel.0", "removeItem"),
    ],
  },
  trank: {
    set: [
      s(R, "items.0", "placed"), s(R, "items.0.verbs.take.0", "pickUp"), s(D, "nodes.antwort.options.0.effects.0", "addItem"),
      s(C, "steps.3", "pickUp"),
    ],
    read: [s(R, "hotspots.hotspot-kiste.trank", "useItem"), s(R, "hotspots.hotspot-kiste.trank.0", "removeItem"), s(T, "combine.schluessel", "combine")],
  },
};
const DIALOGS = {
  wache: {
    file: D, start: "hallo", startedAt: [s(R, "characters.0.verbs.talk.0")],
    nodes: [{ id: "hallo", end: false }, { id: "antwort", end: true }, { id: "abschied", end: true }],
    edges: [
      { from: "hallo", option: "frage", to: "antwort" }, { from: "hallo", option: "gehen", to: "abschied" },
      { from: "antwort", option: "zurueck", to: "hallo" }, { from: "antwort", option: "ende", end: true },
    ],
  },
};
const NEVER_SET = [{ flag: "geist", ...s(R, "onEnter.0.cond") }, { flag: "alarm", ...s(R, "parts.sirene.visibleIf") }];
const PICKUP_ROOM_UNKNOWN = [{ item: "trank", ...s(C, "steps.3") }];
/** Von Hand gezählt: Flags 19, Gegenstände 16, Dialog 4 Übergänge, 1 Start und 1 Ende ohne Optionen (`abschied`). */
const EDGES = 41;

// Reihenfolge der Fundstellen gehört nicht zum Kriterium, Vergleich daher sortiert.
const key = (x) => `${x.file} ${x.where} ${x.use ?? ""}`;
const bySite = (list) => [...list].sort((a, b) => key(a).localeCompare(key(b)));
const normalize = (entries) =>
  Object.fromEntries(Object.entries(entries).map(([k, e]) => [k, Object.fromEntries(Object.entries(e).map(([r, l]) => [r, bySite(l)]))]));

const graph = () => {
  const { content, errors } = loadContent(FILES);
  assert.deepEqual(errors, []);
  return contentGraph(content);
};

function writeFixture(t, files = FILES) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "graph-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [file, value] of Object.entries(files)) {
    const full = path.join(dir, file.replace(/^content\//, ""));
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, typeof value === "string" ? value : JSON.stringify(value, null, 2));
  }
  return dir;
}

const run = (args, cwd) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });

test("FA-DEV-12: Graph enthält je Flag die setzenden, löschenden und lesenden Stellen, fehlende Kanten 0", () => {
  assert.deepEqual(normalize(graph().flags), normalize(FLAGS));
});

test("FA-DEV-12: Graph enthält je Gegenstand die setzenden und lesenden Stellen, fehlende Kanten 0", () => {
  assert.deepEqual(normalize(graph().items), normalize(ITEMS));
});

test("FA-DEV-12: Graph enthält je Dialog alle Knoten und Übergänge, fehlende Kanten 0", () => {
  assert.deepEqual(graph().dialogs, DIALOGS);
  assert.equal(edgeCount(graph()), EDGES);
});

test("FA-DEV-12: pickUp in Raumdateien setzt das taken-Flag des Raums, sonst steht es unter pickUpRoomUnknown", () => {
  assert.deepEqual(graph().pickUpRoomUnknown, PICKUP_ROOM_UNKNOWN);
  for (const [f, e] of Object.entries(graph().flags))
    if (f.endsWith(".taken")) assert.ok(e.set.length > 0, `Setzstelle für ${f} fehlt`);
});

test("FA-DEV-12: nie gesetzte Flags werden gemeldet, wie beim Validator, ohne taken-Flags", () => {
  assert.deepEqual(bySite(graph().neverSet), bySite(NEVER_SET));
  const validator = validateContent(FILES).errors.filter((e) => e.code === "content.flag-never-set");
  assert.deepEqual(validator.map((e) => `${e.file} ${e.message}`).sort(), graph().neverSet.map((f) =>
    `${f.file} ${f.where}: Flag „${f.flag}“ wird nirgends gesetzt`).sort());
});

/** Knoten-IDs eines Mermaid-Blocks nach Beschriftung. */
const nodeIds = (block) => new Map([...block.matchAll(/^ {2}(n\d+)[[{(]+"([^"]+)"/gm)].map(([, id, text]) => [text, id]));
const edgeLines = (block) => block.split("\n").filter((l) => / (-->|-\.->)\|/.test(l));

test("FA-DEV-12: jede Kante des Graphen erscheint im Mermaid-Diagramm, fehlende Kanten 0", () => {
  const md = graphMarkdown(graph(), "content");
  const [, uses, wache] = md.split("```mermaid");
  const u = nodeIds(uses);
  const id = (text) => u.get(text) ?? assert.fail(`Knoten „${text}“ fehlt`);
  const expected = [];
  for (const [f, e] of Object.entries(FLAGS)) {
    const via = (x) => (x.via ? `(${x.via}${x.implicit ? ", Standard" : ""}) ` : "");
    expected.push(...e.set.map((x) => `${id(x.file)} -->|"setzt ${via(x)}${x.where}"| ${id(`Flag ${f}`)}`));
    expected.push(...e.cleared.map((x) => `${id(x.file)} -.->|"löscht ${x.where}"| ${id(`Flag ${f}`)}`));
    expected.push(...e.read.map((x) => `${id(`Flag ${f}`)} -->|"liest ${x.where}"| ${id(x.file)}`));
  }
  for (const [i, e] of Object.entries(ITEMS)) {
    const use = (x) => `${x.use}${x.implicit ? " (Standard)" : ""}`;
    expected.push(...e.set.map((x) => `${id(x.file)} -->|"${use(x)} ${x.where}"| ${id(`Gegenstand ${i}`)}`));
    expected.push(...e.read.map((x) => `${id(`Gegenstand ${i}`)} -->|"${use(x)} ${x.where}"| ${id(x.file)}`));
  }
  const w = nodeIds(wache);
  const n = (text) => w.get(text) ?? assert.fail(`Knoten „${text}“ fehlt`);
  expected.push(`${n("Dialog wache")} -->|"start"| ${n("hallo")}`);
  expected.push(`${n(R)} -->|"startDialog characters.0.verbs.talk.0"| ${n("Dialog wache")}`);
  for (const e of DIALOGS.wache.edges) expected.push(`${n(e.from)} -->|"${e.option}"| ${n(e.end ? "Ende" : e.to)}`);
  expected.push(`${n("abschied")} -->|"ohne Optionen"| ${n("Ende")}`);
  const actual = [...edgeLines(uses), ...edgeLines(wache)].map((l) => l.trim());
  assert.deepEqual([...actual].sort(), [...expected].sort());
  assert.equal(actual.length, EDGES + 1, "dazu nur die Startkante des Dialogs");
  assert.match(md, /## Nie gesetzte Flags\n\n- `geist` in `content\/rooms\/labor\/room.json` bei `onEnter.0.cond`/);
  assert.match(md, /## pickUp ohne festen Raum\n\n.*\n\n- `trank` in `content\/cutscenes\/intro.json` bei `steps.3`/);
});

test("FA-DEV-12: Befehl gibt JSON aus, meldet nie gesetzte Flags auf stderr, Exit-Code 1, schreibt Mermaid statt JSON", (t) => {
  const dir = writeFixture(t);
  const md = path.join(dir, "..", `${path.basename(dir)}.md`);
  t.after(() => fs.rmSync(md, { force: true }));
  assert.deepEqual(JSON.parse(run([dir]).stdout), graph());
  const r = run([dir, "--mermaid", md]);
  assert.equal(r.status, 1, r.stderr);
  assert.equal(r.stdout, "", "mit --mermaid ohne --out kein JSON im Terminal");
  assert.match(r.stderr, /^content\.flag-never-set content\/rooms\/labor\/room\.json onEnter\.0\.cond: Flag „geist“ wird nirgends gesetzt$/m);
  assert.match(r.stderr, /2 nie gesetzte Flags, 2 Meldungen, 1 Hinweise/);
  assert.match(r.stderr, /^graph\.pickup-room-unknown content\/cutscenes\/intro\.json steps\.3: pickUp „trank“ /m);
  assert.equal(fs.readFileSync(md, "utf8"), graphMarkdown(graph(), path.relative(process.cwd(), dir).split(path.sep).join("/")));
});

test("FA-DEV-12: ohne nie gesetzte Flags Exit-Code 0, --out schreibt das JSON in eine Datei", (t) => {
  const clean = room();
  clean.onEnter[0].cond = { flag: "wache-bestochen" };
  delete clean.parts.sirene;
  const dir = writeFixture(t, { ...FILES, [R]: clean });
  const out = `${dir}.json`;
  t.after(() => fs.rmSync(out, { force: true }));
  const r = run([dir, "--out", out]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, "");
  assert.deepEqual(JSON.parse(fs.readFileSync(out, "utf8")).neverSet, []);
  assert.deepEqual(graphDir(dir).problems, []);
});

test("FA-DEV-12: Aufruf mit unbekannter Option oder --out ohne Datei meldet graph.usage, Exit-Code 2", () => {
  assert.deepEqual(parseArgs(["demo", "--mermaid"]), { dir: "demo", mermaid: MERMAID_DEFAULT });
  assert.deepEqual(parseArgs(["--mermaid", "a.md", "x"]), { dir: "x", mermaid: "a.md" });
  const r = run(["--falsch"]);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^graph\.usage /);
  const out = run(["--out"]);
  assert.equal(out.status, 2);
  assert.match(out.stderr, /^graph\.usage .*--out braucht einen Dateinamen/);
});
