// Kamera am Brett (FA-E-62): Aus der weiten Ansicht müsste sie steil nach unten neigen, ruhig dauert das zu lange. Deshalb schneidet sie
// auf den Tisch und fährt dort nur noch gerade heran. Zurück schneidet sie auch, `backWay` entscheidet das mit denselben Grenzen.
import type { V3 } from "../track.ts";
import { backWay } from "../scenes/back.ts";
import { driftAt, poseOf, viewOf, type Drift, type View } from "../scenes/glide.ts";

/** So lange (s) fährt sie nach dem Schnitt heran, von so viel weiter weg */
export const PUSH_SEC = 2.8;
const FAR = 1.13;

type Eye = { position: V3; target: V3; fov: number };
export function pushIn({ position, target, fov }: Eye): Drift {
  const back = position.map((p, i) => target[i]! + (p - target[i]!) * FAR) as unknown as V3;
  return { from: viewOf(back, target, fov), to: viewOf(position, target, fov), sec: PUSH_SEC };
}
/** Bild `t` Sekunden nach dem Schnitt. `still` (Bewegung verringern): gleich am Ziel. */
export const seenAt = (push: Drift, t: number, still: boolean): View => (still ? push.to : driftAt(push, t));
/** Rückweg von dem, was `t` Sekunden nach dem Schnitt zu sehen ist */
export function wayHome(push: Drift, t: number, home: View, still: boolean) {
  const way = backWay((s) => seenAt(push, t + s, still), home);
  return { sec: still ? 0 : way.sec, poseAt: (s: number) => poseOf(way.from(s)) };
}
