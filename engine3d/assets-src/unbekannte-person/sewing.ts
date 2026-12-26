// Gewichte für alles aus Stoff am Körper: Rumpf, Ärmel, Kapuze und die acht Ketten des Schoßes. Jedes Stück trägt eine Marke, denn am
// Armloch liegen Rumpf und Ärmel dicht beieinander, und vorn greifen die Bahnen übereinander.
import type { Vector3 } from "three";
import type { Source } from "../kit/import/read.ts";
import { Net } from "../kit/figur/mesh.ts";
import { clamp, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Skin } from "../kit/figur/weights.ts";
import { armhole, overThigh, RAD } from "./cut.ts";

export type Piece = "right" | "left" | "back" | "sleeve" | "hood";
type Mark = { from: number; piece: Piece };
type Weights = readonly (readonly [number, number])[];
type Bones = (name: string) => number;

const scaled = (list: Weights, by: number): Weights => list.map(([j, w]) => [j, w * by] as const);
const HOLE = Array.from({ length: 48 }, (_, i) => armhole(i / 48));
/** Abstand zum Armloch der Seite, auf der der Punkt liegt */
const toHole = (p: Vector3): number => { const q = v3(Math.abs(p.x), p.y, p.z); return HOLE.reduce((d, h) => Math.min(d, h.distanceTo(q)), 9); };

/** Rumpf nach der Höhe: Hüfte, Lende, Brust, am Hals ein Teil Nacken */
function trunkSkin(p: Vector3, bone: Bones): Weights {
  const a = smooth(1.045, 1.145, p.y), b = smooth(1.15, 1.25, p.y), c = 0.3 * smooth(1.325, 1.365, p.y) * smooth(0.09, 0.06, Math.abs(p.x));
  return [[bone("hips"), 1 - a], [bone("spine"), a * (1 - b)], [bone("chest"), a * b * (1 - c)], [bone("neck"), a * b * c]];
}
/** An der Naht des Armlochs gehören Rumpf und Ärmel zusammen: oben folgt sie dem Arm stärker als in der Achsel. */
function holeSkin(p: Vector3, bone: Bones): Weights {
  const s = p.x < 0 ? "l" : "r", top = clamp((p.y - 1.237) / 0.097), arm = mix(0.3, 0.52, top), shoulder = mix(0.22, 0.34, top);
  return [[bone(`upperarm_${s}`), arm], [bone(`shoulder_${s}`), shoulder], [bone("chest"), 1 - arm - shoulder]];
}
function bodySkin(p: Vector3, bone: Bones): Weights {
  const near = p.y > 1.15 ? Math.exp(-((toHole(p) / 0.032) ** 2)) : 0;
  return [...scaled(trunkSkin(p, bone), 1 - near), ...scaled(holeSkin(p, bone), near)];
}
/** Die Kapuze liegt auf dem Rücken und den Schultern. Auf der Schulter geht sie ein Stück mit dem Arm. */
function hoodSkin(p: Vector3, bone: Bones): Weights {
  const c = 0.22 * smooth(1.335, 1.37, p.y), near = 0.55 * Math.exp(-((toHole(p) / 0.036) ** 2));
  return [[bone("chest"), (1 - c) * (1 - near)], [bone("neck"), c * (1 - near)], ...scaled(holeSkin(p, bone), near)];
}
function sleeveSkin(p: Vector3, bone: Bones, elbow: (p: Vector3) => number): Weights {
  const s = p.x < 0 ? "l" : "r", free = smooth(0, 0.08, toHole(p)), bent = elbow(p);
  return [...scaled(holeSkin(p, bone), 1 - free), [bone(`upperarm_${s}`), free * (1 - bent)], [bone(`forearm_${s}`), free * bent]];
}
/** Winkel der ersten Kette von vorn und Abstand der Ketten, Grad. Höhen ihrer Gelenke nach dem ersten. */
const FIRST = 44.4, APART = 38.7, JOINTS = [0.8464, 0.6466], BLEND = 0.07;
/** Schoß: zwei Nachbarketten, je drei Glieder, oben die Hüfte. `right`: Ketten 0 bis 3, sonst 7 bis 4 */
function skirtSkin(p: Vector3, bone: Bones, right: boolean): Weights {
  const turn = Math.atan2(right ? p.x : -p.x, p.z) / RAD, along = turn < -60 ? 3.5 : clamp((turn - FIRST) / APART, 0, 3.5), one = Math.min(3, Math.floor(along)), part = along - one;
  const chain = (k: number, w: number): Weights => {
    if (w < 1e-3) return [];
    const n = k > 3 ? (right ? 4 : 3) : right ? k : 7 - k, low = JOINTS.map((y) => smooth(y + BLEND, y - BLEND, p.y));
    return [[bone(`schoss_${n}_0`), w * (1 - low[0]!)], [bone(`schoss_${n}_1`), w * low[0]! * (1 - low[1]!)], [bone(`schoss_${n}_2`), w * low[1]!]];
  };
  const hang = smooth(1.075, 0.955, p.y), over = turn < -60 ? 0 : overThigh(turn, p.y);
  return [...scaled(bodySkin(p, bone), (1 - hang) * (1 - over)), [bone(right ? "thigh_r" : "thigh_l"), over], ...scaled([...chain(one, 1 - part), ...chain(one + 1, part)], hang * (1 - over))];
}

/** Außenstoff und Futter, an denen Stück für Stück genäht wird */
export type Sewing = { cloth: Net; lining: Net; start(piece: Piece): void };
export function sewing(source: Source, paint: { cloth: RGB; lining: RGB }): Sewing & { done(): FreshPart[] } {
  const cloth = new Net("mantel", paint.cloth), lining = new Net("innen", paint.lining), marks = { cloth: [] as Mark[], lining: [] as Mark[] };
  return {
    cloth, lining,
    start(piece) { marks.cloth.push({ from: cloth.count, piece }); marks.lining.push({ from: lining.count, piece }); },
    done: () => ([["cloth", cloth], ["lining", lining]] as const).map(([side, net]) => net.part([], skinOf(source, marks[side]))),
  };
}
/** Gewichte je Punkt nach seiner Marke. Ohne Marken gilt der Rücken. */
export function skinOf(source: Source, marks: readonly Mark[] = [{ from: 0, piece: "back" }]): Skin {
  const names = new Map(source.bones.map((b, i) => [b.name, i])), bone = (name: string) => names.get(name)!, at = (name: string) => source.bones[bone(name)]!.getWorldPosition(v3(0, 0, 0));
  const arms = (["l", "r"] as const).map((s) => { const a = at(`upperarm_${s}`), e = at(`forearm_${s}`), h = at(`hand_${s}`); return { e, way: e.clone().sub(a).normalize().add(h.sub(e).normalize()).normalize() }; });
  const elbow = (p: Vector3) => { const { e, way } = arms[p.x < 0 ? 0 : 1]!; return smooth(-0.048, 0.048, p.clone().sub(e).dot(way)); };
  return (p, k) => {
    const piece = marks.findLast((m) => m.from <= k)!.piece;
    if (piece === "sleeve") return sleeveSkin(p, bone, elbow);
    if (piece === "hood") return hoodSkin(p, bone);
    if (p.y > 1.075) return bodySkin(p, bone);
    return skirtSkin(p, bone, piece === "back" ? p.x > 0 : piece === "right");
  };
}
