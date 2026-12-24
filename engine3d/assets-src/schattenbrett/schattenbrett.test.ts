// Verabredungen des Schattenbretts: Der leere Umriss passt zur Ölkanne und glimmt nur kurz, wenn Lio sie aufhebt.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { BufferGeometry } from "three";
import type { Mesh } from "three";
import type { Room } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { createRoomDrives } from "../../src/world/drives.ts";
import { composeRooms } from "../../src/world/room3d.ts";
import { createKit, type AssetDef } from "../kit/index.ts";
import { canShadow, shadowOf } from "./silhouette.ts";

const CAN = `${ROOT}assets-src/oelkanne/index.ts`;

test("FA-E-32: der leere Umriss passt zur Silhouette der Ölkanne", { skip: fs.existsSync(CAN) ? false : "oelkanne ist nicht da" }, async () => {
  const { default: can } = await import(`file:///${CAN}`) as { default: AssetDef }, root = await can.build(createKit("oelkanne").kit), parts: BufferGeometry[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { if ((o as Mesh).isMesh && o.parent?.name !== "part:tropfen" && !o.name.startsWith("hotspot:")) parts.push((o as Mesh).geometry.clone().applyMatrix4(o.matrixWorld)); });
  const real = shadowOf(...parts), drawn = canShadow(createKit("schattenbrett").kit), both = real.intersect(drawn).area();
  const share = both / (real.area() + drawn.area() - both);
  assert.ok(share > 0.95, `nur ${(share * 100).toFixed(1)} % deckungsgleich`);
  // Die Kanne verdeckt nie mehr als den gemalten Rand (1,45 cm)
  assert.ok(real.subtract(drawn.offset(0.0145, "Round", 2, 16)).area() < 1e-6);
});

test("FA-E-32: der Umriss glimmt beim Aufheben auf, verlischt und bleibt auch beim Weggeben dunkel", () => {
  const room = composeRooms(readWorld(ROOT).files).rooms.get("werkstatt")!.room, def = JSON.parse(fs.readFileSync(`${ROOT}content3d/rooms/werkstatt/room.json`, "utf8")) as Room;
  const d = createRoomDrives(room, def), node = "part:kannenumriss", empty = { flags: new Set<string>(), inventory: new Map<string, number>() }, holding = { ...empty, inventory: new Map([["oelkanne", 1]]) };
  const light = () => (d.shown.get(node) ?? 1) * (d.glow.get(node) ?? 0), run = (sec: number) => { let top = 0; for (let t = 0; t < sec; t += 1 / 60) { d.update(1 / 60); top = Math.max(top, light()); } return top; };
  d.sync(empty, { snap: true });
  assert.equal(run(1), 0);
  d.sync(holding);
  assert.ok(run(0.6) > 0.4, "kein Aufglimmen");
  run(12);
  assert.ok(light() < 0.01, `leuchtet noch mit ${light()}`);
  d.sync(empty);
  assert.ok(run(4) < 0.08, "blitzt beim Weggeben");
});
