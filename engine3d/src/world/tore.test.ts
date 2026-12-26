// Der Raum „Tore“ aus Kapitel 1: Aus der Standardkamera liegen Tor, Ring und Incendium ineinander, drei Kreise um eine Mitte. Jedes Ziel ist zu
// treffen, bei geschlossenem und bei offenem Tor, und Vita bleibt auf der ganzen Lauffläche im Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three/webgpu";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { AXIS, EYE, FAR, GATE, onto, RING, STONE } from "../../assets-src/tore-huelle/plan.ts";
import { shotName, talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, crowded, leavesPicture, play, roomOf, speakersOf, targetsOf, worlds } from "./kapitel1Stage.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { standardGoal } from "./viewCamera.ts";

const ROOM = "tore", CURA = "cura-lana-adoptivmutter", SHUT = ["tore.betreten"], OPEN = [...SHUT, "tore.offen", "tore.cura"];
const room = roomOf(ROOM), world = worlds.get(ROOM)!, standard = world.cameras.standard!;

test("FA-E-40: An den Toren trifft ein Klick aus der Standardkamera jedes Ziel, zu und offen", (t) => {
  for (const [flags, many] of [[SHUT, 7 + 1], [OPEN, 8 + 2]] as const) {
    const game = play(t);
    game.enter(ROOM, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    const targets = targetsOf(ROOM, game.state).filter((h) => { const when = room.hotspots![h]?.visibleIf; return !when || evalCondition(when, game.state); });
    assert.equal(targets.length, many);
    assert.deepEqual(targets.flatMap((h) => { const hit = game.aim(h); return hit === h ? [] : [`${h}: ${hit}`]; }), []);
  }
});

test("FA-E-40: Vita bleibt auf der ganzen Lauffläche der Tore ganz im Bild, Wege und Kameras sind frei", (t) => {
  const game = play(t), { frame, view } = game.stage.active, out: string[] = [];
  game.enter(ROOM, SHUT);
  assert.equal(standard.follow, undefined, "neben der Achse säße der Stein nicht mehr im Tor");
  game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
  const { outer } = room.walkable;
  for (const [i, a] of outer.entries()) for (const share of [0, 0.25, 0.5, 0.75]) {
    const b = outer[(i + 1) % outer.length]!, at: [number, number] = [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
    for (const h of [0.02, 1.65]) { const p = game.stage.active.frame.toWorld(at, h).project(game.camera); if (Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.98) out.push(`[${at.join(", ")}] Höhe ${h}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); }
  }
  assert.ok(frame && view);
  assert.deepEqual([...out, ...blockedFloor(ROOM), ...leavesPicture(game, ROOM, "von-zimmer"), ...new Set(crowded(game, ROOM))], []);
});

test("FA-E-40: Der Stein und sein Ring stehen ganz im Torrund, alle drei um dieselbe Mitte", (t) => {
  assert.deepEqual(standard.position, [...EYE], "die Ferne ist für ein anderes Auge gemalt");
  const game = play(t);
  game.enter(ROOM, SHUT);
  /** Wo ein Punkt des Raums auf der Torwand erscheint (m ab der Mitte des Tors), vom Auge der Standardkamera aus */
  const eye = new Vector3(...standard.position), onGate = ([x, y, z]: readonly [number, number, number]) => { const s = eye.z / (eye.z - z); return [eye.x + (x - eye.x) * s - AXIS, eye.y + (y - eye.y) * s - GATE.y] as const; };
  const turns = Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24), stone = turns.map((a) => onGate(onto([STONE * Math.cos(a), STONE * Math.sin(a)], -28.6)));
  const ring = turns.flatMap((a) => [0, RING.tall].map((down) => onGate(onto([RING.a * Math.cos(a), RING.b * Math.sin(a) - down], -26.6))));
  // Die hintere Kante der Wand verengt den Durchblick.
  const free = (GATE.r * eye.z) / (eye.z + GATE.deep);
  assert.ok(Math.max(...[...stone, ...ring].map(([x, y]) => Math.hypot(x, y))) < free - 0.1, "etwas ragt hinter die Torwand");
  const middle = (list: readonly (readonly [number, number])[], k: 0 | 1) => (Math.min(...list.map((p) => p[k])) + Math.max(...list.map((p) => p[k]))) / 2;
  const rim = turns.map((a) => onGate(onto([RING.a * Math.cos(a), RING.b * Math.sin(a)], -26.6)));
  for (const list of [stone, rim]) for (const k of [0, 1] as const) assert.ok(Math.abs(middle(list, k)) < 0.05, `Mitte ${middle(list, k).toFixed(2)} m daneben`);
  assert.ok(FAR > 0 && STONE / RING.a > 0.6);
});

test("FA-E-41: In jeder Ansicht der beiden Gespräche an den Toren ist das Gesicht frei", (t) => {
  const game = play(t), talks = talksOf(room), there = Object.keys(world.cameras).filter((n) => n.startsWith("gespraech-"));
  assert.deepEqual([...new Set(talks.map((k) => k.dialog))].sort(), ["cura-abholung", "hausmeister-morgen"]);
  assert.deepEqual(there.sort(), [...new Set(talks.flatMap((k) => speakersOf(k.dialog).map((s) => shotName(k.dialog, s))))].sort());
  for (const [flags, dialog] of [[SHUT, "hausmeister-morgen"], [OPEN, "cura-abholung"]] as const) {
    game.enter(ROOM, flags);
    assert.deepEqual([...new Set(talks.filter((k) => k.dialog === dialog).flatMap((k) => speakersOf(k.dialog).flatMap((s) => badShot(game, ROOM, k, s))))], []);
  }
});

test("FA-E-41: Alle drei Antworten an Cura führen zum selben Abschied", () => {
  const { nodes } = content.dialogs.get("cura-abholung")!, answers = nodes.start!.options!;
  assert.equal(answers.length, 3);
  for (const { next } of answers) assert.deepEqual([nodes[next!]!.effects, nodes[next!]!.lines.at(-1)!.speaker], [[{ type: "setFlag", flag: "tore.verabschiedet" }], CURA]);
  assert.ok(room.hotspots!["hotspot-koffer"]!.walkTo.x * U < world.assets.find((a) => a.id === "tore-koffer")!.at![0] * U, "Vita steht links vom Koffer");
});
