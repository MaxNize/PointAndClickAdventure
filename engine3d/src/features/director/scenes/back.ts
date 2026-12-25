// Rückfahrt von einer Szene zur Folgekamera (FA-E-41). Spiel und Prüfung rechnen hier mit denselben Zahlen.
import { MathUtils } from "three";
import { BACK_MOST, BACK_SEC } from "../../../world/sceneSchema.ts";
import type { V3 } from "../track.ts";
import { calmOf, LIMITS } from "./calm.ts";
import { poseOf, type View } from "./glide.ts";

/** Bild `t` Sekunden nach Beginn der Rückfahrt, wie am Pult: Ort und Ziel laufen mit smoothstep zurück. */
export function backAt(from: View, home: View, sec: number): (t: number) => { position: V3; target: V3 } {
  const a = poseOf(from), b = poseOf(home), mix = (p: V3, q: V3, k: number) => p.map((v, c) => MathUtils.lerp(v, q[c]!, k)) as unknown as V3;
  return (t) => { const k = MathUtils.smoothstep(t, 0, sec); return { position: mix(a.position, b.position, k), target: mix(a.target, b.target, k) }; };
}

/** Dauer der Rückfahrt ohne eigenes `back` (s): mindestens `BACK_SEC` und so lange, dass die Kamera ruhig bleibt. Wären das mehr als `BACK_MOST`, schneidet sie (0). */
export function backSec(from: View, home: View): number {
  const calm = calmOf(backAt(from, home, BACK_SEC), 0, BACK_SEC, 0.02), over = (of: keyof typeof LIMITS) => Math.max(...calm.map((c) => Math.abs(c[of]))) / LIMITS[of];
  // Doppelte Dauer halbiert jedes Tempo und viertelt jede Beschleunigung. 3 % Luft, weil nur an einzelnen Zeitpunkten gemessen wird.
  const longer = 1.03 * Math.max(over("pan"), over("tilt"), Math.sqrt(over("pull")), Math.sqrt(over("twist")));
  const sec = BACK_SEC * Math.max(1, longer);
  return sec > BACK_MOST ? 0 : sec;
}
