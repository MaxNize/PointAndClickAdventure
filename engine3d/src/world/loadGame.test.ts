import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { withStandIns } from "../content/standInSvg.ts";
import { loadGame } from "./loadGame.ts";
import { addPruefspiele, PRUEFSPIEL, PRUEFSPIEL_OBEN, PRUEFSPIELE } from "./pruefspiel.ts";

const DEMO_ROOMS = ["buehne", "foyer", "galerie", "maschinenraum", "werkstatt"];
const read = (file: string): unknown => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));

/** Spiel mit einem Raum in einem eigenen Ordner. Er liegt unter engine3d/, denn Vite sammelt nur dort Dateien ein. */
function probe(t: TestContext) {
  fs.mkdirSync(path.join(ROOT, "test-results"), { recursive: true });
  const dir = fs.mkdtempSync(path.join(ROOT, "test-results/spiel-")), name = path.relative(ROOT, dir).replaceAll("\\", "/");
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const write = (file: string, json: unknown) => { const full = path.join(dir, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, JSON.stringify(json)); };
  const base = { ...(read("world3d/werkstatt/base.json") as object), id: "probe-zimmer", doors: {} };
  write("world3d/probe-zimmer/base.json", base);
  return { write, dirs: { content: `${name}/content`, world: `${name}/world3d` } };
}

test("FA-E-39: die Demo lädt genau ihre fünf Räume, ohne Fehler", () => {
  const { content, worlds, errors, world, issues } = loadGame(GAMES.demo);
  assert.deepEqual([[...content.rooms.keys()].sort(), [...worlds.keys()].sort()], [DEMO_ROOMS, DEMO_ROOMS]);
  assert.deepEqual([errors, world.issues, issues], [[], [], []]);
});

test("FA-E-39: ein anderes Spiel lädt 0 Räume und 0 Figuren aus dem Inhalt der Demo, die Angaben der Figuren kommen aus dem Vorrat", (t) => {
  const { dirs } = probe(t), { content, worlds, world, issues } = loadGame(dirs);
  assert.deepEqual([...worlds.keys()], ["probe-zimmer"]);
  assert.deepEqual([content.rooms.size, content.characters.size, issues], [0, 0, []]);
  assert.deepEqual(world.files["world3d/figuren/vita.json"], read("world3d/figuren/vita.json"));
  assert.ok(world.files["world3d/effekte/stimmungen.json"] && world.files["world3d/figurenlook/stufen.json"]);
});

test("FA-E-39: eine eigene Datei des Spiels ersetzt die ganze Datei im Vorrat", (t) => {
  const { dirs, write } = probe(t);
  write("world3d/figuren/vita.json", { eigen: true });
  const { files } = loadGame(dirs).world;
  assert.deepEqual(files["world3d/figuren/vita.json"], { eigen: true });
  assert.deepEqual(files["world3d/figuren/hubert.json"], read("world3d/figuren/hubert.json"));
});

/** Was der Browser bekäme: Vite lädt worldFiles.ts und gameFiles.ts mit seiner echten Konfiguration. */
function inVite(env: Record<string, string>, extra: object = {}) {
  // `extra`: Spiele nur für diesen Lauf. Dafür lädt Node die Konfiguration, von Vite geladen hätte sie eine eigene Liste der Spiele.
  const code = `import { createServer } from "vite";
    const { GAMES } = await import("./tools/lib/games.mjs"); Object.assign(GAMES, ${JSON.stringify(extra)});
    const { default: config } = await import("./vite.config.ts");
    const server = await createServer({ ...config, configFile: false, logLevel: "error", cacheDir: "node_modules/.vite-tests/spielwahl", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
    const { extraOrigins, layerIssues, readWorldFiles, readFigureFiles, readNightLook, readEffectFiles } = await server.ssrLoadModule("/src/world/worldFiles.ts");
    const { readGameFiles } = await server.ssrLoadModule("/src/app/gameFiles.ts"), { files: content, errors, ownFiles, layer } = readGameFiles();
    process.stdout.write(JSON.stringify({ files: readWorldFiles(), figures: Object.keys(readFigureFiles()), look: readNightLook(), effects: Object.keys(readEffectFiles()), content, errors, layer, issues: layerIssues(ownFiles), origins: [...extraOrigins].map(([room, own]) => [room, [...own]]) }));
    await server.close();`;
  const { status, stdout, stderr } = spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ...env } });
  assert.equal(status, 0, stderr);
  return JSON.parse(stdout) as { files: Record<string, unknown>; figures: string[]; look: unknown; effects: string[]; content: Record<string, unknown>; errors: unknown[]; layer?: unknown; issues: unknown[]; origins: [string, [string, string][]][] };
}

test("FA-E-39: der Browser bekommt dieselben Dateien wie Node, für die Demo und für ein anderes Spiel", (t) => {
  const { dirs, write } = probe(t);
  write("world3d/figuren/vita.json", { eigen: true });
  for (const game of [GAMES.demo, dirs]) {
    const { files, figures, look, effects } = inVite({ CONTENT_DIR: game.content, WORLD_DIR: game.world }), node = loadGame(game).world.files;
    assert.deepEqual(files, node);
    assert.ok(figures.includes("vita") && figures.includes("lio"));
    assert.deepEqual(look, read("world3d/figurenlook/stufen.json"));
    assert.deepEqual(effects.sort(), ["world3d/effekte/aufloesungen.json", "world3d/effekte/stimmungen.json", "world3d/effekte/verwandlungen.json"]);
  }
});

/** Den Lösungsweg liest der Browser nie (browserContent.ts). */
const withoutWay = (files: Record<string, unknown>) => Object.fromEntries(Object.entries(files).filter(([file]) => file !== "content/walkthrough.json"));

test("FA-E-52: der Browser legt Kapitel 1 über den Prolog wie Node, Inhalt und 3D-Daten", () => {
  const browser = inVite({ GAME: "kapitel1" }), node = loadGame(GAMES.kapitel1);
  assert.deepEqual([browser.errors, browser.issues, node.errors, node.issues, node.world.issues], [[], [], [], [], []]);
  assert.deepEqual(browser.files, node.world.files);
  assert.deepEqual(withStandIns(browser.content), withoutWay(node.files));
  assert.deepEqual(browser.layer, node.layer);
  assert.deepEqual(new Map(browser.origins.map(([room, own]) => [room, new Map(own)])), node.world.origins, "Meldungen nennen auch im Browser die Beigabe");
  assert.equal(node.world.origins.get("zimmer")?.get("assets.waage"), "world3d/zimmer/beigabe.json");
  assert.ok(node.worlds.has("zimmer") && node.worlds.has("lehrgang") && !node.own.has("zimmer") && node.own.has("lehrgang"));
});

test("FA-E-52: der Browser legt auch drei und vier Ebenen übereinander wie Node", () => {
  addPruefspiele();
  for (const [id, game, things] of [["pruefspiel", PRUEFSPIEL, ["waage", "pruefspiel-krug"]], ["pruefspiel-oben", PRUEFSPIEL_OBEN, ["waage", "pruefspiel-krug", "pruefspiel-schale"]]] as const) {
    const browser = inVite({ GAME: id }, PRUEFSPIELE), node = loadGame(game);
    assert.deepEqual([browser.errors, browser.issues, node.errors, node.issues], [[], [], [], []], id);
    assert.deepEqual(browser.files, node.world.files, id);
    assert.deepEqual(withStandIns(browser.content), withoutWay(node.files), id);
    assert.deepEqual(browser.layer, node.layer);
    assert.deepEqual(new Map(browser.origins.map(([room, own]) => [room, new Map(own)])), node.world.origins, id);
    assert.ok(node.world.origins.get("lehrsaal")!.has("inheritedSignals.klang-saal.pruefspiel.begonnen"), "FA-E-87: Das Prüfspiel setzt ein Signal neu, sonst prüfte der Vergleich das nicht");
    assert.ok(things.every((thing) => node.world.origins.get("zimmer")!.has(`assets.${thing}`)), id);
  }
});
