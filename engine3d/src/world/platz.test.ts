// Der Platz am Incendium aus Kapitel 1: jedes Ziel ist aus der Standardkamera zu treffen, der Stein füllt das Bild bis zum oberen Rand,
// und beim Gebet bekommt jeder eine Atemwolke, nur Vita nicht.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three/webgpu";
import { BREATH, STONE } from "../../assets-src/platz-huelle/plan.ts";
import { talksOf } from "../features/director/dialogShots.ts";
import { badShot, blockedFloor, content, crowded, leavesPicture, play, roomOf, speakersOf, targetsOf, worlds } from "./kapitel1Stage.ts";
import { standardGoal } from "./viewCamera.ts";

const ROOM = "platz", BEFORE = ["platz.betreten", "zeit.s1w1"], AFTER = [...BEFORE, "gebet.vorbei", "gebet.gesprochen"], U = 200;

test("FA-E-40: Auf dem Platz trifft ein Klick aus der Standardkamera jedes Ziel und jede Figur, Wege und Kameras sind frei", (t) => {
  const game = play(t);
  for (const [flags, many] of [[BEFORE, 5 + 7], [AFTER, 5 + 5]] as const) {
    game.enter(ROOM, flags);
    game.look(standardGoal(game.stage.active.frame, game.stage.active.view));
    const targets = targetsOf(ROOM, game.state);
    assert.equal(targets.length, many);
    // Der Stein füllt das ganze Bild, vor ihm steht die Klasse. Von allem anderen muss mehr als die Hälfte frei sein.
    assert.deepEqual(targets.flatMap((h) => { const { share, instead } = game.clickable(h); return share > (h === "hotspot-incendium" ? 0.45 : 0.55) ? [] : [`${h}: ${Math.round(share * 100)} % frei, davor ${instead.join(", ")}`]; }), []);
  }
  assert.deepEqual([...blockedFloor(ROOM), ...leavesPicture(game, ROOM, "aus-dem-tor"), ...crowded(game, ROOM)], []);
});

test("FA-E-37: Im Gespräch mit Gutta sind beide Gesichter frei zu sehen", (t) => {
  const game = play(t);
  game.enter(ROOM, AFTER);
  const talks = talksOf(roomOf(ROOM));
  assert.deepEqual([...new Set(talks.map((k) => k.dialog))], ["gebet-gutta"]);
  assert.deepEqual([...new Set(talks.flatMap((k) => speakersOf(k.dialog).flatMap((s) => badShot(game, ROOM, k, s))))], []);
});

/** Blick von `eye` in Richtung `to`: trifft er die Wölbung des Steins, und nach wie viel Metern? */
function reach(eye: Vector3, to: Vector3): number | undefined {
  const [hx, hy, hz] = STONE.half, scale = new Vector3(1 / hx, 1 / hy, 1 / hz), o = eye.clone().sub(new Vector3(...STONE.at)).multiply(scale), d = to.clone().normalize().multiply(scale);
  const a = d.dot(d), b = o.dot(d), c = o.dot(o) - 1, root = b * b - a * c;
  return root < 0 ? undefined : (-b - Math.sqrt(root)) / a;
}
/** Wo der oberste Bildpunkt den Boden trifft (z), −∞ über dem Horizont */
function floorAt({ position: [, y, z], target: [, ty, tz], fov }: { position: number[]; target: number[]; fov: number }): number {
  const top = Math.atan2(ty! - y!, z! - tz!) + (fov * Math.PI) / 360;
  return top < 0 ? z! - y! / Math.tan(-top) : -Infinity;
}
/** Wie tief im Bild der Stein am oberen Rand steht, an der Stelle `x` von −1 (links) bis 1 */
function depthAt({ position, target, fov }: { position: readonly number[]; target: readonly number[]; fov: number }, x: number): number | undefined {
  const eye = new Vector3().fromArray(position as number[]), ahead = new Vector3().fromArray(target as number[]).sub(eye).normalize(), right = ahead.clone().cross(new Vector3(0, 1, 0)).normalize(), up = right.clone().cross(ahead), k = Math.tan((fov * Math.PI) / 360);
  const way = ahead.clone().addScaledVector(up, k).addScaledVector(right, k * (16 / 9) * x).normalize(), dist = reach(eye, way);
  return dist && dist * way.dot(ahead);
}
test("FA-E-40: Der Stein steht 25 m vor der Klasse und füllt den oberen Bildrand in jeder Ansicht zu ihm hin, näher als die 60 m Sicht der Kamera", () => {
  const { cameras } = worlds.get(ROOM)!, rides = (JSON.parse(JSON.stringify(worlds.get(ROOM)!.scenes?.["platz-ankunft"]?.shots ?? [])) as { path: { position: number[]; target: number[]; fov: number }[] }[]).map((s) => s.path), gate = rides[0]!, stone = rides[2]!;
  assert.ok(rides.map((r) => r.length).join() === "3,2,3", "ohne die Fahrt der Ankunft prüft der Test nichts");
  const foot = reach(new Vector3(20, 0, 2), new Vector3(0, 0, -1))!;
  assert.ok(Math.abs(foot - 25) < 1, `${foot.toFixed(1)} m`);
  // Bei einer Blende stünde zuerst die normale Kamera im Bild, und der erste Blick wäre verschenkt. Deshalb Schnitt auf Schwarz.
  assert.equal(worlds.get("lehrgang")!.passages![ROOM]!.how, "schnitt");
  assert.match(JSON.stringify(worlds.get(ROOM)!.scenes!["platz-ankunft"]!.look), /"exposure":\[\[0,0\]/);
  // Im Tor sieht man nur den Boden: Auch der oberste Bildpunkt trifft ihn noch vor der Brüstung.
  for (const shot of gate.slice(0, 2)) assert.ok(floorAt(shot) > 0.62, `Boden bis z ${floorAt(shot).toFixed(1)}`);
  for (const [name, { position, target, fov }] of [["standard", cameras.standard!], ["einfahrt", cameras.einfahrt!], ...stone.slice(1).map((s, i) => [`Ankunft ${i + 1}`, s] as const)] as const) {
    for (const x of [-1, -0.5, 0, 0.5, 1]) {
      const far = depthAt({ position, target, fov: fov! }, x);
      assert.ok(far !== undefined && far < 60, `${name} bei ${x}: ${far?.toFixed(1) ?? "über den Rand hinaus"}`);
    }
  }
});

test("FA-E-41: Beim Gebet stehen Atemwolken genau vor den Mündern der fünf anderen, vor Vita keine", () => {
  const steps = JSON.stringify(content.cutscenes.get("gebet")), places = new Map(roomOf(ROOM).characters!.map((c) => [c.character, c])), where: Record<keyof typeof BREATH, string> = { fides: "fides-stannum-neuer-freund", audacia: "audacia-ferrum-neue-freundin", regina: "regina-aurum-zimmerpartnerin", honor: "honor-plumbum-mitschueler", gutta: "cognitio-gutta-professor" };
  for (const n of [1, 2, 3, 4]) assert.ok(steps.includes(`"gebet.atem-${n}"`));
  for (const [who, [x, , z]] of Object.entries(BREATH)) { const c = places.get(where[who as keyof typeof BREATH])!; assert.ok(Math.hypot(c.x / U - x, c.y / U - z) < 0.5, who); }
  const stand = content.cutscenes.get("gebet")!.steps.find((s) => s.type === "walkTo") as { x: number; y: number };
  assert.ok(Object.values(BREATH).every(([x, , z]) => Math.hypot(stand.x / U - x, stand.y / U - z) > 1), "eine Wolke steht vor Vita");
});
