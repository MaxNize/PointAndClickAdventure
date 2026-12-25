// Rückfahrt von einer Szene zur Folgekamera (FA-E-41). Spiel und Prüfung rechnen hier mit denselben Zahlen.
import { MathUtils } from "three";
import { BACK_MOST, BACK_SEC } from "../../../world/sceneSchema.ts";
import type { V3 } from "../track.ts";
import { calmOf, isCalm, LIMITS } from "./calm.ts";
import { near, poseOf, zoom, type View } from "./glide.ts";

type From = View | ((t: number) => View);
export type Back = { /** Dauer (s), 0 schneidet */ sec: number; /** Bild, das unter der Rückfahrt ausläuft, `t` ab ihrem Beginn */ from(t: number): View };
/** Bremsweg des alten Bildes (s). Zuerst läuft es aus wie geplant. */
const BRAKES = [0, 1.5, 3];
/** So lange (s) darf sie höchstens dauern, wenn das Bild der Folgekamera fast dasselbe zeigt: Dort wäre ein Schnitt ein kleiner Sprung. */
const NEAR_MOST = 15;
/** Fast dasselbe Bild: Ort (m), Drehung (Grad), Größe. Darüber ist es ein echter Schnitt. */
const ALIKE = { far: 1.5, turn: 20, size: 1.4 };

const running = (from: From) => (typeof from === "function" ? from : () => from);
/** Bild `t` Sekunden nach Beginn der Rückfahrt, wie am Pult: Ort und Ziel laufen mit smoothstep zurück. `from` darf sich noch bewegen, es läuft darunter aus. */
export function backAt(from: From, home: View, sec: number): (t: number) => { position: V3; target: V3 } {
  const at = running(from), b = poseOf(home), mix = (p: V3, q: V3, k: number) => p.map((v, c) => MathUtils.lerp(v, q[c]!, k)) as unknown as V3;
  return (t) => { const a = poseOf(at(t)), k = MathUtils.smoothstep(t, 0, sec); return { position: mix(a.position, b.position, k), target: mix(a.target, b.target, k) }; };
}

/** Zeigen beide Bilder fast dasselbe? */
export function alike(a: View, b: View): boolean {
  const far = Math.hypot(...a.position.map((v, i) => v - b.position[i]!)), turn = Math.hypot(near(a, b.yaw).yaw - b.yaw, a.pitch - b.pitch);
  return far < ALIKE.far && turn < ALIKE.turn && Math.abs(zoom(a.fov) - zoom(b.fov)) < Math.log(ALIKE.size);
}

/** Bewegung, die in `sec` Sekunden weich zum Stehen kommt */
const braked = (at: (t: number) => View, sec: number) => (t: number): View => {
  if (sec === 0) return at(t);
  const x = Math.min(1, t / sec);
  return at(sec * (x - x ** 3 + x ** 4 / 2)); // Tempo 1 − smoothstep, zusammen die halbe Zeit
};

/** Kürzeste ruhige Dauer bis `most` Sekunden, sonst `undefined` */
function calmSec(from: From, home: View, most: number): number | undefined {
  const calm = calmOf(backAt(from, home, BACK_SEC), 0, BACK_SEC, 0.02), over = (of: keyof typeof LIMITS) => Math.max(...calm.map((c) => Math.abs(c[of]))) / LIMITS[of];
  // Doppelte Dauer halbiert jedes Tempo und viertelt jede Beschleunigung. 3 % Luft, weil nur an einzelnen Zeitpunkten gemessen wird.
  const longer = 1.03 * Math.max(over("pan"), over("tilt"), Math.sqrt(over("pull")), Math.sqrt(over("twist")));
  let sec = BACK_SEC * Math.max(1, longer);
  if (typeof from !== "function") return sec > most ? undefined : sec;
  // Läuft das alte Bild noch, addieren sich beide Tempi, dann stimmt die Rechnung nicht genau.
  sec = Math.min(sec, most);
  for (; sec <= most; sec *= 1.15) if (isCalm(calmOf(backAt(from, home, sec), 0, sec, 0.05))) return sec;
  return undefined;
}

/**
 * Rückfahrt ohne eigenes `back`: mindestens `BACK_SEC` und so lange, dass die Kamera ruhig bleibt. Bräuchte sie mehr als `BACK_MOST`,
 * bremst zuerst das alte Bild. Reicht auch das nicht, schneidet sie, aber nie auf ein Bild, das fast dasselbe zeigt.
 */
export function backWay(from: From, home: View): Back {
  if (typeof from !== "function") return { sec: calmSec(from, home, BACK_MOST) ?? 0, from: () => from };
  for (const brake of BRAKES) {
    const at = braked(from, brake), sec = calmSec(at, home, BACK_MOST);
    if (sec !== undefined) return { sec, from: at };
  }
  const at = braked(from, BRAKES.at(-1)!);
  return { sec: alike(from(0), home) ? calmSec(at, home, NEAR_MOST) ?? NEAR_MOST : 0, from: at };
}
/** Nur die Dauer */
export const backSec = (from: From, home: View): number => backWay(from, home).sec;
