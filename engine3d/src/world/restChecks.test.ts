// Prüfung der Ruheplätze (FA-E-51), je Regel eine fehlerhafte Angabe. Alle Räume stehen hier als Daten, keiner braucht ein Modell.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { DESK, SEAT } from "../../assets-src/kit/benches.ts";
import roomStep from "../../tools/check/steps/room3d.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { formatIssue } from "./issues.ts";
import { checkRests } from "./restChecks.ts";
import type { Rest } from "./restPose.ts";
import { composeRooms } from "./room3d.ts";

const BENCH = { height: 0.56, clear: 0.55, desk: { height: 0.79, edge: 0.23 } };
const FILE = "world3d/saal/plaetze.json", PLACES = "content/rooms/saal/room.json";
/** Begehbar ist nur der Gang rechts, x von 800 bis 1200 */
const walkable = { outer: [[800, 0], [1200, 0], [1200, 1000], [800, 1000]] };
const sit = (character: string, rest?: string, more: object = {}) => ({ character, x: 700, y: 500, facing: "back", walkTo: { x: 900, y: 500 }, verbs: { look: [] }, ...(rest && { rest }), ...more });
const flag = (name: string) => ({ visibleIf: { flag: name } }), without = (name: string) => ({ visibleIf: { not: { flag: name } } });

const composed = (rests: object) => composeRooms({
  "world3d/saal/base.json": { schemaVersion: 1, id: "saal", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "bank" }] },
  [FILE]: { schemaVersion: 1, rests },
});
function check(rests: object, characters: object[]) {
  const { rooms, issues } = composed(rests);
  assert.deepEqual(issues.map(formatIssue), []);
  return checkRests(rooms.get("saal")!, { walkable, characters } as unknown as Room).map((i) => `${i.file} › ${i.path} (${i.code})`);
}

test("FA-E-51: ein Raum ohne Ruheplatz meldet nichts, ein Sitz ohne Figur auch nicht", () => {
  assert.deepEqual(check({}, [sit("anna")]), []);
  assert.deepEqual(check({ bank: BENCH }, []), []);
});

test("FA-E-51: ein vollständiger Ruheplatz passt, und die Haltung nimmt ihn, wie er dasteht", () => {
  const full = { ...BENCH, depth: 0.32, turn: 25, leave: [840, 500] };
  assert.deepEqual(check({ bank: full, stuhl: { height: 0.46 } }, [sit("anna", "bank"), sit("ben", "stuhl")]), []);
  const rest: Rest = composed({ bank: full }).rooms.get("saal")!.room.rests["bank"]!;
  assert.deepEqual(rest, full);
});

test("FA-E-51: fehlt der Ruheplatz im Raum, nennt die Meldung den nächsten Namen (room3d.rest-missing)", () => {
  assert.deepEqual(check({ "bank-1": BENCH }, [sit("ben"), sit("anna", "bank-2")]), [`${PLACES} › characters[1].rest (room3d.rest-missing)`]);
  const message = checkRests(composed({ "bank-1": BENCH }).rooms.get("saal")!, { walkable, characters: [sit("anna", "bank-2")] } as unknown as Room)[0]!.message;
  assert.match(message, /„bank-2“ steht in world3d\/saal nicht unter „rests“.*Meintest du „bank-1“\?$/);
});

test("FA-E-51: Maße, in denen niemand sitzen kann, sind ein Fehler, die Grenzen selbst noch nicht (room3d.rest-fit)", () => {
  const fields = (rest: object) => check({ bank: rest }, [sit("anna", "bank")]);
  const wrong = (field: string) => [`${FILE} › rests.bank.${field} (room3d.rest-fit)`];
  assert.deepEqual(fields({ height: 0.29 }), wrong("height"));
  assert.deepEqual(fields({ height: 0.71 }), wrong("height"));
  assert.deepEqual(fields({ ...BENCH, desk: { height: 0.73, edge: 0.23 } }), wrong("desk.height"), "17 cm über dem Sitz");
  assert.deepEqual(fields({ ...BENCH, desk: { height: 0.87, edge: 0.23 } }), wrong("desk.height"), "31 cm über dem Sitz");
  assert.deepEqual(fields({ ...BENCH, clear: 0.44 }), wrong("clear"));
  for (const height of [0.3, 0.7]) for (const over of [0.18, 0.3]) assert.deepEqual(fields({ height, clear: 0.45, desk: { height: height + over, edge: 0.23 } }), []);
});

test("FA-E-51: Zentimeter statt Meter fallen bei jedem Maß auf (room3d.rest-fit)", () => {
  const fields = (rest: object) => check({ bank: rest }, [sit("anna", "bank")]), wrong = (field: string) => [`${FILE} › rests.bank.${field} (room3d.rest-fit)`];
  assert.deepEqual(fields({ height: 56 }), wrong("height"));
  assert.deepEqual(fields({ ...BENCH, depth: 29 }), wrong("depth"));
  assert.deepEqual(fields({ ...BENCH, clear: 55 }), wrong("clear"));
  assert.deepEqual(fields({ ...BENCH, desk: { height: 79, edge: 0.23 } }), wrong("desk.height"));
  assert.deepEqual(fields({ ...BENCH, desk: { height: 0.79, edge: 23 } }), wrong("desk.edge"));
  assert.deepEqual(fields({ ...BENCH, depth: 0.61, desk: { height: 0.79, edge: 0.36 } }), [...wrong("depth"), ...wrong("desk.edge")], "knapp darüber");
  assert.deepEqual(fields({ ...BENCH, depth: 0.6, clear: 2, desk: { height: 0.79, edge: 0.35 } }), [], "die Grenzen selbst");
});

test("FA-E-51: die Bänke des Lehrsaals halten diese Maße ein", () => {
  assert.deepEqual(check({ bank: { height: SEAT.top, desk: { height: DESK.top, edge: 0.23 } } }, [sit("anna", "bank")]), []);
});

test("FA-E-51: aufstehen führt auf den Weg und höchstens 0,8 m weit (room3d.rest-leave)", () => {
  const leave = (at: [number, number], ...who: object[]) => check({ bank: { ...BENCH, leave: at } }, who.length ? who : [sit("anna", "bank")]);
  const wrong = `${FILE} › rests.bank.leave (room3d.rest-leave)`;
  assert.deepEqual(leave([760, 500]), [wrong], "nah genug, aber zwischen den Bänken");
  assert.deepEqual(leave([870, 500]), [wrong], "auf dem Weg, aber 85 cm entfernt");
  assert.deepEqual(leave([860, 500]), [], "genau 80 cm");
  assert.deepEqual(leave([860, 500], sit("anna", "bank", flag("a")), sit("anna", "bank", { x: 600 })), [wrong], "zählt für jeden Platz, der den Sitz nennt");
  assert.deepEqual(leave([860, 500], sit("anna", "bank"), sit("ben", undefined, { x: 100 })), []);
});

test("FA-E-51: zwei Figuren sitzen nie zugleich auf einem Ruheplatz, soweit die Bedingungen es zeigen (room3d.rest-twice)", () => {
  const twice = (...who: object[]) => check({ bank: BENCH, stuhl: { height: 0.5 } }, who), at = (i: number) => [`${PLACES} › characters[${i}].rest (room3d.rest-twice)`];
  assert.deepEqual(twice(sit("anna", "bank"), sit("ben", "bank")), at(1), "beide immer");
  assert.deepEqual(twice(sit("anna", "bank"), sit("ben", "bank", flag("a"))), at(1), "Ben nie ohne Anna");
  assert.deepEqual(twice(sit("anna", "bank", flag("a")), sit("ben", "bank", flag("a"))), at(1), "dasselbe Flag");
  assert.deepEqual(twice(sit("anna", "bank"), sit("ben", "stuhl")), []);
  assert.deepEqual(twice(sit("anna", "bank", flag("a")), sit("ben", "bank", without("a"))), [], "nacheinander");
  assert.deepEqual(twice(sit("anna", "bank", flag("woche1")), sit("ben", "bank", flag("woche2"))), [], "das zeigen die Bedingungen nicht sicher");
  assert.deepEqual(twice(sit("anna", "bank", flag("a")), sit("anna", "bank")), [], "dieselbe Figur ist nur einmal da");
  assert.deepEqual(twice(sit("anna", undefined, flag("a")), sit("anna", "bank"), sit("ben", "bank", flag("a"))), [], "Anna steht auf, bevor Ben kommt");
});

test("FA-E-51: unbekannte Felder und unmögliche Werte lehnt schon das Schema ab, und Ruheplätze stehen nie in effekte.json", () => {
  const codes = (rest: object, file = FILE) => composeRooms({ "world3d/saal/base.json": { schemaVersion: 1, id: "saal", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "bank" }] }, [file]: { schemaVersion: 1, rests: { bank: rest } } }).issues.map((i) => i.code);
  for (const wrong of [{}, { height: 0 }, { ...BENCH, hoehe: 1 }, { ...BENCH, depth: 0 }, { ...BENCH, turn: 120 }, { ...BENCH, leave: [1] }, { ...BENCH, desk: { height: 0.79 } }]) assert.deepEqual(codes(wrong), ["room3d.invalid"], JSON.stringify(wrong));
  assert.deepEqual(codes(BENCH), []);
  assert.deepEqual(codes(BENCH, "world3d/saal/effekte.json"), ["room3d.effects-only"]);
});

test("FA-E-51: der Prüfschritt room3d meldet einen Ruheplatz, den es nicht gibt, und nimmt einen neuen nur aus JSON", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ruhe-")), places = path.join(dir, "content3d/rooms/werkstatt/room.json");
  t.after(() => fs.rmSync(dir, { recursive: true }));
  for (const d of ["content3d", "world3d"]) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  const room = JSON.parse(fs.readFileSync(places, "utf8"));
  room.characters[0].rest = "hocker";
  fs.writeFileSync(places, JSON.stringify(room));
  const { errors } = await roomStep.run({ root: dir });
  assert.equal(errors.length, 1);
  assert.match(errors[0]!, /characters\[0\]\.rest: .*\(room3d\.rest-missing\)$/);
  fs.writeFileSync(path.join(dir, "world3d/werkstatt/plaetze.json"), JSON.stringify({ schemaVersion: 1, rests: { hocker: { height: 0.5 } } }));
  assert.deepEqual((await roomStep.run({ root: dir })).errors, []);
});
