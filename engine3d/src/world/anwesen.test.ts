// Salon der Gründerfamilie: Was die Bilder nicht zeigen, wenn sich ein Möbel, ein Vorhang oder ein Material verschiebt.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import { CARPET, CURTAIN, DOOR, WINDOW } from "../../assets-src/anwesen-huelle/measures.ts";

type V2 = [number, number];
type V3 = [number, number, number];
type Grey = { box: V3; at: V3; turn?: number; hotspot?: string };
type Asset = { id: string; at: V2; elevation?: number; grey?: Grey[] };
const file = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"), read = (path: string) => JSON.parse(file(path));
const base = read("kapitel2/world3d/anwesen/base.json"), room = read("kapitel2/content/rooms/anwesen/room.json"), { signals } = read("kapitel2/world3d/anwesen/dinge.json"), { scenes } = read("kapitel2/world3d/anwesen/szenen.json");
const assets = base.assets as Asset[], asset = (id: string) => assets.find((a) => a.id === id)!;
/** Grauer Kasten in Metern im Raum, als Grenzen in x und z. Gedrehte Kästen gibt es nur am Leuchter. */
const footprint = (a: Asset, { box, at }: Grey) => { const x = a.at[0] / 200 + at[0], z = a.at[1] / 200 + at[2]; return { x: [x - box[0] / 2, x + box[0] / 2], z: [z - box[2] / 2, z + box[2] / 2], low: (a.elevation ?? 0) + at[1] - box[1] / 2 }; };
/** Alles, woran man stoßen kann. Der Leuchter hängt höher. */
const low = assets.filter((a) => a.id !== "anwesen-fassade").flatMap((a) => (a.grey ?? []).map((g) => ({ id: a.id, ...footprint(a, g) }))).filter((b) => b.low < 1.8);
/** Um den Punkt (Raumeinheiten) sind 20 cm frei */
function assertFree(x: number, y: number) {
  for (const b of low) {
    const away = Math.hypot(Math.max(0, b.x[0]! - x / 200, x / 200 - b.x[1]!), Math.max(0, b.z[0]! - y / 200, y / 200 - b.z[1]!));
    assert.ok(away > 0.2, `${b.id} steht ${away.toFixed(2)} m neben ${x.toFixed()}/${y.toFixed()}`);
  }
}

test("FA-E-32 Im Salon gibt es kein Gold: Kein Modell benutzt Gold, Messing oder Kupfer", () => {
  const reports = readdirSync(new URL("../../assets-out/", import.meta.url)).filter((name) => /^anwesen-.*\.report\.json$/.test(name)).map((name) => read(`assets-out/${name}`));
  assert.ok(reports.length >= 5, "Hülle und Vorhänge sind nicht gebaut");
  for (const { id, materials } of reports) for (const name of Object.keys(materials)) assert.doesNotMatch(name, /^(leuchten-)?(gold|messing|kupfer)$/, `${id} benutzt ${name}`);
});

test("FA-E-32 Hinter jedem Vorhang steht ein Fenster, das er bis auf eine schmale Ritze zur Raummitte deckt", () => {
  const { position: [cx, , cz] } = base.cameras.standard;
  for (const [i, x] of WINDOW.x.entries()) {
    assert.deepEqual(asset(`anwesen-vorhang-${i + 1}`).at, [Math.round(x * 200), Math.round(CURTAIN.z * 200)]);
    const side = x < cx ? 1 : -1, inner = x + CURTAIN.shift[i]! + side * CURTAIN.half, outer = x + CURTAIN.shift[i]! - side * CURTAIN.half;
    // Blick aus der Standardkamera über die Stoffkante auf die Wandebene
    const onWall = (edge: number) => edge - ((cx - edge) * CURTAIN.z) / (cz - CURTAIN.z), gap = side * (x + side * WINDOW.half - onWall(inner));
    assert.ok(gap > 0.03 && gap < 0.07, `Fenster ${i + 1}: Ritze ${(gap * 100).toFixed(1)} cm`);
    assert.ok(side * (x - side * WINDOW.half - onWall(outer)) > 0, `Fenster ${i + 1} schaut außen hervor`);
  }
});

test("FA-E-71 Alle Laufziele und die Plätze der Figuren sind frei von Möbeln", () => {
  const spots = [...Object.values(room.hotspots as Record<string, { walkTo: { x: number; y: number } }>).map((h) => h.walkTo), ...room.characters.flatMap((c: { walkTo?: { x: number; y: number } }) => (c.walkTo ? [c.walkTo] : [])), room.spawns.start, { x: room.onEnter[0].then.find((e: { type: string }) => e.type === "walkTo").x, y: 985 }];
  for (const { x, y } of spots) assertFree(x, y);
});

test("FA-E-71 Der Weg von der Tür zum Platz am Tisch ist frei von Möbeln, und zurück auch", () => {
  const seat = room.onEnter[0].then.find((e: { type: string }) => e.type === "walkTo"), door = room.hotspots["hotspot-tuer"].walkTo;
  for (const [from, to] of [[room.spawns.start, seat], [seat, door]]) {
    const way = findPath(room.walkable, [from.x, from.y], [to.x, to.y]);
    assert.ok(way.ok, `Kein Weg von ${from.x}/${from.y} nach ${to.x}/${to.y}`);
    // Alle 5 cm ein Punkt
    way.path.slice(1).forEach(([x, y], i) => {
      const [ax, ay] = way.path[i]!, steps = Math.ceil(Math.hypot(x - ax, y - ay) / 10);
      for (let k = 0; k <= steps; k++) assertFree(ax + ((x - ax) * k) / steps, ay + ((y - ay) * k) / steps);
    });
  }
});

test("FA-E-32 Teppich und Tür passen: Alle sieben Stühle stehen ganz auf dem Teppich, das Türblatt füllt seine Öffnung", () => {
  for (const g of asset("anwesen-stuehle").grey!) {
    const { x, z } = footprint(asset("anwesen-stuehle"), g);
    assert.ok(x[0]! > CARPET.x[0] && x[1]! < CARPET.x[1] && z[0]! > CARPET.z[0] && z[1]! < CARPET.z[1], `Stuhlteil bei ${x[0]!.toFixed(2)} m ragt über den Teppich`);
  }
  const door = asset("anwesen-tuer"), leaf = footprint(door, door.grey![0]!);
  assert.ok(Math.abs(door.at[1] / 200 - DOOR.z) < 0.01 && leaf.z[1]! - leaf.z[0]! < 2 * DOOR.half && leaf.z[1]! - leaf.z[0]! > 2 * DOOR.half - 0.08);
});

test("FA-E-31 Die Fassade ist nur während ihrer Sequenz da", () => {
  const shown = Object.values(signals as Record<string, { when: unknown; drives: { node?: string }[] }>).filter((s) => s.drives.some((d) => d.node === "part:anwesen-aussen"));
  assert.deepEqual(shown.map((s) => s.when), [{ flag: "szene.s3w20-fassade.aussen" }]);
  assert.equal(scenes["s3w20-fassade"].marks.aussen, 0);
});
