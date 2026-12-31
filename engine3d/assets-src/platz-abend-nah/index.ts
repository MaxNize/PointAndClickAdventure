// Nahaufnahme am Abendplatz: Hände und Unterarme als dunkle Umrisse vor dem Himmel. Haltung in pose.ts, Formen in hand.ts, skin.ts und sleeve.ts.
// `part:nah-1` und `part:nah-2` sind getrennt schaltbar, `part:nah-1` ist auch allein vollständig, `part:nah-3` ist seine zweite Fassung. Ursprung: Mitte zwischen den Händen, frei in
// der Luft, +Z zur Kamera. Ansicht und Höhe stehen in docs/licht-platz.md.
import type { BufferGeometry } from "three";
import { Vector3 } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import type { Group } from "./hand.ts";
import { type Hands, hands } from "./pose.ts";
import { skinShape } from "./skin.ts";
import { type Arm, blouse, coat, sleeve } from "./sleeve.ts";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** Richtung zum Ellbogen je Hand, das Handgelenk knickt dabei höchstens 25° */
const WAYS = { middle: v(0.94, -0.26, 0.12), lower: v(-0.92, -0.26, 0.3), upper: v(-0.92, 0.17, -0.36) } as const, LONG = { middle: 0.147, lower: 0.246, upper: 0.246 } as const;
export const armOf = (name: keyof typeof WAYS, { wrists }: Hands): Arm => ({ at: wrists[name].at, way: WAYS[name], up: wrists[name].back, long: LONG[name] });
/** So weit reicht jeder Arm hinter das Handgelenk: weiter als das Bild */
const REACH = 0.56;

const boxed = (points: readonly Vector3[], edge: number): { min: V3; max: V3 } => {
  const of = (f: (...n: number[]) => number, by: number) => (["x", "y", "z"] as const).map((k) => f(...points.map((p) => p[k])) + by) as unknown as V3;
  return { min: of(Math.min, -edge), max: of(Math.max, edge) };
};
/** Haut: Hand samt Handgelenk, das im Ärmel endet. Fingerkuppen und Daumen bekommen mehr Dreiecke. */
const skin = (kit: Kit, groups: readonly Group[], triangles: number): BufferGeometry => kit.sculpt.mesh(skinShape(groups), { ...boxed(groups.flatMap((g) => g.limbs.flatMap((l) => [l.a, l.b])), 0.018), cell: 0.0013, triangles });
const toned = (kit: Kit, g: BufferGeometry, tone: number): BufferGeometry => { const out = kit.paint(g, { tone }); out.userData.painted = true; return out; };

export default defineAsset({
  id: "platz-abend-nah",
  budget: { triangles: 52000, size: [1.18, 0.5, 0.62], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.03, growth: 0, detail: 0, dirt: 0, ground: false, wall: false });
    const made = hands();
    const forms = (["lower", "upper"] as const).map((k) => ({ hand: skin(kit, made[k], 6300), arm: sleeve(armOf(k, made), coat, REACH, kit.noise) }));
    const outer = forms.flatMap(({ hand, arm }) => [kit.mesh(toned(kit, hand.clone(), 0.35), "figur"), kit.mesh(toned(kit, arm.clone(), -0.85), "figur")]);
    // Zweite Fassung derselben Netze, dunkel und eher matt wie die festen Figuren
    const second = forms.flatMap(({ hand, arm }) => [hand, arm].map((g) => { const out = kit.paint(g, { tone: -0.6, dirt: 0.4 }); out.userData.painted = true; return kit.mesh(out, "gold"); }));
    const tip = made.middle.find((g) => g.name === "middle")!.limbs.at(-1)!.b;
    return kit.group(kit.marker("anchor", "nah-hand", [tip.x, tip.y, tip.z]), kit.part("nah-1", ...outer), kit.part("nah-3", ...second), kit.part("nah-2", kit.mesh(toned(kit, skin(kit, made.middle, 5400), 0.4), "figur-hell"), kit.mesh(toned(kit, sleeve(armOf("middle", made), blouse, REACH, kit.noise), 0), "figur-hell")));
  },
});
