// Der Kellerflügel lebt vom Hören: An jeder Kreuzung steht jede Richtung auch als Text da, und wer dem lautesten Geräusch seiner Art folgt, ist richtig.
import assert from "node:assert/strict";
import test from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay } from "../../tools/lib/ways.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel2), ROOM = "kellerfluegel", world = game.worlds.get(ROOM)!, { def } = game.content.rooms.get(ROOM)!;
const MOUTHS = ["hotspot-muendung-links", "hotspot-muendung-mitte", "hotspot-muendung-rechts"], CROSSINGS = [1, 2, 3, 4].map((n) => `k2.r07.kreuzung-${n}`);
const START = ["kapitel1.begonnen", "kapitel2.begonnen", "zeit.s4w7", "k2.r07.begonnen"];

/** Was man mit diesen Flags hört, ohne Hall und Schritte */
function heard(flags: string[]) {
  const drives = createRoomDrives(world, def);
  drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
  return Object.entries(world.sounds).filter(([key]) => key !== "hall" && key !== "boden" && drives.isOn("sounds", key)).map(([, s]) => ({ sound: s.sound, node: s.node, ...s.caption! }));
}
/** Welche Flags nach dem Gang in diese Mündung gelten */
function after(crossing: string, target: string): readonly string[] {
  let flags: readonly string[] = [];
  playWay(game, { schemaVersion: 1, from: { room: ROOM, player: { x: 420, y: 1250, facing: "back" }, flags: [...START, crossing] }, steps: [{ do: "exit", target }], expect: { flags: [crossing] } }, (s: { flags: readonly string[] }) => { flags = s.flags; });
  return flags;
}

test("FA-E-73: An jeder Kreuzung hat jede Richtung genau ein Geräusch mit Text", () => {
  for (const crossing of CROSSINGS) {
    const all = heard([...START, crossing]);
    assert.deepEqual(all.map((h) => h.node?.replace("hotspot:", "")).sort(), MOUTHS, crossing);
    assert.ok(all.every((h) => h.text), crossing);
  }
});

test("FA-E-83: An jeder Kreuzung führt genau eine Richtung weiter, und ein Echo ist dort leiser als das Original", () => {
  for (const crossing of CROSSINGS) {
    const right = MOUTHS.filter((m) => !after(crossing, m).includes(crossing)), all = heard([...START, crossing]);
    assert.equal(right.length, 1, crossing);
    const original = all.find((h) => h.node === `hotspot:${right[0]}`)!;
    for (const h of all) if (h !== original) assert.ok(h.sound === original.sound ? h.loud < original.loud : h.loud <= original.loud, `${crossing}: ${h.text}`);
  }
});

test("FA-E-73: Kehren die Schritte um, werden sie mit jeder Handlung lauter, und beim Horchen ist es still", () => {
  const steps = [[], ["schritt-1"], ["schritt-1", "in-nische", "versteckt"]].map((more) => heard([...START, ...["umkehr", "kommt", ...more].map((f) => `k2.r07.${f}`)]));
  assert.deepEqual(steps.map((all) => all.map((h) => h.loud)), [[1], [2], [3]]);
  assert.deepEqual(heard([...START, "k2.r07.horcht"]), []);
});
