// Fingerschluss der Hände, die etwas halten (FA-E-41): Beugung und Spreizen je Finger in Grad, gemischt zwischen offen und geschlossen.
import { Euler, MathUtils, Quaternion, type Object3D } from "three/webgpu";

const { DEG2RAD, smoothstep } = MathUtils;
/** Beugung der drei Glieder, dann das Spreizen der Wurzel, beim Daumen dazu ihre Drehung um die Längsachse. Zählweise wie `Bend` in assets-src/kit/figur/grip.ts */
type Bend = readonly [number, number, number, number?, number?];
type Hand = Readonly<Record<"thumb" | "index" | "middle" | "ring" | "pinky", Bend>>;

/** Eine Hand allein: Die Finger liegen an der Wand und greifen unter die Standfläche, der Daumen bleibt an der Wand. */
const ROUND: Hand = { thumb: [-20, 0, 2], index: [5, 8, 12], middle: [8, 24, 56], ring: [10, 76, 36], pinky: [22, 80, 28] };
/** Beide Hände: Der Ballen liegt unten an der Wand, vier Kuppen tragen von unten, der Daumen liegt schräg an der Wand. Gesucht mit `holdOf` (grip.ts) an der Box der Mutter für die Lage der Hand aus `GRIP` in pass.ts. Der Test misst es an der Haut. */
const UNDER: Hand = { thumb: [-34, 10, 34, 16, 30], index: [1, 37, 39, 9], middle: [24, 46, 25, 0], ring: [36, 45, 30, -4], pinky: [46, 58, 30, -1] };
/** So kommt die Hand an und so löst sie sich: locker statt flach gestreckt */
const LOOSE: Hand = { thumb: [-22, 4, 8, 8, 8], index: [4, 12, 7, 5], middle: [8, 16, 9, 0], ring: [12, 20, 11, -4], pinky: [15, 22, 12, -9] };
/** Um diesen Anteil schließt ein Finger später: Zuerst tragen die hinteren, der Daumen legt sich zuletzt an. */
const LATE: Readonly<Record<keyof Hand, number>> = { thumb: 0.3, index: 0.2, middle: 0.12, ring: 0.05, pinky: 0 };

const flat = (x: number, bend: number) => new Quaternion().setFromEuler(new Euler(0, 0, -x * bend * DEG2RAD));
/** Drehung eines Glieds, `x` 1 für die Hand `_r`, −1 gespiegelt für `_l` */
function turnOf(name: keyof Hand, bend: Bend, i: number, x: number): Quaternion {
  const [a, b, c, spread = 0, roll = 0] = bend, euler = (ex: number, ey: number, ez: number) => new Quaternion().setFromEuler(new Euler(ex * DEG2RAD, ey * x * DEG2RAD, ez * x * DEG2RAD, "ZYX"));
  if (name !== "thumb") return i === 0 ? euler(spread, 0, -a) : flat(x, i === 1 ? b : c);
  if (i === 0) return euler(a, roll, -spread);
  const own = i === 1 ? b : c;
  return euler(own, 0, -own * 0.35);
}

/** Alle Finger einer Hand. `under`: Beide Hände tragen von unten, sonst umfasst ihn eine allein. */
export function createFingers(root: Object3D, side: "l" | "r") {
  const x = side === "l" ? -1 : 1, now = new Quaternion();
  const bones = (Object.keys(ROUND) as (keyof Hand)[]).flatMap((name) => [0, 1, 2].flatMap((i) => {
    const bone = root.getObjectByName(`${name}_${side}_${i}`);
    return bone ? [{ bone, late: LATE[name], round: ROUND[name][i]!, under: turnOf(name, UNDER[name], i, x), loose: turnOf(name, LOOSE[name], i, x) }] : [];
  }));
  return (closed: number, under: boolean, share: number) => {
    for (const { bone, late, round, under: hold, loose } of bones) {
      if (under) now.slerpQuaternions(loose, hold, smoothstep(closed, late, late + 0.7)); else now.copy(flat(x, round * closed));
      bone.quaternion.slerp(now, share);
    }
  };
}
