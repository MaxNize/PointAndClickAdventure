// Aufwand der Wegsuche für jede Tür beider Spiele (FA-E-31). Sie läuft beim Klick im Spiel, darum zählt hier die Arbeit und nicht die Zeit:
// So gilt die Grenze auf jedem Rechner.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import type { ActorView } from "./actorTypes.ts";
import { doorBetween } from "./doors.ts";
import { loadGame } from "./loadGame.ts";
import { createRoute, PROBES_PER_FRAME } from "./reroute.ts";
import { bump, leg, strain } from "./rideLegs.ts";
import { calmest, SAMPLES, type Missing, type Stretch } from "./rideSearch.ts";
import { createRoomFrame } from "./roomFrame.ts";
import type { StageRoom } from "./stage.ts";
import { standardView } from "./standardView.ts";
import { builtGrips } from "./testMeshes.ts";
import { pendingPlan, planSteps, planTransit, type TransitEnds, type TransitPlan } from "./transitPath.ts";
import { arrivalGoal, standardGoal } from "./viewCamera.ts";

/** So viele Punkte sieht die Suche für eine Fahrt höchstens an, und so viele in einem Schritt, der sich nicht teilen lässt. */
const MOST_PROBES = 100_000, MOST_STEP = 3000;
/** So viele Bilder (30 je s) hat sie, wenn sich nach 0,3 s noch jemand hinstellt: Dann fährt die Kamera 0,45 s später los. */
const MOST_FRAMES = 13;

type Ride = { name: string; ends: TransitEnds };
const RIDES: Ride[] = (await Promise.all((["demo", "hauptspiel"] as const).map(async (name) => {
  const { content, worlds } = loadGame(GAMES[name]!), def = (id: string) => content.rooms.get(id)!.def;
  const frames = new Map([...worlds].map(([id, w]) => [id, createRoomFrame(w.frame)])), grips = new Map(await Promise.all([...worlds.values()].map(async (room) => [room.id, await builtGrips(room)] as const)));
  return [...worlds.values()].flatMap((room) => Object.keys(room.doors).map((hotspot): Ride => {
    const { exit, walkTo } = def(room.id).hotspots![hotspot]!, from = room.id, to = exit!.room, spawn = def(to).spawns[exit!.spawn]!, door = doorBetween(worlds, from, to)!;
    const [a, b] = [frames.get(from)!, frames.get(to)!], start: Point = [walkTo.x, walkTo.y], end: Point = [spawn.x, spawn.y];
    return { name: `${name}: ${from} → ${to}`, ends: {
      door, from, viewFrom: standardGoal(a, standardView(room), start), viewTo: arrivalGoal(b, standardView(worlds.get(to)!), worlds.get(to)!, end), hall: frames.get(door.back)!, approach: [a.toWorld(start)], floor: { walkable: def(to).walkable, frame: b }, end: b.toWorld(end),
      figures: [from, to].flatMap((id) => (def(id).characters ?? []).map((c) => frames.get(id)!.toWorld([c.x, c.y]))), posts: [from, to].flatMap((id) => grips.get(id)!),
    } };
  }));
}))).flat();

/** Ort der Kamera und ihres Blicks, der Figur und Stellung der Tür */
const picture = (plan: TransitPlan, t: number) => { const { position, target, fov } = plan.camera(t), lio = plan.walker(t); return [...position.toArray(), ...target.toArray(), fov, ...lio.position.toArray(), ...lio.direction.toArray(), Number(lio.moving), plan.door(t)]; };
const same = (a: TransitPlan, b: TransitPlan, times: readonly number[]) => times.every((t) => { const q = picture(b, t); return picture(a, t).every((v, i) => Math.abs(v - q[i]!) < 1e-9); });
const upTo = (end: number) => Array.from({ length: 200 }, (_, i) => (i / 200) * end);

for (const { name, ends } of RIDES) {
  test(`FA-E-31: ${name}: Die Wegsuche sieht höchstens ${MOST_PROBES} Punkte an und lässt sich in kleine Schritte teilen`, (t) => {
    let sum = 0, step = 0;
    for (const probes of planSteps(ends)) { sum += probes; step = Math.max(step, probes); }
    t.diagnostic(`${sum} Punkte, höchstens ${step} je Schritt`);
    assert.ok(sum <= MOST_PROBES, `${sum} Punkte`);
    assert.ok(step <= MOST_STEP, `${step} Punkte in einem Schritt`);
  });
  test(`FA-E-31: ${name}: Solange der Weg gesucht wird, zeigt die Fahrt dasselbe Bild wie mit dem fertigen Weg`, () => {
    const { plan, until } = pendingPlan(ends);
    assert.ok(until >= 0.75 && same(plan, planTransit(ends), upTo(until)));
  });
}

/** Eine Fahrt wie im Spiel. `roots`: die Figuren beider Räume, man kann sie verstellen */
function staged({ figures = [], ...ends }: TransitEnds) {
  const roots = figures.map((position) => ({ visible: true, position: position.clone() })), characters = roots.map((_, i) => ({ character: String(i) })), views = roots.map((root) => ({ root }) as unknown as ActorView);
  const room = (id: string, there: typeof characters) => ({ id, def: { characters: there }, world: { cameras: {}, scenes: {} } }) as unknown as StageRoom;
  const view = (id: string) => views[Number(id.replace("figur-", ""))];
  return { roots, route: createRoute(ends, [room("hier", []), room("da", characters)], { view }, [], () => 0), whole: () => planTransit({ ...ends, figures: roots.map((r) => r.position) }) };
}
const hardest = RIDES.find(({ name }) => name === "hauptspiel: korridor → pruefungssaal")!.ends;

test("FA-E-31: Im Spiel verteilt sich die Suche auf mehrere Bilder und findet denselben Weg, auch wenn sich noch jemand hinstellt", () => {
  const { roots, route, whole } = staged(hardest), dt = 1 / 30, first = route.plan;
  let t = 0;
  for (; t < 0.24; t += dt) { route.check(t, t + dt); if (t === 0) assert.equal(route.plan, first, `mehr als ${PROBES_PER_FRAME} Punkte in einem Bild`); }
  assert.ok(t < 0.3, "danach zählt niemand mehr, der sich hinstellt");
  roots.at(-2)!.position.x += 0.1; // Gutta steht am Weg.
  route.check(t, t + dt);
  const again = route.plan;
  let frames = 1;
  for (t += dt; route.plan === again && frames < 100; t += dt, frames++) route.check(t, t + dt);
  assert.ok(frames > 2 && frames <= MOST_FRAMES, `${frames} Bilder`);
  assert.ok(same(route.plan, whole(), upTo(route.plan.duration)));
});
test("FA-E-31: Fährt die Kamera in einem sehr langen Bild schon los, steht der Weg in diesem Bild fest", () => {
  const { route, whole } = staged(hardest);
  route.check(0, 2);
  assert.ok(same(route.plan, whole(), upTo(route.plan.duration)));
});

/** Dieselbe Suche ohne jede Abkürzung: jeder Bogen an jeder Probe */
function thorough({ from, to, sec, top, door, along, right }: Stretch, missing: Missing) {
  let best = { cost: Infinity, along: 0, aside: 0 };
  const look = (a: number, b: number) => {
    const way = leg(from, to, sec, along.clone().multiplyScalar(a).addScaledVector(right, b), top, door), dt = sec / SAMPLES, points = Array.from({ length: SAMPLES + 1 }, (_, i) => way.at(i * dt));
    const gone = Math.max(0, ...points.map(({ x, y, z }, i) => missing(i, x, y, z))), push = Math.max(...points.slice(2).map((p, i) => p.clone().add(points[i]!).addScaledVector(points[i + 1]!, -2).length() / dt ** 2));
    const cost = gone * 5000 + 200 * Math.max(0, push - 20) + strain(way);
    if (cost < best.cost) best = { cost, along: a, aside: b };
  };
  for (const a of [-0.6, 0, 0.6]) for (let b = -2.4; b < 2.5; b += 0.4) look(a, b);
  for (const step of [0.2, 0.1, 0.05]) { const { along: a, aside: b } = best; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) look(a + i * step, b + j * step); }
  return best.cost;
}
test("FA-E-31: Die Abkürzungen der Suche ändern den Fund nicht, ob frei, eng oder nirgends frei", () => {
  const stretch: Stretch = { from: { position: new Vector3(3, 1.6, 6), speed: new Vector3() }, to: { position: new Vector3(0, 1.62, 0), speed: new Vector3(0, 0, -3) }, sec: 2.4, top: 0.3, door: "end", along: new Vector3(0, 0, -1), right: new Vector3(1, 0, 0) };
  for (const posts of [[], [[1, 2]], [[1, 2], [0, 3], [2, 3.4]], [[0, 0.3]], [[3, 5], [0.6, 1], [-1, 2], [1.8, 2.6]]] as const) {
    const missing: Missing = (_, x, _y, z) => Math.max(0, ...posts.map(([px, pz]) => 0.93 - Math.hypot(px - x, pz - z)));
    const { cost, leg: found } = calmest(stretch, missing), want = thorough(stretch, missing);
    assert.ok(Math.abs(cost - want) < 1e-6 * want, `${posts.length} Leute: ${cost.toFixed(3)} statt ${want.toFixed(3)}`);
    assert.ok(found.at(0).distanceTo(stretch.from.position) < 1e-9 && found.at(2.4).distanceTo(stretch.to.position) < 1e-9);
  }
  assert.ok(Math.abs(bump(0.3, 0.3) - 1) < 1e-12);
});
