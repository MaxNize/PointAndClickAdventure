// Klang im Salon: draußen nur Wind, drinnen fast nichts, dazu die Tür, wenn der Professor geht und kommt. Ohne Browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { BLOCKS } from "../features/sound/blocks/index.ts";
import { planRoom } from "../features/sound/cues.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel2!), room = worlds.get("anwesen")!, { def } = content.rooms.get("anwesen")!;
const OUTSIDE = "szene.s3w20-fassade.aussen", GONE = "k2.anwesen.gutta-fort", SHUT = "szene.s3w20-gutta-geht.draussen", BACK = "k2.anwesen.gutta-da";
/** Was mit diesen Flags angeschaltet ist, ohne Hall und Schritte */
function on(...flags: string[]): string[] {
  const drives = createRoomDrives(room, def);
  drives.sync({ flags: new Set(["zeit.s3w20", ...flags]), inventory: new Map() }, { snap: true });
  return Object.keys(room.sounds).filter((k) => !["hall", "boden", "teppich"].includes(k) && drives.isOn("sounds", k)).sort();
}

test("FA-E-36: Vor dem Anwesen klingt nur der Wind, im Salon nur der Raumton", () => {
  assert.deepEqual([on(OUTSIDE), on()], [["wind"], ["raumton"]]);
  const { loops, floors, timed, named } = planRoom(room);
  assert.deepEqual([loops.map((c) => c.key).sort(), floors.map((c) => [c.key, c.def.sound, c.def.node]), timed.length, named.size], [["raumton", "wind"], [["boden", "boden-dielen", undefined], ["teppich", "boden-teppich", "pivot:teppich"]], 0, 0]);
});
test("FA-E-36: Die Salontür geht auf, wenn der Professor geht, fällt erst danach zu und klingt bei seiner Rückkehr einmal", () => {
  assert.deepEqual([on(GONE), on(GONE, SHUT), on(GONE, BACK)], [["gutta-geht", "raumton"], ["gutta-draussen", "gutta-geht", "raumton"], ["gutta-geht", "gutta-kommt", "raumton"]]);
  for (const key of ["gutta-geht", "gutta-draussen", "gutta-kommt"]) {
    assert.equal(room.sounds[key]!.node, "hotspot:hotspot-tuer", key);
    assert.equal(BLOCKS[room.sounds[key]!.sound]!.kind, "hit", key);
  }
  const { scenes } = JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel2/world3d/anwesen/szenen.json"), "utf8")), { draussen } = scenes["s3w20-gutta-geht"].marks;
  // Das Türblatt ist nach zwei Sekunden offen (`zimmertuer-auf`), vorher darf es nicht zufallen
  assert.ok(draussen.mark === "fort" && draussen.after >= 2 && draussen.after < BLOCKS["zimmertuer-auf"]!.seconds);
});
