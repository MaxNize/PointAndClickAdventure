// Das Tor der Akademie: ein Rad aus Eiche und Eisen, größer als zwei Menschen. Es rollt in einer Rinne vor der Mauer nach links, rückwärts
// schließt derselbe Clip. Klappen decken die Rinne in der Öffnung, rechts am Pfeiler sinkt das Gegengewicht. Ursprung: Mitte der Schwelle.
import { AnimationClip, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type Object3D } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { defineAsset } from "../kit/index.ts";
import { GATE, GUTTER, PIER } from "../tore-huelle/plan.ts";
import { rollAt, sagAt, turnAt, WHEEL } from "./roll.ts";
import { wheel } from "./wheel.ts";

const FPS = 30, MID = (WHEEL.front + WHEEL.back) / 2, FLAPS = 8, SPAN = (2 * GATE.r) / FLAPS;
/** Wo das Rad den Boden schneidet, halbe Breite */
const CHORD = Math.sqrt(WHEEL.r ** 2 - GATE.y ** 2);
/** Gegengewicht: hängt am rechten Pfeiler und sinkt mit dem Rad. `drop` Meter je Meter Rollen */
const WEIGHT = { x: PIER.x - 7, z: PIER.deep + 0.16, top: 4.55, drop: 0.72, rope: 5.62 } as const;
const named = (name: string, at: V3, node: Object3D): Object3D => { node.name = name; node.position.set(...at); return node; };

/** Klappe über der Rinne: Angel an der Vorderkante, sie hängt hinein und legt sich hinter dem Rad flach. */
const flap = (kit: Kit, i: number): Object3D => named(`klappe-${i}`, [-GATE.r + (i + 0.5) * SPAN, -0.012, GUTTER.front], kit.group(
  kit.mesh(kit.merge(kit.place(kit.bevelBox(SPAN - 0.012, 0.02, GUTTER.front - GUTTER.back - 0.01, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0, -(GUTTER.front - GUTTER.back) / 2] }), ...[-0.18, 0.18].map((x) => kit.place(kit.bevelBox(0.05, 0.012, 0.28, { bevel: 0.004, segments: 1, rim: 0 }), { at: [x, 0.012, -0.17] }))), "gusseisen")));

const TINY = 0.001;
/** Höhe der Öse nach `t` Sekunden */
export const weightAt = (t: number): number => WEIGHT.top - WEIGHT.drop * rollAt(t);
function weight(kit: Kit): Object3D[] {
  const { x, z, rope } = WEIGHT, disc = (y: number, r: number, h: number) => kit.place(kit.lathe([[0, 0], [r, 0], [r, h], [0, h]], { segments: 28, bevel: 0.014, bevelSegments: 1 }), { at: [0, y, 0] });
  const body = kit.group(kit.mesh(kit.merge(disc(-0.95, 0.2, 0.2), disc(-0.74, 0.215, 0.2), disc(-0.53, 0.2, 0.2), disc(-0.32, 0.215, 0.2), disc(-0.11, 0.06, 0.12), kit.place(kit.tube([[-0.045, 0, 0], [-0.045, 0.07, 0], [0, 0.1, 0], [0.045, 0.07, 0], [0.045, 0, 0]], 0.014, { bend: 0.03, radial: 8 }), { at: [0, 0, 0] })), "gusseisen"));
  const line = kit.group(kit.mesh(kit.place(kit.bevelBox(0.026, 1, 0.026, { bevel: 0.004, segments: 1, rim: 0 }), { at: [0, -0.5, 0] }), "leder"));
  // Gebacken wird die Ruhelage des Modells. Ein Gewicht in voller Größe ließe seinen Schatten als schwarzen Fleck am Pfeiler, wo es längst
  // nicht mehr hängt. Deshalb ist es dort winzig, und der Clip gibt ihm sofort seine Größe.
  const high = weightAt(0);
  body.scale.setScalar(TINY);
  line.scale.set(TINY, rope - high - 0.09, TINY);
  return [named("gewicht", [x, high, z], body), named("seil", [x, rope, z], line)];
}

/** Wann sich Klappe `i` hinter dem Rad hebt, 0 hängt, 1 liegt */
export function flapAt(i: number, t: number): number {
  const clear = -GATE.r + i * SPAN - CHORD - 0.12, u = Math.min(1, Math.max(0, (rollAt(t) + clear) / 0.42));
  return u * u * (3 - 2 * u);
}
const opening = (): AnimationClip => {
  const times = Array.from({ length: Math.round(WHEEL.seconds * FPS) + 1 }, (_, i) => i / FPS), q = new Quaternion(), X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
  const turns = (name: string, axis: Vector3, angle: (t: number) => number) => new QuaternionKeyframeTrack(`${name}.quaternion`, times, times.flatMap((t) => q.setFromAxisAngle(axis, angle(t)).toArray())), moves = (name: string, at: (t: number) => V3) => new VectorKeyframeTrack(name, times, times.flatMap(at));
  return new AnimationClip("oeffnen", WHEEL.seconds, [
    turns("rad", Z, turnAt), moves("rad.position", (t) => [-rollAt(t), GATE.y - sagAt(t), MID]),
    ...Array.from({ length: FLAPS }, (_, i) => turns(`klappe-${i}`, X, (t) => (-Math.PI / 2) * (1 - flapAt(i, t)))),
    moves("gewicht.position", (t) => [WEIGHT.x, weightAt(t), WEIGHT.z]), moves("gewicht.scale", () => [1, 1, 1]), moves("seil.scale", (t) => [1, WEIGHT.rope - weightAt(t) - 0.09, 1]),
  ]).optimize();
};

export default defineAsset({
  id: "tore-rad",
  budget: { triangles: 62000, size: [7.75, 6.2, 0.42], tolerance: 0.2 },
  build(kit) {
    kit.ambient({ distance: 0.28, ground: false, wall: false });
    const rad = wheel(kit), flaps = Array.from({ length: FLAPS }, (_, i) => flap(kit, i)), body = (id: string, size: V3, at: V3) => kit.hotspot(id, kit.place(kit.bevelBox(...size, { bevel: 0 }), { at }));
    rad.position.set(0, GATE.y, MID);
    for (const f of flaps) f.rotation.x = -Math.PI / 2;
    return kit.group(rad, ...flaps, ...weight(kit), body("hotspot-tor", [4.2, 3.8, 0.1], [0, 1.95, -0.3]), body("hotspot-gefaehrt", [1.05, 1.5, 0.1], [-1.35, 1.3, -0.15]), kit.marker("anchor", "tor-schloss", [0, 1.2, WHEEL.front + 0.04], [0, 0, 1]));
  },
  clips: () => [opening()],
});
