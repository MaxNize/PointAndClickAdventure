// Mechanik der Dampfmaschine: world3d/maschinenraum/dampfmaschine.json gegen layout.ts, gerechnet mit createRoomDrives wie im Spiel.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import type { Room } from "@engine/core/schema/index.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { readWorld } from "../../tools/world3d/readWorld.mjs";
import { createRoomDrives } from "../../src/world/drives.ts";
import { composeRooms } from "../../src/world/room3d.ts";
import { STEAM as OUTLET } from "../kessel/layout.ts";
import { gearOutline } from "../kit/involute.ts";
import type { V2 } from "../kit/solid.ts";
import { BIG, CHEST, CRANK, CYCLES, CYLINDER, ECCENTRIC, GUIDE, PAIR, pinAt, SHAFT, SHAFT2, slide, SMALL, STEAM, type Link } from "./layout.ts";

const RAD = Math.PI / 180, room = composeRooms(readWorld(ROOT).files).rooms.get("maschinenraum")!.room;
const def = JSON.parse(fs.readFileSync(`${ROOT}content3d/rooms/maschinenraum/room.json`, "utf8")) as Room;
const state = (...flags: string[]) => ({ flags: new Set(flags), inventory: new Map<string, number>() });
type Drives = ReturnType<typeof createRoomDrives>;

/** Anlauf, volle Fahrt und Auslauf in ungeraden Schritten, damit auch Lagen zwischen den Punkten vorkommen. */
function eachMoment(check: (d: Drives, turns: number, label: string) => void) {
  const d = createRoomDrives(room, def);
  d.sync(state(), { snap: true });
  d.sync(state("maschinenraum.laeuft"));
  for (let i = 0; i < 260; i++) {
    if (i === 180) d.sync(state());
    d.update(0.1137);
    check(d, d.phase("werk").turns, `${(i * 0.1137).toFixed(1)} s`);
  }
}
const turned = (points: readonly V2[], [x, y]: V2, rad: number): V2[] => points.map(([a, b]) => [x + a * Math.cos(rad) - b * Math.sin(rad), y + a * Math.sin(rad) + b * Math.cos(rad)]);

/** Größte Tiefe einer Ecke von a im Umriss b, in Metern. */
function depth(a: readonly V2[], b: readonly V2[]): number {
  let worst = 0;
  for (const [x, y] of a) {
    let inside = false, near = Infinity;
    for (let i = 0, j = b.length - 1; i < b.length; j = i++) {
      const [ax, ay] = b[j], [bx, by] = b[i], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
      near = Math.min(near, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
      if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
    }
    if (inside) worst = Math.max(worst, near);
  }
  return worst;
}

test("FA-E-32: dampfmaschine.json trägt genau das Gestänge aus layout.ts", () => {
  for (const [name, { node, channel, keys }] of Object.entries(CYCLES)) assert.deepEqual(room.motions[name], { type: "cycle", node, channel, phase: "werk", keys }, `${name}: assets-src/zahnradwerk/writeKeys.ts laufen lassen`);
});

test("FA-E-32: Zähne greifen in jeder Lage: nie ineinander, aber schon ein wenig mehr Drehung klemmt", () => {
  const near = (points: V2[], other: V2) => points.filter(([x, y]) => Math.hypot(x - other[0], y - other[1]) < 0.7), a = gearOutline(BIG), b = gearOutline(SMALL);
  const clash = (big: number, small: number) => { const p = near(turned(a, SHAFT, big), SHAFT2), q = near(turned(b, SHAFT2, small + PAIR.turn * RAD), SHAFT); return Math.max(depth(p, turned(b, SHAFT2, small + PAIR.turn * RAD)), depth(q, turned(a, SHAFT, big))); };
  let count = 0;
  eachMoment((d, _, label) => {
    if (count++ % 6) return;
    const big = d.offsets.get("pivot:rad-gross")!.rz, small = d.offsets.get("pivot:rad-klein")!.rz;
    assert.ok(clash(big, small) < 1e-4, `Zähne stecken ${(clash(big, small) * 1000).toFixed(2)} mm ineinander, ${label}`);
    assert.ok(clash(big, small + 0.03) > 3e-4 && clash(big, small - 0.03) > 3e-4, `kein Eingriff, ${label}`);
  });
});

test("FA-E-32: Pleuel und Schieberstange bleiben auf ihren Zapfen", () => {
  const top = (d: Drives, link: Link, glide: string, rod: string): V2 => { const rest = slide(link, 0), y = rest.y + d.offsets.get(`pivot:${glide}`)!.y, tilt = rest.tilt * RAD + d.offsets.get(`pivot:${rod}`)!.rz; return [link.x - Math.sin(tilt) * link.length, y + Math.cos(tilt) * link.length]; };
  let low = Infinity, high = -Infinity;
  eachMoment((d, turns, label) => {
    // Der Zapfen sitzt am Rad: sein Winkel folgt aus dem Rad, nicht aus der Phase
    const wheel = -d.offsets.get("pivot:rad-gross")!.rz / (2 * Math.PI);
    assert.ok(Math.abs(turns - wheel - Math.round(turns - wheel)) < 1e-9);
    for (const [link, glide, rod] of [[CRANK, "kolben", "pleuel"], [ECCENTRIC, "schieber", "schieberstange"]] as const) {
      const [x, y] = top(d, link, glide, rod), [px, py] = pinAt(link, wheel), off = Math.hypot(x - px, y - py);
      assert.ok(off < 0.001, `${rod} ${(off * 1000).toFixed(2)} mm neben dem Zapfen, ${label}`);
    }
    const y = slide(CRANK, 0).y + d.offsets.get("pivot:kolben")!.y;
    [low, high] = [Math.min(low, y), Math.max(high, y)];
  });
  assert.ok(Math.abs(high - low - 2 * CRANK.radius) < 0.002, "voller Hub");
  const piston = [low, high].map((y) => y - CYLINDER.rod);
  assert.ok(piston[0] - CYLINDER.piston / 2 >= CYLINDER.inner[0] + 0.008 && piston[1] + CYLINDER.piston / 2 <= CYLINDER.inner[1] - 0.008, "Kolben stößt an den Deckel");
  assert.ok(low - 0.085 > CYLINDER.to + 0.028, "Kreuzkopf stößt an die Stopfbuchse");
  assert.ok(high + 0.0575 < GUIDE.to, "Kreuzkopf verlässt die Gleitbahn");
  assert.ok(SHAFT[1] - CRANK.radius - 0.056 > GUIDE.to, "Kurbelnabe streift die Gleitbahn");
});

test("FA-E-32: Beim Umkehren des Kolbens ist der Schieber in voller Fahrt und in seiner Mitte", () => {
  const speed = (link: Link, t: number) => (slide(link, t + 1e-4).y - slide(link, t - 1e-4).y) / 2e-4, valve = Array.from({ length: 360 }, (_, i) => slide(ECCENTRIC, i / 360).y), middle = (Math.min(...valve) + Math.max(...valve)) / 2;
  for (const angle of [90, -90]) {
    const t = (CRANK.angle - angle) / 360;
    assert.ok(Math.abs(speed(CRANK, t)) < 0.01, "hier kehrt der Kolben um");
    assert.ok(Math.abs(slide(ECCENTRIC, t).y - middle) < 0.02 && Math.abs(speed(ECCENTRIC, t)) > 0.35);
  }
});

test("FA-E-32: Die Leitung schließt am Abgang des Kessels an und endet im Schieberkasten", () => {
  const at = room.assets.find((a) => a.id === "zahnradwerk")!.at!;
  assert.ok(Math.abs(at[0] * 0.005 + STEAM.from - OUTLET.joint) < 1e-9 && Math.abs(at[1] * 0.005 + STEAM.z - OUTLET.z) < 1e-9);
  assert.equal(STEAM.y, OUTLET.y);
  assert.equal(STEAM.radius, OUTLET.radius);
  assert.ok(STEAM.y > CHEST.y[0] && STEAM.y < CHEST.y[1] && STEAM.z - STEAM.radius >= CHEST.z[0] - 1e-9 && STEAM.z + STEAM.radius <= CHEST.z[1]);
});
