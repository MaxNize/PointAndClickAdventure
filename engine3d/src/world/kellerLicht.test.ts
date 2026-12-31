// Licht und Bild im Kellerflügel: Alle drei Bögen sind gleich gut zu sehen, und die Flamme brennt mit ihrer Lampe.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

type Game = "kapitel2" | "kapitel3";
const ROOM = "kellerfluegel", SIDES = ["links", "mitte", "rechts"], KINDS = ["a", "b", "c"];
const K2 = ["zeit.s4w7", "kapitel2.begonnen", "k2.r07.begonnen"], K3 = [...K2, "k2.r07.geloest", "kapitel3.begonnen"], NIGHT = [...K3, "zeit.s6w4", "k3.w4.nacht"];
const CROSSINGS: Record<Game, string[][]> = { kapitel2: [1, 2, 3, 4].map((n) => [...K2, `k2.r07.kreuzung-${n}`]), kapitel3: [1, 2, 3].map((n) => [...NIGHT, `k3.r03.u2.kreuzung-${n}`]) };
const games = { kapitel2: loadGame(GAMES.kapitel2), kapitel3: loadGame(GAMES.kapitel3) };
function drivesAt(name: Game, flags: string[]) {
  const { worlds, content } = games[name], drives = createRoomDrives(worlds.get(ROOM)!, content.rooms.get(ROOM)!.def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  return drives;
}

test("FA-E-83: Jede Fassung der Gänge kommt in jedem Kapitel an jeder Mündung vor", () => {
  for (const [name, all] of Object.entries(CROSSINGS)) {
    const seen = all.flatMap((flags) => { const { shown } = drivesAt(name as Game, flags); return SIDES.flatMap((side) => KINDS.map((k) => `${side}-${k}`)).filter((k) => (shown.get(`part:gang-${k}`) ?? 1) > 0); });
    assert.deepEqual([...new Set(seen)].sort(), SIDES.flatMap((side) => KINDS.map((k) => `${side}-${k}`)).sort(), name);
  }
});

test("FA-E-34: Das Licht von vorn trifft alle Mündungen gleich und brennt in jedem Zustand", () => {
  const { position, target, type, bake, layer } = games.kapitel2.worlds.get(ROOM)!.lights!.vorlicht as { position: number[]; target: number[]; type: string; bake: string; layer?: string };
  assert.deepEqual([type, bake, layer], ["sun", "none", undefined]); // parallel, in Echtzeit: Gebackenes erreicht geschaltete Teile nicht
  assert.equal(position[0], target[0]);
  for (const [name, all] of Object.entries(CROSSINGS)) for (const flags of all) assert.equal(drivesAt(name as Game, flags).lightLevel("vorlicht"), 1, flags.at(-1));
});

test("FA-E-34: In Kapitel 3 brennt die Flamme genau dann, wenn die Fackel leuchtet", () => {
  for (const flags of [K3, NIGHT, ...CROSSINGS.kapitel3, [...K3, "zeit.s5ferien"], [...K3, "zeit.s6w2"], [...NIGHT, "k3.keller.takt-a"]]) {
    const drives = drivesAt("kapitel3", flags), lit = drives.lightLevel("fackel") > 0;
    assert.equal((drives.shown.get("part:k3-fackel-flamme") ?? 1) > 0, lit, flags.at(-1));
    assert.equal(drives.lightLevel("fackelschein") > 0, lit, flags.at(-1));
  }
});
