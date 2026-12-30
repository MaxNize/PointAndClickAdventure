// Kopf und Haar eines Schläfers auf dem Kissen, passend zu `cover` mit `sleeper`. Nur Umriss: kein Gesicht, bei allen dasselbe zerzauste
// Haar in anderer Lage, damit niemand am Haar zu erkennen ist. Maße ab Bettmitte, der Kopf liegt bei −Z.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { type Sleeper, TOP } from "./bedding.ts";

/** Halbe Breite, Höhe und Tiefe des Schädels: groß wie bei den Figuren im Spiel, nicht wie im Leben */
const SIZE: V3 = [0.112, 0.12, 0.134];
/** Mulde im Kissen: Hier liegt die Mitte des Kopfs */
export const headAt = ({ side, seed }: Sleeper): V3 => [side * 0.035 + 0.012 * Math.sin(seed * 5), TOP + 0.235, -0.675];
const ball = (n: number): V2[] => Array.from({ length: n + 1 }, (_, i): V2 => { const a = (Math.PI * i) / n; return [i % n ? Math.sin(a) : 0, -Math.cos(a)]; });

/** Eine Strähne vom Wirbel aus über den Kopf, das Ende fällt auf das Kissen */
function lock(kit: Kit, random: () => number, turn: number): BufferGeometry {
  const reach = 0.9 + random() * 0.55, points: V3[] = [], bend = (random() - 0.5) * 0.9;
  for (let i = 0; i <= 5; i++) {
    const t = i / 5, polar = 0.15 + t * reach * 1.25, a = turn + bend * t * t, lift = 1.12 + 0.05 * Math.sin(t * 3) + (t > 0.7 ? (t - 0.7) * (0.5 + random() * 0.6) : 0);
    points.push([Math.sin(polar) * Math.cos(a) * SIZE[0] * lift, Math.max(-0.1, Math.cos(polar) * SIZE[1] * lift), Math.sin(polar) * Math.sin(a) * SIZE[2] * lift]);
  }
  return kit.tube(points, 0.028 + random() * 0.01, { radial: 6, taper: (t) => 0.75 + 0.5 * t - 1.2 * t ** 3 });
}

export function sleeperHead(kit: Kit, who: Sleeper): BufferGeometry[] {
  const random = kit.rng(`haar-${who.seed}`), at = headAt(who), rotate: V3 = [-52, who.side * 34 + who.seed * 7, who.side * -26];
  const skull = kit.place(kit.lathe(ball(12), { segments: 20, bevel: 0 }), { scale: SIZE });
  const cap = kit.place(kit.deform(kit.lathe(ball(14), { segments: 30, bevel: 0 }), (p) => {
    const a = Math.atan2(p.z, p.x), r = 1.12 + 0.05 * Math.sin(a * 9 + p.y * 3 + who.seed) + 0.12 * (kit.noise(p.x * 3 + who.seed, p.y * 3, p.z * 3) - 0.5);
    const low = p.y < -0.25 ? 0.82 : 1; p.set(p.x * r * low, p.y * r * low, p.z * r * low);
  }), { scale: SIZE });
  const locks = Array.from({ length: 17 }, (_, i) => lock(kit, random, (i / 17) * Math.PI * 2 + random() * 0.3));
  return [skull, cap, ...locks].map((g) => kit.place(g, { at, rotate }));
}
