// Umhang über bewegten Armen. Die Vorlage gibt ihm nur starre Bahnen aus Gelenken (`umhang_N`). Hier bekommt jeder Punkt weiche
// Gewichte an drei Bahnen, und für jeden Augenblick jedes Clips sucht `drape.ts` die Lage, in der das Tuch auf Schulter und Arm
// liegt. Kein Stoff hängt am Arm selbst: Zwei weit verdrehte Knochen mischen sich zu einem Wulst.
import { AnimationMixer, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type AnimationClip } from "three";
import { fail, type Source, type SourcePart } from "../import/read.ts";
import { atRest, createDrape, type Touch } from "./drape.ts";
import { chosen, timesOf, type Tailor } from "./follow.ts";
import { createLimbs, createTrunk, joint, seen, SIDES } from "./limbs.ts";
import { clamp, smooth, type Surface } from "./shape.ts";
import { createSleeve, hitsOn, outsideOf } from "./touch.ts";
import type { Skin } from "./weights.ts";

const DEG = Math.PI / 180;
export type Wrap = {
  /** Kette der Gelenke, `<chain>_N` ist der Ansatz einer Bahn */ chain: string;
  /** Fläche in Ruhe: `u` von einer Öffnung vorn rundum zur anderen, `v` vom Hals zum Saum */ surface: Surface;
  /** Winkel jeder Bahn in Grad, von vorn nach rechts herum */ lanes: readonly number[]; /** Mitte des Umhangs vor oder hinter der Figur */ z: number;
  /** Ab dieser Höhe folgt das Tuch den Bahnen, ab dieser ganz */ falls: readonly [from: number, whole: number];
  /** Rest an der Brust an der Öffnung vorn: wie viel, und von welchem bis zu welchem Winkel */ front: { keep: number; from: number; to: number };
  /** Teil mit den Ärmeln, Teile des Rumpfs */ sleeve: string; trunk: readonly string[];
};

/** Wie schnell das Tuch vom Hals weg den Bahnen folgt. Über der Schulter muss es früh mitgehen, sonst drückt ein erhobener Arm durch. */
const FALL = 1.6;
/** Quadratische B-Spline über die Bahnen: höchstens drei je Punkt, ohne Knick dazwischen */
function lanesAt(turn: number, lanes: readonly number[]): [lane: number, weight: number][] {
  const last = lanes.length - 1, after = lanes.findIndex((a) => a > turn), x = after === 0 ? 0 : after < 0 ? last : after - 1 + (turn - lanes[after - 1]!) / (lanes[after]! - lanes[after - 1]!);
  const middle = Math.round(x), f = x - middle, sum = new Map<number, number>();
  [0.5 * (0.5 - f) ** 2, 0.75 - f * f, 0.5 * (0.5 + f) ** 2].forEach((w, k) => { const lane = Math.min(last, Math.max(0, middle - 1 + k)); sum.set(lane, (sum.get(lane) ?? 0) + w); });
  return [...sum].filter(([, w]) => w > 1e-4);
}
function hungAt(p: Vector3, { lanes, z, falls, front }: Wrap): [lane: number, weight: number][] {
  const turn = (Math.atan2(p.x, p.z - z) / DEG + 360) % 360, down = clamp((falls[0] - p.y) / (falls[0] - falls[1])), share = (1 - (1 - down) ** FALL) * (1 - front.keep * smooth(front.to, front.from, Math.min(turn, 360 - turn)));
  return share < 1e-4 ? [] : lanesAt(turn, lanes).map(([lane, w]) => [lane, w * share]);
}
/** Gewichte des Umhangs, seiner Borte und seines Futters: Brust am Hals, darunter die Bahnen */
export function wrapSkin(wrap: Wrap, bone: (name: string) => number): Skin {
  const chest = bone("chest"), lanes = wrap.lanes.map((_, i) => bone(`${wrap.chain}_${i}_0`));
  return (p) => { const hung = hungAt(p, wrap); return [[chest, 1 - hung.reduce((s, [, w]) => s + w, 0)], ...hung.map(([lane, w]) => [lanes[lane]!, w] as const)]; };
}

/** Raster, auf dem gerechnet wird, Runden je Schritt und am Ziel */
const GRID = [32, 7] as const, /** Größte Drehung eines Arms je Schritt, grob und fein */ TURN = { coarse: 6 * DEG, fine: 2 * DEG }, ROUNDS = 2, LAST = 8;
/** Luft zwischen Tuch und Rumpf in Metern */
const TRUNK_AIR = 0.005;
/** Luft über dem wirklichen Ärmel, wie weit darüber er sucht, und jeder wievielte seiner Punkte zählt */
const SLEEVE_AIR = 0.004, REACH = 0.006, EVERY = 6, COUNTED = 11;
function meshOf(wrap: Wrap): { points: Vector3[]; edges: [number, number][]; faces: number[] } {
  const [nu, nv] = GRID, w = nu + 1, points: Vector3[] = [], edges: [number, number][] = [], faces: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = j * w + i, right = i < nu, down = j < nv;
    points.push(wrap.surface(i / nu, j / nv));
    if (right) edges.push([a, a + 1]);
    if (down) edges.push([a, a + w]);
    if (right && down) { edges.push((i + j) % 2 ? [a, a + w + 1] : [a + 1, a + w]); faces.push(...((i + j) % 2 ? [a, a + w, a + w + 1, a, a + w + 1, a + 1] : [a, a + w, a + 1, a + 1, a + w, a + w + 1])); }
  }
  return { points, edges, faces };
}

const ARM = ["shoulder", "upperarm", "forearm", "hand"] as const;
/** Führt die Arme in kleinen Schritten aus der Ruhe in ihre Haltung und das Tuch mit. So kommt kein Arm durch den Stoff, und dieselbe
 *  Haltung ergibt immer dieselbe Lage, gleich, was vorher war. `from`: stattdessen aus dieser Haltung heraus. */
function createArms(source: Source) {
  const arms = ARM.flatMap((n) => SIDES.map((s) => joint(source, `${n}_${s}`))).map((b) => ({ b, home: b.quaternion.clone(), goal: new Quaternion() })), chest = joint(source, "chest");
  const now = () => arms.map(({ b }) => b.quaternion.clone());
  return { now, move(turn: number, visit: (last: boolean) => void, from: readonly Quaternion[] = arms.map((a) => a.home)): void {
    for (const { b, goal } of arms) goal.copy(b.quaternion);
    const steps = Math.max(1, Math.ceil(Math.max(...arms.map(({ goal }, i) => from[i]!.angleTo(goal))) / turn));
    for (let k = 1; k <= steps; k++) { arms.forEach(({ b, goal }, i) => b.quaternion.slerpQuaternions(from[i]!, goal, k / steps)); chest.updateMatrixWorld(true); visit(k === steps); }
  } };
}

/** Berührungen zwischen Ärmel und Tuch, im Raum der Brust: überall, wo weniger als `SLEEVE_AIR` Meter Luft bleiben */
function createTouch(source: Source, sleeve: SourcePart, faces: readonly number[]): () => (at: Float64Array) => Touch[] {
  const read = createSleeve(source, sleeve, EVERY, false), chest = joint(source, "chest"), into = new Matrix4(), a = new Vector3(), b = new Vector3(), c = new Vector3(), end = new Vector3();
  return () => {
    into.copy(chest.matrixWorld).invert();
    const points = read().points.map(({ p, foot }) => ({ p: p.applyMatrix4(into), foot: foot.applyMatrix4(into) }));
    return (at) => points.flatMap(({ p, foot }) => {
      end.copy(p).sub(foot); end.multiplyScalar(1 + REACH / end.length()).add(foot);
      return hitsOn(at, faces, foot, end).slice(0, 1).map(({ triangle, u, v, share }): Touch => {
        const corners = [faces[triangle]!, faces[triangle + 1]!, faces[triangle + 2]!] as const;
        a.fromArray(at, corners[0] * 3); b.fromArray(at, corners[1] * 3).sub(a); c.fromArray(at, corners[2] * 3).sub(a);
        const n = b.cross(c).normalize(), out = n.dot(c.copy(end).sub(foot)) < 0 ? -1 : 1, gap = SLEEVE_AIR - out * n.dot(c.copy(foot).lerp(end, share).sub(p));
        return { corners, shares: [1 - u - v, u, v], x: n.x * out, y: n.y * out, z: n.z * out, gap };
      }).filter(({ gap }) => gap > 0);
    });
  };
}

/** Rechnet für die jetzige Haltung der Figur, wie die Bahnen liegen: aus der Ruhe heraus oder von einer anderen Haltung her */
export function createLay(source: Source, parts: ReadonlyMap<string, SourcePart>, wrap: Wrap): Tailor {
  if (!source.root.getObjectByName("chest")) fail("figure.skin-mismatch", "der Umhang findet das Skelett nicht unter `source.root`, `withWrap` gehört vor `bindFigure`");
  source.root.updateWorldMatrix(true, true);
  const { points, edges, faces } = meshOf(wrap), hung = points.map((p) => hungAt(p, wrap)), into = joint(source, "chest").matrixWorld.clone().invert(), cloth = points.map((p) => p.applyMatrix4(into)), part = (name: string) => parts.get(name)!;
  const limbs = createLimbs(source, part(wrap.sleeve), cloth), arms = createArms(source), touch = createTouch(source, part(wrap.sleeve), faces), rest = atRest(wrap.lanes.length);
  const drape = createDrape({ points: cloth, hung, edges, anchors: wrap.lanes.map((_, i) => seen(source, `${wrap.chain}_${i}`)), trunk: createTrunk(source, wrap.trunk.map(part), TRUNK_AIR) });
  const solve = (turn: number, start = rest, from?: readonly Quaternion[]) => { let lay = start; arms.move(turn, (last) => { lay = drape.settle(lay, limbs(), ROUNDS); if (last) lay = drape.settle(lay, limbs(), LAST, touch()); }, from); return lay; };
  const read = createSleeve(source, part(wrap.sleeve), COUNTED, true), out = new Vector3();
  return {
    arms: arms.now, fresh: () => solve(TURN.coarse), onward: ({ lay, pose }) => solve(TURN.fine, lay, pose),
    outside(lay) {
      const into = joint(source, "chest").matrixWorld.clone().invert(), { points: list, arms: sides } = read(), local = (p: Vector3) => p.applyMatrix4(into);
      list.forEach(({ p, foot }) => { local(p); local(foot); }); SIDES.forEach((s) => { const { shoulder, elbow, wrist } = sides[s]; local(shoulder); local(elbow); local(wrist); });
      return outsideOf(drape.shape(lay), faces, { points: list, arms: sides }, out.copy(seen(source, "neck")).multiplyScalar(0.5)).length;
    },
  };
}

/** Jeder Clip bekommt Spuren für die Ansätze der Bahnen */
export function withWrap(source: Source, parts: ReadonlyMap<string, SourcePart>, wrap: Wrap): AnimationClip[] {
  const { root, bones, clips } = source, home = bones.map((b) => [b, b.position.clone(), b.quaternion.clone()] as const), lay = createLay(source, parts, wrap);
  const anchors = wrap.lanes.map((_, i) => { const { name, position, quaternion } = joint(source, `${wrap.chain}_${i}`); return { name, place: position.clone(), rest: quaternion.clone() }; });
  const done = clips.map((clip) => {
    const mixer = new AnimationMixer(root), show = (time: number) => { mixer.setTime(Math.min(time, clip.duration - 1e-5)); root.updateWorldMatrix(true, true); }, turns = anchors.map((): number[] => []), places = anchors.map((): number[] => []);
    mixer.clipAction(clip).play();
    const times = timesOf(clip, lay.arms, show), found = chosen(times, lay, show);
    for (const now of found) now.forEach(({ turn, shift }, i) => { turns[i]!.push(...turn.clone().multiply(anchors[i]!.rest).toArray()); places[i]!.push(...shift.clone().add(anchors[i]!.place).toArray()); });
    mixer.stopAllAction(); mixer.uncacheRoot(root);
    for (const [b, p, q] of home) { b.position.copy(p); b.quaternion.copy(q); }
    const next = clip.clone(); next.userData = clip.userData;
    next.tracks.push(...anchors.flatMap(({ name }, i) => [new QuaternionKeyframeTrack(`${name}.quaternion`, times, turns[i]!), new VectorKeyframeTrack(`${name}.position`, times, places[i]!)]));
    return next;
  });
  root.updateWorldMatrix(true, true);
  return done;
}
