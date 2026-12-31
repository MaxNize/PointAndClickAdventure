// Stoff im Sitzen: Wohin Mantelschoß, Rock und Schleppe fallen, wenn die Figur sitzt. Der Schoß folgt den Beinen: vorn liegt er auf
// den Schenkeln und fällt über die Knie, seitlich fällt er am Schenkel hinab, hinten sitzt sie darauf, und er hängt vor dem
// Sitz hinunter. Ein Stück nur hinten, etwa eine Schleppe, hängt über die hintere Kante. Glieder werden dabei gestaucht oder
// gedehnt, wie Falten es tun. Die Schwungketten (springs.ts) bewegen sich um diese Form.
import { Quaternion, Vector3, type Object3D } from "three";
import { swing } from "./ik.ts";
import type { RestMeasures } from "./restMeasure.ts";
import type { Rest } from "./restPose.ts";
import type { ChainShape } from "./springs.ts";

type Chain = { name: string; bones: readonly Object3D[]; tip: Vector3 };
const /** Luft zwischen Stoff und Körper und zwischen Stoff und Sitz */ AIR = 0.012, ON_SEAT = 0.003, FORWARD_EDGE = 0.012, FLOOR = 0.02, /** So nah liegt der Saum vor dem Sitz unter dem Schenkel an, sonst sieht man seitlich einen Keil aus hellem Futter */ TUCK = 0.012;
const v3 = (x: number, y: number, z: number) => new Vector3(x, y, z), UP = v3(0, 1, 0);

/** Anfang jeder Kette im Bezug des Beckens, sofern sie daran hängt. Nur in der Ruhehaltung aufrufen: Manche Clips verschieben ihn, etwa am Umhang */
export const startsOf = (hips: Object3D, chains: readonly Chain[]): (Vector3 | undefined)[] => chains.map((c) => { const at = new Vector3(); let o: Object3D | null = c.bones[0]!; while (o && o !== hips) { at.add(o.position); o = o.parent; } return o ? at : undefined; });

export function createRestCloth(root: Object3D, bone: (name: string) => Object3D, chains: readonly Chain[], starts: ReturnType<typeof startsOf>, m: RestMeasures): (rest: Rest) => (ChainShape | undefined)[] {
  const hips = bone("hips"), long = bone("shin_l").position.length(), turn = new Quaternion(), origin = new Vector3();
  const behind = new Set(chains.map((c) => c.name).filter((name) => chains.every((c, i) => c.name !== name || (starts[i] !== undefined && starts[i].z < 0.02))));
  const parts = chains.map((c, i) => {
    const start = starts[i];
    if (!start) return undefined;
    const rests = [...c.bones.slice(1).map((b) => b.position.clone()), c.tip.clone()], outward = v3(start.x, 0, start.z).normalize();
    return { start, center: Math.abs(start.x) < 0.02, total: rests.reduce((sum, r) => sum + r.length(), 0), thick: Math.min(0.045, Math.max(...rests.map((r, k) => m.thick(c.bones[k]!.name, outward, r)))), rests, lengths: rests.map((r) => r.length()), outward, kind: behind.has(c.name) ? "tail" as const : outward.z >= 0.5 ? "top" as const : outward.z > -0.2 ? "side" as const : "under" as const };
  });

  type Leg = { hip: Vector3; knee: Vector3; along: Vector3; up: Vector3; out: Vector3 };
  type Part = NonNullable<(typeof parts)[number]>;
  /** Lage im Bezug der Figur */
  const local = (o: Object3D, at = new Vector3()) => o.localToWorld(at).sub(origin).applyQuaternion(turn.clone().invert());
  const legOf = (s: "l" | "r"): Leg => { const hip = local(bone(`thigh_${s}`)), knee = local(bone(`shin_${s}`)), along = knee.clone().sub(hip).normalize(), up = UP.clone().addScaledVector(along, -along.y).normalize(); return { hip, knee, along, up, out: along.clone().cross(up).multiplyScalar(s === "l" ? 1 : -1) }; };

  type Course = { corners: Vector3[]; normals: Vector3[] };
  type Seat = { edge: number; /** Hier liegt Stoff auf */ top: number; /** 0 gerade, 1 quer zur Kante */ slant: number };
  /** Punkt auf der Achse des Schenkels, bei einer Kette in der Mitte zwischen beiden */
  type On = (s: number) => Vector3;
  const over = (leg: Leg, from: Vector3, on: On, aside: number): Course => {
    const s = long * 0.4, knee = on(long).addScaledVector(leg.along, m.knee * 0.72).addScaledVector(leg.up, m.knee * 0.8 + AIR).add(v3(aside * 0.5, 0, 0)), forward = leg.along.clone().setY(0).normalize();
    return { corners: [from.add(v3(0, 0.024, 0.006)), on(s).addScaledVector(leg.up, m.thigh(s).over + AIR).add(v3(aside * 0.5, 0, 0)), knee, knee.clone().add(v3(0, -0.13, 0)).addScaledVector(forward, 0.012)], normals: [leg.up, leg.up, forward] };
  };
  const beside = (k: number, leg: Leg, from: Vector3, on: On, slant: number): Course => {
    const wide = (s: number) => m.thigh(s).side + AIR + 0.004, at = (s: number, air: number, y: number) => on(s).addScaledVector(leg.out, wide(Math.min(s, long * 0.95)) + air).add(v3(0, y, 0));
    return { corners: [from.add(v3(k * 0.008, 0.008, 0)), at(long * 0.38, 0, -0.012 + 0.065 * slant), at(long * 0.86, 0.014, 0.01), at(long * 1.05, 0.008, -0.1)], normals: [leg.out, leg.out, leg.out] };
  };
  const beneath = (p: Part, k: number, leg: Leg, from: Vector3, on: On, { edge, top, slant }: Seat, middle: number): Course => {
    // Der Stoff folgt dem Bein zur Seite, auch wenn sie schräg sitzt
    const seat = top + p.thick, x = from.x + k * 0.03 * (1 - Math.abs(p.outward.z)), front = edge + FORWARD_EDGE + p.thick * 0.8 + 0.05 * slant, along = (z: number) => on((z - leg.hip.z) / leg.along.z), by = v3((x - (p.center ? middle : leg.hip.x)) * 1.16, 0, 0);
    return { corners: [from, v3(x, seat, from.z + 0.008), along(front).setY(seat).add(by), on(long * 0.55).addScaledVector(leg.up, -m.thigh(long * 0.55).under - TUCK).add(by)], normals: [v3(p.outward.x, 0, p.outward.z), v3(p.outward.x * 0.4, -1, 0).normalize(), v3(p.outward.x * 0.5, 0, -1).normalize()] };
  };
  const behindEdge = (p: Part, from: Vector3, { edge, top }: Seat): Course => {
    const seat = top + p.thick * 0.2;
    return { corners: [from, v3(from.x * 1.15, seat + 0.01, Math.min(from.z - 0.02, -edge * 0.75)), v3(from.x * 1.25, seat + 0.004, -edge - FORWARD_EDGE), v3(from.x * 1.4, Math.max(FLOOR, seat - p.total), -edge - 0.05)], normals: [v3(0, 0.6, -1).normalize(), UP, v3(0, 0, -1)] };
  };
  /** Drei Glieder liegen genau in den Ecken, bei anderer Zahl gehen sie den Weg in ihrer Länge ab, auf einem kürzeren gleichmäßig gestaucht */
  const nodes = ({ lengths, kind }: Part, { corners, normals }: Course): { points: Vector3[]; poles: Vector3[] } => {
    const [a, b, c, d] = corners as [Vector3, Vector3, Vector3, Vector3], points = [a], poles: Vector3[] = [];
    if (lengths.length === 3 && kind !== "tail") return { points: [a, b, c, c.clone().add(d.clone().sub(c).clampLength(0, Math.min(lengths[2]!, c.y - FLOOR)))], poles: normals };
    const ends = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(d)], whole = ends.reduce((x, y) => x + y, 0);
    // Ist der Weg kürzer als der Stoff, staucht es alle Glieder gleich. Sonst lägen die letzten auf einem Punkt, und Größe 0 geteilt durch Größe 0 ist keine Zahl
    const share = Math.min(1, whole / lengths.reduce((x, y) => x + y, 0));
    let gone = 0;
    for (const length of lengths) {
      gone = Math.min(whole, gone + length * share);
      let s = gone, i = 0;
      while (i < 2 && s > ends[i]!) { s -= ends[i]!; i++; }
      points.push(corners[i]!.clone().lerp(corners[i + 1]!, Math.min(1, s / ends[i]!)));
      poles.push(normals[i]!);
    }
    return { points, poles };
  };

  return (rest) => {
    root.getWorldQuaternion(turn); root.getWorldPosition(origin);
    // Schräg über die Kante braucht der Stoff mehr Luft
    const slant = Math.abs(Math.sin(((rest.turn ?? 0) * Math.PI) / 180)), seat: Seat = { edge: (rest.depth ?? 0.29) / 2, top: rest.height + ON_SEAT + 0.026 * slant, slant };
    const left = legOf("l"), right = legOf("r"), middle = (left.hip.x + right.hip.x) / 2;
    return parts.map((p): ChainShape | undefined => {
      if (!p) return undefined;
      const [leg, other] = p.start.x < 0 ? [left, right] : [right, left], from = local(hips, p.start.clone()), k = p.start.x < 0 ? -1 : 1;
      const axis = (l: Leg, s: number) => l.hip.clone().addScaledVector(l.along, s), on: On = (s) => (p.center ? axis(leg, s).add(axis(other, s)).multiplyScalar(0.5) : axis(leg, s));
      const course = { top: () => over(leg, from, on, p.start.x - (p.center ? 0 : leg.hip.x)), side: () => beside(k, leg, from, on, slant), under: () => beneath(p, k, leg, from, on, seat, middle), tail: () => behindEdge(p, from, seat) }[p.kind](), { points, poles } = nodes(p, course);
      return {
        points: points.map((v) => v.clone().applyQuaternion(turn).add(origin)),
        turns: p.rests.map((r, i) => turn.clone().multiply(swing(r, p.outward, points[i + 1]!.clone().sub(points[i]!), poles[i]!))),
        scales: p.rests.map((_, i) => points[i + 1]!.distanceTo(points[i]!) / p.lengths[i]!),
      };
    });
  };
}
