// Fransen des Mopps: fallen, schleppen nach, bleiben am Boden haften und weichen dem Reisig aus. Einmal beim Bau gerechnet und als
// Spuren in jeden Clip geschrieben, im Spiel kostet es nichts. Schwungketten der Laufzeit kennen keine Reibung am Boden.
import { AnimationClip, AnimationMixer, Matrix4, Quaternion, QuaternionKeyframeTrack, Vector3 } from "three";
import type { Source } from "../kit/import/read.ts";
import { between, chainBone, CHAINS, MOP_AT, ropeEnd } from "./kette.ts";

/** Bilder je Sekunde: Ein schneller Zug braucht mehr, sonst sinkt eine umschlagende Franse zwischen zwei Bildern in den Boden. */
const fpsOf = (clip: AnimationClip) => (clip.duration < 2.5 && clip.userData.stride ? 60 : 30);
const SUBSTEPS = 240, GRAVITY = 9.81, ROUNDS = 6;
/** Bremse der Luft (1/s), Anteil der Ruheform je Schritt am Ansatz und an den Gliedern darunter */
const AIR = 2.2, STIFF = [0.03, 0.002, 0.0006];
/** Höhe der Kettenmitte über dem Boden, Haftung nasser Fransen, Abstand der Ketten untereinander, Hülle um Klemme und Reisig */
const FLOOR = 0.021, GRIP = 0.5, APART = 0.045, TWIGS = [0.036, 0.062] as const;
/** Tempo eines Glieds gegen das darüber in m/s: im Stand, und je m/s des Mopps. Nasse Fransen lösen sich träge. */
const SLOW = 0.5, FOLLOW = 1.4;
/** So lange läuft eine Schleife mindestens vor, in Sekunden. Übergang vom Ende zum Anfang. So nah müssen beide liegen, sonst zählt die nächste Runde, höchstens so viele */
const SETTLE = 5, SEAM = 0.7, CLOSE = 0.02, ROUNDS_MOST = 6;

type Rope = { at: Vector3[]; before: Vector3[]; rest: Vector3[]; length: number[] };
const ids = Array.from({ length: CHAINS.count }, (_, c) => c);
const v = new Vector3(), w = new Vector3();

/** Lage des Stiels zu jedem Bild */
function propPath({ root, bones }: Source, clip: AnimationClip): Matrix4[] {
  const mixer = new AnimationMixer(root), prop = bones.find((b) => b.name === "prop_r")!, count = Math.round(clip.duration * fpsOf(clip));
  mixer.clipAction(clip).play();
  const path = Array.from({ length: count + 1 }, (_, i) => { mixer.setTime(Math.min((i / count) * clip.duration, clip.duration - 1e-6)); root.updateMatrixWorld(true); return prop.matrixWorld.clone(); });
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  return path;
}

/** Schiebt einen Punkt aus dem Kegel um den Stiel */
function clearTwigs(p: Vector3, prop: Matrix4, back: Matrix4): void {
  v.copy(p).applyMatrix4(back);
  const down = (MOP_AT.clamp - v.y) / (MOP_AT.clamp - MOP_AT.twigs), wide = TWIGS[0] + (TWIGS[1] - TWIGS[0]) * Math.min(1, Math.max(0, down)), r = Math.hypot(v.x, v.z);
  if (down > 1.1 || r >= wide || r < 1e-6) return;
  v.x *= wide / r; v.z *= wide / r;
  p.copy(v.applyMatrix4(prop));
}

function keepApart(ropes: readonly Rope[], k: number): void {
  for (const a of ids) for (let b = a + 1; b < CHAINS.count; b++) {
    const p = ropes[a].at[k], q = ropes[b].at[k], d = p.distanceTo(q);
    if (d >= APART || d < 1e-6) continue;
    v.copy(q).sub(p).multiplyScalar(((APART - d) / d) * 0.5);
    p.sub(v); q.add(v);
  }
}

/** Boden: nicht hindurch, und was aufliegt, haftet */
function touch(p: Vector3, old: Vector3): void {
  if (p.y > FLOOR) return;
  p.y = FLOOR;
  p.x += (old.x - p.x) * GRIP / ROUNDS; p.z += (old.z - p.z) * GRIP / ROUNDS;
}

function hold(rope: Rope, prop: Matrix4): void {
  let from = v.set(0, 0, 0).add(rope.rest[0]).applyMatrix4(prop).clone();
  rope.at.forEach((p, k) => { p.sub(from).setLength(rope.length[k]).add(from); from = p; });
}

/** Kein Glied schlägt schneller um als `most` Meter in diesem Schritt */
function calmDown({ at }: Rope, old: readonly Vector3[], root: Vector3, most: number): void {
  let shift = root;
  at.forEach((p, k) => { const own = w.copy(p).sub(old[k]).sub(shift).clampLength(0, most); p.copy(old[k]).add(shift).add(own); shift = p.clone().sub(old[k]); });
}

function step(ropes: readonly Rope[], prop: Matrix4, last: Matrix4, dt: number): void {
  const back = prop.clone().invert(), drag = Math.exp(-AIR * dt), old = ropes.map((r) => r.at.map((p) => p.clone()));
  for (const { at, before, rest } of ropes) at.forEach((p, k) => {
    p.add(w.copy(p).sub(before[k]).multiplyScalar(drag)); p.y -= GRAVITY * dt * dt;
    p.lerp(w.copy(rest[k + 1]).applyMatrix4(prop), STIFF[k]);
  });
  for (let round = 0; round < ROUNDS; round++) {
    for (const k of STIFF.keys()) keepApart(ropes, k);
    ropes.forEach((rope, c) => { rope.at.forEach((p, k) => { clearTwigs(p, prop, back); touch(p, old[c][k]); }); hold(rope, prop); });
  }
  ropes.forEach((rope, c) => {
    const root = rope.rest[0].clone().applyMatrix4(prop).sub(w.copy(rope.rest[0]).applyMatrix4(last));
    calmDown(rope, old[c], root, SLOW * dt + FOLLOW * root.length());
    for (const p of rope.at) p.y = Math.max(p.y, FLOOR);
    hold(rope, prop);
    rope.before = old[c];
  });
}

/** Drehung jedes Gelenks gegen seinen Vorgänger, ohne Verwindung */
function turnsOf({ rest, at }: Pick<Rope, "rest" | "at">, prop: Matrix4): Quaternion[] {
  let parent = new Quaternion().setFromRotationMatrix(prop), from = rest[0].clone().applyMatrix4(prop);
  return at.map((p, k) => {
    const now = v.copy(rest[k + 1]).sub(rest[k]).normalize().applyQuaternion(parent), world = new Quaternion().setFromUnitVectors(now, p.clone().sub(from).normalize()).multiply(parent), own = parent.clone().invert().multiply(world);
    parent = world; from = p;
    return own;
  });
}

const start = (prop: Matrix4): Rope[] => ids.map((c) => { const rest = [0, 1, 2, 3].map((k) => ropeEnd(c, k)), at = rest.slice(1).map((r) => r.clone().applyMatrix4(prop)); return { at, before: at.map((p) => p.clone()), rest, length: at.map((_, k) => rest[k + 1].distanceTo(rest[k])) }; });

/** Größter Abstand zwischen Anfang und Ende einer Runde */
const gapOf = (frames: readonly Vector3[][][]) => Math.max(...ids.flatMap((c) => STIFF.map((_, k) => frames[0][c][k].distanceTo(frames.at(-1)![c][k]))));

/** Punkte aller Ketten je Bild, in den Maßen der Figur. Schleifen laufen vor und nehmen die Runde, die sich am besten schließt. */
function simulate(clip: AnimationClip, path: readonly Matrix4[]): Vector3[][][] {
  const count = path.length - 1, fps = fpsOf(clip), stride = (clip.userData.stride as number | undefined) ?? 0, runs = Math.ceil(SETTLE / clip.duration), ropes = start(path[0]), steps = SUBSTEPS / fps;
  /** Weg der Figur durch den Raum. Der Boden steht, an ihm haften die Fransen. */
  const gone = (run: number, i: number) => stride * (run + i / count);
  const inRoom = (run: number, i: number, share: number) => { const at = path[i].clone(), next = path[Math.min(count, i + 1)]; at.elements.forEach((e, n) => { at.elements[n] = e + (next.elements[n] - e) * share; }); return new Matrix4().makeTranslation(0, 0, gone(run, i + share)).multiply(at); };
  const spot = (run: number, i: number) => ropes.map(({ at }) => at.map((p) => p.clone().setZ(p.z - gone(run, i))));
  let last = inRoom(0, 0, 0), best: Vector3[][][] = [], gap = Infinity;
  for (let run = 0; run < runs + ROUNDS_MOST && gap > CLOSE; run++) {
    const frames = [spot(run, 0)];
    for (let i = 0; i < count; i++) {
      for (let s = 1; s <= steps; s++) { const now = inRoom(run, i, s / steps); step(ropes, now, last, 1 / SUBSTEPS); last = now; }
      frames.push(spot(run, i + 1));
    }
    if (run >= runs && gapOf(frames) < gap) { gap = gapOf(frames); best = frames; }
  }
  return best;
}

/** Zwei Lagen einer Kette mischen: jedes Glied dreht um die Senkrechte herum. Geradeaus ginge der Weg durch den Boden. */
function bendOver(from: Vector3, one: readonly Vector3[], two: readonly Vector3[], start: Vector3, share: number): Vector3[] {
  let at = from;
  return one.map((p, k) => {
    const a = p.clone().sub(k ? one[k - 1] : from), b = two[k].clone().sub(k ? two[k - 1] : start), length = a.length(), up = (d: Vector3) => Math.asin(Math.min(1, Math.max(-1, d.y / d.length())));
    const round = Math.atan2(a.x, a.z), turn = Math.atan2(b.x, b.z) - round, yaw = round + (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * share, tilt = up(a) + (up(b) - up(a)) * share;
    at = new Vector3(Math.sin(yaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(yaw) * Math.cos(tilt)).multiplyScalar(length).add(at);
    return at;
  });
}

/** Ein Clip mit den Spuren der Fransen */
export function swinging(source: Source, clip: AnimationClip): AnimationClip {
  const path = propPath(source, clip), count = path.length - 1, frames = simulate(clip, path), seam = Math.round(SEAM * fpsOf(clip)), times = path.map((_, i) => (i / count) * clip.duration), rest = start(path[0]);
  // Zum Ende hin gleitet jede Kette auf ihren Anfang zu.
  const turns = frames.map((ropes, i) => { const share = between(count - seam, count, i); return ropes.map((at, c) => turnsOf({ rest: rest[c].rest, at: share > 0 ? bendOver(rest[c].rest[0].clone().applyMatrix4(path[i]), at, frames[0][c], rest[c].rest[0].clone().applyMatrix4(path[0]), share) : at }, path[i])); });
  const tracks = ids.flatMap((c) => [0, 1, 2].map((k) => new QuaternionKeyframeTrack(`${chainBone(c, k)}.quaternion`, times, steady(turns.map((t) => t[c][k])))));
  const out = new AnimationClip(clip.name, clip.duration, [...clip.tracks, ...tracks]);
  out.userData = clip.userData;
  return out;
}

/** Vorzeichen so, dass kein Schlüssel den langen Weg dreht */
function steady(list: readonly Quaternion[]): number[] {
  const out: number[] = [];
  let last = list[0];
  for (const q of list) { if (q.dot(last) < 0) q.set(-q.x, -q.y, -q.z, -q.w); out.push(...q.toArray()); last = q; }
  return out;
}
