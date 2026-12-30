// Ein Kellerraum spielt viele Kreuzungen: Was dafür wechselt, passt immer zusammen, und nichts davon verrät etwas über die Gänge.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { evalCondition, initialState } from "../../../src/engine/core/state/conditions.ts";
import { HOLES, MOUTHS, PILLAR, RECESS, ROOM as SIZE } from "../../assets-src/kellerfluegel-huelle/measures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import type { RoomCamera } from "./schema.ts";

type Game = "kapitel2" | "kapitel3";
const ROOM = "kellerfluegel", SIDES = ["links", "mitte", "rechts"], KINDS = ["a", "b", "c"];
const K2 = ["zeit.s4w7", "kapitel2.begonnen", "k2.r07.begonnen"], K3 = [...K2, "k2.r07.geloest", "kapitel3.begonnen"], NIGHT = [...K3, "zeit.s6w4", "k3.w4.nacht"];
const in2 = (name: string) => [...K2, `k2.r07.${name}`], maze = (n: number) => [...NIGHT, `k3.r03.u2.kreuzung-${n}`];
/** In der Reihenfolge, in der man sie erlebt */
const WAY: Record<Game, [name: string, flags: string[]][]> = {
  kapitel2: ["kreuzung-1", "kreuzung-2", "kreuzung-3", "umkehr", "kreuzung-4", "horcht", "tuer", "geloest"].map((name) => [name, in2(name)]),
  kapitel3: [["Umweg 1", maze(1)], ["Umweg 2", maze(2)], ["Umweg 3", maze(3)], ["frei", [...NIGHT, "k3.r03.s2.frei"]]],
};
const QUIET: [string, string[]][] = [["vor dem Rätsel", K2.slice(0, 2)], ["Ferien", [...K3, "zeit.s5ferien"]], ["Woche 2", [...K3, "zeit.s6w2"]], ["Nacht", NIGHT]];
const loaded = Object.fromEntries((["kapitel2", "kapitel3"] as const).map((name) => { const game = loadGame(GAMES[name]); return [name, { world: game.worlds.get(ROOM)!, def: game.content.rooms.get(ROOM)!.def }]; })) as Record<Game, { world: ReturnType<typeof loadGame>["worlds"] extends Map<string, infer W> ? W : never; def: Parameters<typeof createRoomDrives>[1] }>;

/** Was in diesem Spielstand zu sehen ist: Gänge, Lichtseite, Lampen, Ansicht, Eimer */
function look(name: Game, flags: string[]) {
  const { world, def } = loaded[name], drives = createRoomDrives(world, def), state = { ...initialState(), flags: new Set(flags) };
  drives.sync({ flags: state.flags, inventory: new Map() }, { snap: true });
  const parts = (list: string[]) => list.filter((part) => (drives.shown.get(`part:${part}`) ?? 1) > 0), lit = (lamp: string) => drives.lightLevel(lamp) > 0;
  const views = Object.entries(world.cameras).filter(([, c]) => c.near && evalCondition(c.near.when, state)).map(([key]) => key);
  return { mouths: SIDES.map((side) => parts(KINDS.map((k) => `gang-${side}-${k}`)).map((p) => p.at(-1)!)), side: KINDS.filter((k) => lit(`streif-${k}`)), moon: lit("mond"), torch: lit("fackel"), glow: lit("fackelschein"), rims: ["saum-a", "saum-b"].filter(lit), view: views.length ? views : ["standard"], buckets: parts(["eimer-seite", "eimer-vorn", "eimer-nah"]) };
}
const every = (["kapitel2", "kapitel3"] as const).flatMap((game) => [...WAY[game], ...QUIET.slice(game === "kapitel2" ? 0 : 1, game === "kapitel2" ? 1 : 4)].map(([name, flags]) => ({ game, name, flags })));

test("FA-E-83: In jedem Zustand steht an jeder Mündung genau ein Gangstück, und das Licht kommt von genau einer Seite", () => {
  for (const { game, name, flags } of every) {
    const { mouths, side, view, rims } = look(game, flags);
    assert.deepEqual(rims, side[0] === "c" ? ["saum-a", "saum-b"] : [`saum-${side[0]}`], `${game}, ${name}: Lichtkante der Figuren`);
    assert.deepEqual([...mouths.map((m) => m.length), side.length, view.length], [1, 1, 1, 1, 1], `${game}, ${name}`);
  }
});

test("FA-E-83: Von einer Kreuzung zur nächsten wechseln jede Mündung, das Licht und die Ansicht", () => {
  for (const [game, way] of Object.entries(WAY) as [Game, (typeof WAY)[Game]][]) for (const [i, [name, flags]] of way.entries()) {
    if (i === 0 || name === "geloest") continue; // `geloest` ist derselbe Ort wie `tuer`
    const now = look(game, flags), last = look(game, way[i - 1]![1]), where = `${game}, ${name}`;
    for (const [k, mouth] of now.mouths.entries()) assert.notDeepEqual(mouth, last.mouths[k], `${where}: ${SIDES[k]}`);
    assert.notDeepEqual([now.side, now.moon], [last.side, last.moon], `${where}: Licht`);
    assert.notDeepEqual(now.view, last.view, `${where}: Ansicht`);
  }
});

test("FA-E-34: Mond und Fackel brennen nie zugleich, die Fackel nur in Kapitel 3", () => {
  const seen = every.map(({ game, name, flags }) => ({ game, name, ...look(game, flags) }));
  assert.deepEqual(seen.filter(({ moon, torch }) => moon && torch).map(({ name }) => name), []);
  assert.deepEqual(seen.filter(({ torch, glow }) => torch !== glow).map(({ name }) => name), []);
  assert.deepEqual(seen.filter(({ moon }) => moon).map(({ name }) => name), ["umkehr", "Ferien", "Woche 2"]);
  assert.deepEqual(seen.filter(({ torch }) => torch).map(({ game, name }) => `${game} ${name}`), ["Umweg 1", "Umweg 2", "Umweg 3", "frei", "Nacht"].map((n) => `kapitel3 ${n}`));
});

test("FA-E-34: Ein Mondfleck liegt nur dort, wo der Mond scheint, und der Strahl endet vor der Nische", () => {
  const { position, target, angle } = loaded.kapitel2.world.lights!.mond as { position: number[]; target: number[]; angle: number };
  assert.ok(position[0]! + (position[1]! - target[1]!) * Math.tan((angle * Math.PI) / 360) < SIZE.w - 0.5);
  for (const { game, name, flags } of every) {
    const { world, def } = loaded[game], drives = createRoomDrives(world, def);
    drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
    assert.equal((drives.shown.get("part:keller-nische") ?? 1) > 0, look(game, flags).moon, `${game}, ${name}`);
  }
});

test("FA-E-83: Ein Eimer ist genau dann klickbar, wenn er dasteht", () => {
  for (const { game, name, flags } of every) {
    const state = { ...initialState(), flags: new Set(flags) }, { hotspots = {} } = loaded[game].def;
    const open = ["eimer-seite", "eimer-vorn", "eimer-nah"].filter((b) => { const when = hotspots[`hotspot-${b}`]!.visibleIf; return !when || evalCondition(when, state); });
    assert.deepEqual(look(game, flags).buckets, open, `${game}, ${name}`);
  }
  assert.equal(look("kapitel2", in2("horcht")).buckets.length, 3);
});

/** Punkt im Bild: von -1 links und unten bis 1 */
function project({ position, target, fov }: RoomCamera, ...points: [number, number, number][]) {
  const camera = new PerspectiveCamera(fov, 16 / 9);
  camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld();
  return points.map((p) => new Vector3(...p).project(camera));
}
const inside = (p: Vector3) => Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1;

test("FA-E-37: In jeder Kreuzung sind alle drei Mündungen im Bild, von links nach rechts", () => {
  for (const { game, name, flags } of every.filter((s) => s.name !== "tuer")) {
    const points = project(loaded[game].world.cameras[look(game, flags).view[0]!]!, ...MOUTHS.x.map((x): [number, number, number] => [x, 1.2, 0]));
    assert.ok(points.every(inside), `${game}, ${name}: Mündung neben dem Bild`);
    assert.ok(points[0]!.x < points[1]!.x && points[1]!.x < points[2]!.x, `${game}, ${name}: vertauscht`);
  }
});

test("FA-E-37: Jede Ansicht zeigt, worum es dort geht: Eimer beim Horchen, Nische und Mondfleck, die Tür", () => {
  const { cameras } = loaded.kapitel2.world, sees = (view: string, ...p: [number, number, number][]) => assert.ok(project(cameras[view]!, ...p).every(inside), view);
  sees("k-horcht", [0.45, 0.2, 1.65], [8.45, 0.2, 1.5], [4.3, 0.2, 5.45], [5.9, 1.7, 2.4]);
  sees("k-nische", [SIZE.w, 1.2, RECESS.z], [7.4, 0, 4.5]);
  sees("k-tuer", [0, 0.1, RECESS.z], [0, 2.2, RECESS.z]);
});

test("FA-E-31: Einbauten stehen neben dem Weg und vor keiner Öffnung, die Fackel vor dem Pfeiler", () => {
  const { assets } = loaded.kapitel3.world, [low, high] = [170 / 200, 1630 / 200];
  const built = assets.filter(({ id }) => id.startsWith("kellerfluegel-einbau")).flatMap(({ grey = [] }) => grey);
  assert.equal(built.length, 8);
  for (const { box, at, part } of built) {
    assert.ok(at[0] + box[0] / 2 <= low || at[0] - box[0] / 2 >= high, `${part} steht im Weg`);
    for (const hole of HOLES.right) assert.ok(Math.abs(at[2] - hole.at) >= box[2] / 2 + hole.half, `${part} steht vor dem Bogen`);
  }
  const torch = assets.find(({ id }) => id === "kellerfluegel-fackel")!, { box } = torch.grey![0]!;
  assert.ok(torch.at![1] / 200 - box[2] / 2 >= PILLAR.out, "die Fackel steckt im Pfeiler");
});

test("FA-E-83: Solange der Splitter glimmt, bleibt die Kreuzung stehen, und erst im Schwarz wechselt sie", () => {
  const { steps } = loadGame(GAMES.kapitel2).content.cutscenes.get("r07-splitter")!;
  for (const from of ["kreuzung-1", "kreuzung-2", "kreuzung-3", "umkehr", "kreuzung-4"]) {
    const flags = new Set(in2(from)), before = look("kapitel2", [...flags]);
    for (const step of steps) {
      if (step.type === "setFlag") flags.add(step.flag);
      if (step.type === "clearFlag") flags.delete(step.flag);
      if (!flags.has("k2.r07.schwarz") && !flags.has("k2.r07.tuer")) assert.deepEqual(look("kapitel2", [...flags]), before, from);
    }
    assert.deepEqual(look("kapitel2", [...flags]).view, ["k-tuer"], from);
  }
});
