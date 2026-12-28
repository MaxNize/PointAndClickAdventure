// „Bewegung verringern“ an einer Phase (`"calm": "still"`): Was sich an ihr bewegt, steht. Ihr Takt läuft weiter, damit Klänge bleiben.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createRoomDrives, type PhaseHit } from "./drives.ts";
import { createMotions, REST, type NodeOffset } from "./motions.ts";
import { composeRooms } from "./room3d.ts";
import type { Room3D } from "./schema.ts";

type Moves = Pick<Room3D, "phases" | "motions">;
const read = (path: string) => JSON.parse(readFileSync(`${ROOT}kapitel1/world3d/bibliothek/${path}.json`, "utf8"));
const STRIPS = ["pivot:seite", "pivot:seite-2", "pivot:seite-3", "pivot:seite-4"];

const { rooms, issues } = composeRooms({ "world3d/bibliothek/base.json": read("base"), "world3d/bibliothek/pult.json": read("pult"), "world3d/bibliothek/sounds.json": read("sounds") });
const library = rooms.get("bibliothek")!.room;

/** Lage aller Knoten bei `t` Sekunden */
function lie(moves: Moves, t: number, calm?: () => boolean): Map<string, NodeOffset> {
  const out = new Map<string, NodeOffset>(), system = createMotions(moves, calm);
  for (const name of Object.keys(moves.phases)) system.setPhase(name, true, 0, true);
  system.apply(t, out);
  return out;
}
const still = () => true, seconds = Array.from({ length: 97 }, (_, i) => i / 2);

test("FA-E-40: Bei „Bewegung verringern“ liegt die Seite auf dem Pult zu jeder Zeit still, alle vier Streifen gemeinsam", () => {
  assert.deepEqual(issues, []);
  const flat = lie(library, 0), lying = STRIPS.map((n) => flat.get(n)!.rz);
  for (const t of seconds) assert.deepEqual(STRIPS.map((n) => lie(library, t, still).get(n)!.rz), lying, `bei ${t} s`);
  assert.ok(seconds.some((t) => lie(library, t).get(STRIPS[0]!)!.rz !== lying[0]), "Gegenprobe: ohne die Einstellung blättert sie");
  // Trüge die Phase das Feld nicht, flöge die Seite trotz der Einstellung.
  const { rpm, upSec, downSec } = library.phases.lesen!, open = { ...library, phases: { ...library.phases, lesen: { rpm, upSec, downSec } } };
  assert.ok(seconds.some((t) => lie(open, t, still).get(STRIPS[0]!)!.rz !== lying[0]), "Gegenprobe: ohne `calm` blättert sie weiter");
});

test("FA-E-40: Ein anderer Wert als „still“ ist ein Fehler im Raum", () => {
  const pult = read("pult"), wrong = { ...pult, phases: { ...pult.phases, lesen: { ...pult.phases.lesen, calm: "slow" } } };
  assert.deepEqual(composeRooms({ "world3d/bibliothek/base.json": read("base"), "world3d/bibliothek/pult.json": wrong }).issues.filter((i) => i.path === "phases.lesen.calm").map((i) => i.code), ["room3d.invalid"]);
});

test("FA-E-40: Der Klang der Seite bleibt im Takt, auch wenn sie still liegt", () => {
  const heard = (calm: () => boolean) => {
    const hits: string[] = [], drives = createRoomDrives(library, { hotspots: {} } as Room, ({ key }: PhaseHit) => void hits.push(`${key} ${drives.time.toFixed(1)}`), undefined, calm);
    drives.sync({ flags: new Set(), inventory: new Map() }, { snap: true });
    for (let i = 0; i < 480; i++) drives.update(0.1);
    return { hits: hits.filter((h) => /seite-fliegt|fabula/.test(h)), turns: drives.phase("lesen").turns };
  };
  const calm = heard(still);
  assert.equal(calm.hits.length, 6);
  assert.deepEqual(calm, heard(() => false));
});

test("FA-E-40: Wer „Bewegung verringern“ im Spiel umschaltet, sieht es im nächsten Bild", () => {
  let on = false;
  const drives = createRoomDrives(library, { hotspots: {} } as Room, undefined, undefined, () => on), angle = () => drives.offsets.get(STRIPS[0]!)!.rz;
  drives.sync({ flags: new Set(), inventory: new Map() }, { snap: true });
  const lying = angle();
  drives.update(0.19 * 48 + 1);
  const flying = angle();
  assert.notEqual(flying, lying);
  on = true; drives.update(0); assert.equal(angle(), lying);
  on = false; drives.update(0); assert.equal(angle(), flying);
});

test("FA-E-40: `spin`, `geared` und `cycle` an derselben Phase stehen gemeinsam, ohne `calm` dreht sich alles wie bisher", () => {
  const base = { rpm: 10, upSec: 0, downSec: 0 };
  const moves = (calm?: "still"): Moves => ({
    phases: { werk: { ...base, ...(calm && { calm }) }, frei: base },
    motions: {
      rad: { type: "spin", node: "pivot:rad", rpm: 20, phase: "werk" }, ritzel: { type: "geared", node: "pivot:ritzel", from: "rad", ratio: -2 },
      hub: { type: "cycle", node: "pivot:hub", phase: "werk", channel: "y", keys: [[0, 0], [0.5, 1], [1, 0]] },
      daneben: { type: "spin", node: "pivot:daneben", rpm: 10, phase: "frei" },
    },
  });
  const quiet = lie(moves("still"), 1.7, still), wild = lie(moves(), 1.7);
  for (const node of ["pivot:rad", "pivot:ritzel", "pivot:hub"]) { assert.deepEqual({ ...quiet.get(node)! }, { ...REST, rz: quiet.get(node)!.rz * 0 }, node); assert.notDeepEqual(wild.get(node), quiet.get(node), node); }
  assert.deepEqual(quiet.get("pivot:daneben"), wild.get("pivot:daneben"), "Eine andere Phase bleibt unberührt");
  assert.deepEqual(lie(moves(), 1.7, still), wild, "Ohne `calm` ändert die Einstellung nichts");
});
