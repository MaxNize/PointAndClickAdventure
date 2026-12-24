import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import type { Room3D } from "../world/schema.ts";
import { createRoomFrame } from "../world/roomFrame.ts";
import { standardView } from "../world/standardView.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { shotOf } from "./views.ts";

const read = <T>(file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8")) as T;
const ROOMS = ["foyer", "galerie", "werkstatt", "buehne", "maschinenraum"];
const setup = (id: string) => {
  const world = read<Room3D>(`world3d/${id}/base.json`), file = path.join(ROOT, `world3d/${id}/cameras.json`);
  if (fs.existsSync(file)) Object.assign(world, { cameras: { ...world.cameras, ...(JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Room3D>).cameras } });
  const outline = world.frame.outline!, xs = outline.map(([x]) => x * 0.005);
  return { room: { def: read<Room>(`content3d/rooms/${id}/room.json`), view: standardView({ cameras: world.cameras ?? {} }), outline, floorAt: createRoomFrame(world.frame).floorAt }, left: Math.min(...xs), right: Math.max(...xs) };
};

test("FA-E-38: Jeder Raum hat links, mitte, rechts und jede seiner Türen, von links nach rechts und mit dem Blick in den Raum", () => {
  for (const id of ROOMS) {
    const { room, left, right } = setup(id), [a, b, c] = ["links", "mitte", "rechts"].map((n) => shotOf(n, room)!);
    assert.ok(left < a!.to[0] && a!.to[0] < b!.to[0] && b!.to[0] < c!.to[0] && c!.to[0] < right, id);
    for (const s of [a!, b!, c!]) assert.ok(s.from[2] > s.to[2] && s.from.concat(s.to).every(Number.isFinite), id);
    const doors = Object.values(room.def.hotspots ?? {}).flatMap((h) => (h.exit ? [h.exit.room] : []));
    for (const to of doors) assert.ok(shotOf(`tuer-${to}`, room), `${id} nach ${to}`);
    assert.deepEqual(shotOf("tuer", room), shotOf(`tuer-${doors[0]}`, room));
    assert.equal(shotOf("oben", room), undefined);
    assert.equal(shotOf("tuer-keller", room), undefined);
  }
});
