// Gerüst für 3D-Inhalte (FA-DEV-09): Raum, Figur und Gegenstand landen in einer Kopie des Hauptspiels und bestehen die Prüfschritte
// `inhalt` und `room3d` mit 0 Fehlern. Gebaute Modelle kennt die Kopie nicht, wie die CI vor dem Bau.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import type { Point } from "@engine/core/schema/index.ts";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import { deliveryFiles } from "../../assets-src/kit/import/delivery.ts";
import { PERSON_FILES } from "../../assets-src/kit/import/placeholder.ts";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { greyHull } from "../../assets-src/kit/greyHull.ts";
import { loadGame } from "../../src/world/loadGame.ts";
import { SHARED } from "../../src/world/stock.ts";
import * as checks from "../check/run.mjs";
import { ROOT } from "../lib/alias.mjs";
import { gameNamed } from "../lib/games.mjs";
import { writePlan } from "./files.ts";
import { parseSize } from "./room.ts";
import { planOf, report } from "./run.ts";
import { enterLines } from "./testEnter.ts";

/** Die Typen nennen nur `runSteps`. */
const { loadSteps } = checks as unknown as { loadSteps(dir: string): Promise<checks.Step[]> };
const STEPS = (await loadSteps(path.join(ROOT, "tools/check/steps"))).filter((s) => ["inhalt", "room3d"].includes(s.name));
const GAME = gameNamed("hauptspiel"), PAGE = "docs/handbuch/11-geruest.md";

function project(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "neu-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of [GAME.content, GAME.world, ...SHARED.map((s) => `world3d/${s}`)]) fs.cpSync(path.join(ROOT, dir), path.join(root, dir), { recursive: true });
  const text = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
  return {
    root, text, json: (file: string) => JSON.parse(text(file)),
    /** Wie auf der Konsole: anlegen, dann die gezeigten Zeilen eintragen. `enter: false` lässt das aus. */
    neu(line: string, { enter = true } = {}) { const plan = planOf(line.split(" "), root), shown = report(writePlan(root, plan), plan); if (enter) enterLines(root, shown); return shown; },
    async errors() { const found: string[] = []; for (const s of STEPS) found.push(...(await s.run({ root })).errors); return found; },
    files: () => (fs.readdirSync(root, { recursive: true }) as string[]).sort(),
  };
}
const codes = (errors: string[]) => new Set(errors.map((e) => /\(([a-z0-9.-]+)\)$/.exec(e)?.[1]));

/** Vom Ankunftsort kommt die Spielfigur zu jedem Ziel. */
function reachesAll(root: string, id: string) {
  const { walkable, spawns, hotspots = {}, items = [], characters = [] } = loadGame(GAME, root).content.rooms.get(id)!.def, at = (p: { x: number; y: number }): Point => [p.x, p.y];
  for (const from of Object.values(spawns)) for (const { walkTo } of [...Object.values(hotspots), ...items, ...characters]) assert.ok(walkTo && findPath(walkable, at(from), at(walkTo)).ok, `${id}: ${JSON.stringify(walkTo)}`);
}

test("FA-DEV-09: das Beispiel im Handbuch entsteht aus seinen Befehlen und besteht Inhalt und Räume mit 0 Fehlern", async (t) => {
  const { root, neu, errors, json } = project(t), lines = [...fs.readFileSync(path.join(ROOT, PAGE), "utf8").matchAll(/^npm run neu -- (.+?)\r?$/gm)].map((m) => m[1]!.trim());
  assert.deepEqual(lines.map((l) => l.split(" ")[0]), ["raum", "figur", "gegenstand"], "das Handbuch zeigt je Art einen Befehl");
  assert.deepEqual(await errors(), [], "schon das Hauptspiel ohne Gerüst ist nicht grün");
  for (const line of lines) neu(line);
  assert.deepEqual(await errors(), []);
  const room = lines[0]!.split(" ")[1]!, def = json(`${GAME.content}/rooms/${room}/room.json`);
  assert.deepEqual([def.characters.length, def.items.length], [1, 1]);
  reachesAll(root, room);
});

test("FA-DEV-09: ein Raum ohne Tür besteht die Prüfung sofort, ohne eine Zeile von Hand", async (t) => {
  const { neu, errors } = project(t), shown = neu("raum probe-leer --groesse 12,5x8x5", { enter: false });
  assert.doesNotMatch(shown, /trägst du selbst ein/);
  assert.deepEqual(await errors(), []);
});

for (const next of ["korridor", "zimmer", "pruefungssaal"]) test(`FA-DEV-09: die Tür nach „${next}“ sitzt in beiden Räumen an derselben Stelle`, async (t) => {
  const { root, neu, errors } = project(t);
  neu(`raum probe-neben --groesse 5x4x3 --tuer ${next}`);
  assert.deepEqual(await errors(), []);
  reachesAll(root, "probe-neben");
  reachesAll(root, next);
});

test("FA-DEV-09: an einem gerade erst angelegten Raum passt eine Tür in jede sichtbare Wand", async (t) => {
  const { neu, errors, json } = project(t);
  neu("raum probe-mitte --groesse 8x7x3");
  for (const n of [1, 2, 3]) neu(`raum probe-rand-${n} --groesse 4x3x3 --tuer probe-mitte`);
  assert.deepEqual(await errors(), []);
  const turns = json(`${GAME.world}/probe-mitte/base.json`).assets.filter((a: { id: string }) => a.id.startsWith("tuer-")).map((a: { rotationY: number }) => a.rotationY);
  assert.deepEqual(new Set(turns), new Set([180, -90, 90]));
});

test("FA-DEV-09: ohne die Zeilen im Nachbarraum ist die Prüfung rot, ebenso mit einer verschobenen Tür", async (t) => {
  const { root, neu, errors, json } = project(t), base = `${GAME.world}/korridor/base.json`, shown = neu("raum probe-neben --groesse 5x4x3 --tuer korridor", { enter: false });
  assert.deepEqual(codes(await errors()), new Set(["content.ref-missing", "room3d.door-single"]));
  assert.deepEqual(enterLines(root, shown), [`${GAME.content}/rooms/korridor/room.json`, base]);
  assert.deepEqual(await errors(), []);
  const moved = json(base);
  moved.assets.at(-1).at[0] += 20;
  fs.writeFileSync(path.join(root, base), JSON.stringify(moved));
  assert.deepEqual(codes(await errors()), new Set(["room3d.door-offset"]));
});

test("FA-DEV-09: Figur und Gegenstand gehen auch ohne Raum, jede Datei nennt die neue ID", async (t) => {
  const { neu, errors, json, text } = project(t);
  neu("figur probe-gast");
  neu("gegenstand probe-ding");
  assert.deepEqual(await errors(), []);
  assert.deepEqual([`${GAME.content}/characters/probe-gast/character.json`, `${GAME.world}/figuren/probe-gast.json`, `${GAME.content}/items/probe-ding/item.json`].map((f) => json(f).id), ["probe-gast", "probe-gast", "probe-ding"]);
  assert.match(text("assets-src/probe-gast/index.ts"), /placeholderFigure\("probe-gast", \{ stoff: "umriss" \}\)/);
});

test("FA-DEV-09: was es schon gibt, bleibt unverändert (scaffold.exists)", (t) => {
  const { root, neu, files, text } = project(t);
  neu("raum probe-raum --groesse 5x4x3");
  neu("figur probe-gast");
  fs.mkdirSync(path.join(root, "assets-src/tuer-probe-tuer"), { recursive: true });
  const before = files(), korridor = text(`${GAME.content}/rooms/korridor/room.json`);
  for (const line of ["raum korridor --groesse 5x4x3", "raum probe-raum --groesse 5x4x3", "raum probe-tuer --groesse 5x4x3", "figur probe-gast", "figur unbekannte-person", "gegenstand zinnkopf"]) assert.throws(() => neu(line), /^Error: scaffold\.exists: /, line);
  assert.deepEqual([files(), text(`${GAME.content}/rooms/korridor/room.json`)], [before, korridor]);
});

test("FA-DEV-09: ein falscher Aufruf nennt seinen Fehlercode und legt nichts an", (t) => {
  const { root, neu, files } = project(t), before = files();
  const wrong: [string, string][] = [
    ["raum", "scaffold.usage"], ["raum a b", "scaffold.usage"], ["raum a --farbe rot", "scaffold.usage"], ["figur a --groesse 5x4x3", "scaffold.usage"], ["requisite a", "scaffold.kind-unknown"],
    ["figur Alte_Frau", "scaffold.id-invalid"], ["gegenstand ../raus", "scaffold.id-invalid"], ["raum a", "scaffold.size-invalid"], ["raum a --groesse 5x4", "scaffold.size-invalid"], ["raum a --groesse 5xvierx3", "scaffold.size-invalid"], ["raum a --groesse 2x4x3", "scaffold.size-invalid"],
    ["raum a --groesse 5x4x3 --tuer keller", "scaffold.room-unknown"], ["figur a --raum keller", "scaffold.room-unknown"], ["raum a --groesse 5x4x3 --tuer vorplatz", "scaffold.no-wall"],
    ["raum a --groesse 5x4x3 --spiel demo", "game.derived"], ["raum a --groesse 5x4x3 --spiel nichts", "game.unknown"],
  ];
  for (const [line, code] of wrong) assert.throws(() => neu(line), (e: Error) => e.message.startsWith(`${code}: `), `${line} → ${code}`);
  const file = path.join(root, GAME.content, "rooms/zimmer/room.json"), room = JSON.parse(fs.readFileSync(file, "utf8"));
  room.walkable = { outer: [[400, 300], [500, 300], [500, 400], [400, 400]] };
  fs.writeFileSync(file, JSON.stringify(room));
  assert.throws(() => neu("figur a --raum zimmer"), /scaffold\.no-place: /);
  assert.deepEqual(files(), before);
  assert.deepEqual(parseSize("6X4,5x3.2"), [6, 4.5, 3.2]);
});

test("FA-DEV-09: Hülle und Platzhalter-Figur sind baubar", async () => {
  const { report: built } = await buildAsset(greyHull({ id: "probe-huelle", size: [6, 4.5, 3.2], door: 3 }));
  assert.ok(built.nodes);
  // Fehlt hier eine Datei, bricht jeder Bau eines Platzhalters ab (tools/lib/watchReads.mjs).
  const named = PERSON_FILES.map((u) => path.posix.basename(u.pathname));
  assert.deepEqual([...deliveryFiles("unbekannte-person"), "HERKUNFT.md", "anpassung.json"].filter((f) => !named.includes(f)), []);
  assert.ok(PERSON_FILES.every((u) => fs.existsSync(u)));
});
