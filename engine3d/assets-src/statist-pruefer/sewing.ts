// Gewichte für alles aus Stoff am Körper: Rumpf, Ärmel und die acht Ketten des Schoßes. Jedes Stück trägt eine Marke, denn am Armloch
// liegen Rumpf und Ärmel dicht beieinander, und vorn greifen die Bahnen des Schoßes übereinander.
import type { Vector3 } from "three";
import type { Source } from "../kit/import/read.ts";
import { Net } from "../kit/figur/mesh.ts";
import { clamp, mix, smooth, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Skin } from "../kit/figur/weights.ts";
import { armhole, overThigh, RAD } from "./cut.ts";

export type Piece = "bodice" | "right" | "left" | "sleeve";
type Mark = { from: number; piece: Piece };
type Weights = readonly (readonly [number, number])[];
type Bones = (name: string) => number;

const scaled = (list: Weights, by: number): Weights => list.map(([j, w]) => [j, w * by] as const);
const HOLE = Array.from({ length: 48 }, (_, i) => armhole(i / 48));
/** Abstand zum Armloch der Seite, auf der der Punkt liegt */
const toHole = (p: Vector3): number => { const q = v3(Math.abs(p.x), p.y, p.z); return HOLE.reduce((d, h) => Math.min(d, h.distanceTo(q)), 9); };

/** Rumpf nach der Höhe: Hüfte, Lende, Brust, am Hals ein Teil Nacken */
function trunkSkin(p: Vector3, bone: Bones): Weights {
  const a = smooth(1.165, 1.25, p.y), b = smooth(1.265, 1.36, p.y), c = 0.55 * smooth(1.462, 1.505, p.y) * smooth(0.075, 0.05, Math.abs(p.x));
  return [[bone("hips"), 1 - a], [bone("spine"), a * (1 - b)], [bone("chest"), a * b * (1 - c)], [bone("neck"), a * b * c]];
}
/** An der Naht des Armlochs gehören Rumpf und Ärmel zusammen: oben folgt sie dem Arm stärker als in der Achsel. */
function holeSkin(p: Vector3, bone: Bones): Weights {
  const s = p.x < 0 ? "l" : "r", top = clamp((p.y - 1.366) / 0.105), arm = mix(0.3, 0.52, top), shoulder = mix(0.22, 0.34, top);
  return [[bone(`upperarm_${s}`), arm], [bone(`shoulder_${s}`), shoulder], [bone("chest"), 1 - arm - shoulder]];
}
function bodiceSkin(p: Vector3, bone: Bones): Weights {
  const near = p.y > 1.27 ? Math.exp(-((toHole(p) / 0.034) ** 2)) : 0;
  return [...scaled(trunkSkin(p, bone), 1 - near), ...scaled(holeSkin(p, bone), near)];
}
function sleeveSkin(p: Vector3, bone: Bones, elbow: (p: Vector3) => number): Weights {
  const s = p.x < 0 ? "l" : "r", free = smooth(0, 0.085, toHole(p)), bent = elbow(p);
  return [...scaled(holeSkin(p, bone), 1 - free), [bone(`upperarm_${s}`), free * (1 - bent)], [bone(`forearm_${s}`), free * bent]];
}
/** Winkel der ersten Kette von vorn und Abstand der Ketten, Grad. Höhen ihrer Gelenke. */
const FIRST = 47, APART = 38, JOINTS = [0.9075, 0.6586, 0.4096], BLEND = 0.075;
/** Schoß: zwei Nachbarketten, je zwei Glieder, oben die Hüfte. `right`: Ketten 0 bis 3, sonst 7 bis 4 */
function skirtSkin(p: Vector3, bone: Bones, right: boolean): Weights {
  const turn = Math.atan2(right ? p.x : -p.x, p.z) / RAD, along = turn < -60 ? 3.5 : clamp((turn - FIRST) / APART, 0, 3.5), one = Math.min(3, Math.floor(along)), part = along - one;
  // Glied der Kette `k`, `step` weiter unten als das obere der beiden, zwischen denen die Höhe liegt
  const low = JOINTS.map((y) => smooth(y + BLEND, y - BLEND, p.y)), up = Math.max(0, low.findLastIndex((x) => x > 0)), down = low[up]!, link = (k: number, step: number) => bone(`schoss_${right ? k : 7 - k}_${up + step}`);
  /*
   * Zwischen vier Gliedern mischen nur die drei nächsten: Mit dem Schenkel wären es sonst fünf, und mehr als vier Gelenke trägt kein Punkt.
   * Das fünfte fiele weg, und die Falte knickte beim Gehen am Knie um 2 cm.
   */
  const near: Weights = part + down < 1 ? [[link(one, 0), 1 - part - down], [link(one + 1, 0), part], [link(one, 1), down]] : [[link(one + 1, 1), part + down - 1], [link(one + 1, 0), 1 - down], [link(one, 1), 1 - part]];
  const hang = smooth(1.125, JOINTS[0]! + BLEND, p.y), over = turn < -60 ? 0 : overThigh(turn, p.y);
  return [[bone("hips"), (1 - hang) * (1 - over)], [bone(right ? "thigh_r" : "thigh_l"), over], ...scaled(near, hang * (1 - over))];
}

/** Zwei Netze, außen und Futter, an denen Stück für Stück genäht wird */
export type Sewing = { cloth: Net; lining: Net; start(piece: Piece): void };
export function sewing(source: Source, paint: { cloth: RGB; lining: RGB }): Sewing & { done(): FreshPart[] } {
  const cloth = new Net("robe", paint.cloth), lining = new Net("futter", paint.lining), marks = { cloth: [] as Mark[], lining: [] as Mark[] };
  return {
    cloth, lining,
    start(piece) { marks.cloth.push({ from: cloth.count, piece }); marks.lining.push({ from: lining.count, piece }); },
    done: () => ([["cloth", cloth], ["lining", lining]] as const).map(([side, net]) => net.part([], skinOf(source, marks[side]))),
  };
}
/** Gewichte je Punkt nach seiner Marke. Ohne Marken gilt der Rumpf. */
export function skinOf(source: Source, marks: readonly Mark[] = [{ from: 0, piece: "bodice" }]): Skin {
  const names = new Map(source.bones.map((b, i) => [b.name, i])), bone = (name: string) => names.get(name)!, at = (name: string) => source.bones[bone(name)]!.getWorldPosition(v3(0, 0, 0));
  const arms = (["l", "r"] as const).map((s) => { const a = at(`upperarm_${s}`), e = at(`forearm_${s}`), h = at(`hand_${s}`); return { e, way: e.clone().sub(a).normalize().add(h.sub(e).normalize()).normalize() }; });
  const elbow = (p: Vector3) => { const { e, way } = arms[p.x < 0 ? 0 : 1]!; return smooth(-0.052, 0.052, p.clone().sub(e).dot(way)); };
  return (p, k) => {
    const piece = marks.findLast((m) => m.from <= k)!.piece;
    if (piece === "bodice") return bodiceSkin(p, bone);
    if (piece === "sleeve") return sleeveSkin(p, bone, elbow);
    return skirtSkin(p, bone, piece === "right");
  };
}
