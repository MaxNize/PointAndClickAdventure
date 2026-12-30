// Halle in Kapitel 3: Was Kapitel 2 schaltet, setzt Kapitel 3 zusammen neu. Kellertür, Flammen und Klang folgen Licht und Text.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), world = game.worlds.get("halle")!, room = game.content.rooms.get("halle")!.def;
const begun = (...chapters: number[]) => chapters.map((n) => `kapitel${n}.begonnen`);
/** Was an ist, wenn diese Flags gelten */
function state(flags: Iterable<string>) {
  const drives = createRoomDrives(world, room);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); drives.update(0);
  const shown = (name: string) => (drives.shown.get(`part:${name}`) ?? 1) > 0;
  return { sun: ["sonne", "abendsonne", "mond"].filter((name) => drives.lightLevel(name) > 0).join(), flames: shown("halle-flammen"), door: ["halle-tuer-zu", "halle-tuer-offen", "halle-spalt"].filter(shown).join() };
}
const visits: string[][] = [];
for (const { way } of readWays(path.join(ROOT, "kapitel3/wege"))) playWay(game, way, ({ room: id, flags }) => { if (id === "halle") visits.push([...flags]); });

test("FA-E-34: In Kapitel 3 brennen die Flammen der Halle genau dann, wenn die Abendsonne scheint", () => {
  assert.ok(visits.length > 10, `nur ${visits.length} Stände`);
  const seen = new Set<string>();
  for (const flags of visits) { const { sun, flames } = state(flags); seen.add(sun); assert.equal(flames, sun === "abendsonne", `${sun}: ${flags.filter((f) => /^(zeit|k3\.w)/.test(f)).join(", ")}`); }
  assert.deepEqual([...seen].sort(), ["abendsonne", "mond"]);
});

test("FA-E-32: In Kapitel 3 steht die Kellertür offen, wenn der Text es sagt, und sonst zu", () => {
  const door = (...flags: string[]) => state([...begun(2, 3), ...flags]).door;
  assert.equal(door("zeit.s5ferien"), "halle-tuer-zu");
  assert.equal(door("zeit.s6w1"), "halle-tuer-zu");
  assert.equal(door("zeit.s6w1", "k3.w1.vorbei"), "halle-tuer-offen");
  assert.equal(door("zeit.s6w4", "k3.w1.vorbei", "k3.w4.nacht"), "halle-tuer-zu");
  for (const who of ["honor", "semper", "gloria"]) assert.equal(door("zeit.s6w4", "k3.w1.vorbei", "k3.w4.nacht", `board.k3-weg.at.${who}.keller`), "halle-tuer-offen", who);
  for (const flags of visits) assert.match(state(flags).door, /^halle-tuer-(zu|offen)$/);
});

test("FA-E-55: Wind und Lampe der Halle klingen in Kapitel 3 zur selben Zeit wie ihr Licht", () => {
  const { signals } = world;
  for (const [sound, light] of [["klang-abend", "abend"], ["klang-nacht", "nacht"], ["abend-flammen", "abend"]] as const) assert.deepEqual(signals[sound]!.when, signals[light]!.when, sound);
});

test("FA-E-34: Sockellampe und Schwellenglut leuchten in Kapitel 3 mit ihrem Flag und sonst nicht", () => {
  const level = (light: string, ...flags: string[]) => { const drives = createRoomDrives(world, room); drives.sync({ flags: new Set([...begun(2, 3), ...flags]), inventory: new Map() }, { snap: true }); drives.update(0); return drives.lightLevel(light); };
  for (const [light, flag] of [["sockellampe", "k3.abschied"], ["schwellenglut", "k3.w1.glut"]] as const) { assert.equal(level(light), 0, light); assert.equal(level(light, flag), 1, light); }
  // Ohne Lampe auf dem Sockel auch kein Schein: dieselbe Bedingung wie das Raumteil `k3-lampe`
  assert.equal(level("sockellampe", "k3.abschied", "rettung.regina"), 0);
});
