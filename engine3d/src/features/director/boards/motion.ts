// Wie sich die Stücke bewegen (FA-E-62): Geführte folgen der Hand, abgelegte setzen in rund 0,15 s weich auf, richtig und falsch gleich.
import type { Layout, Spot } from "./layout.ts";

export const LIFT = 0.018, HOVER = 0.004, FOCUS = 0.009;
/** Halbwertszeiten (s) */
const PACE = { at: 0.03, height: 0.035, angle: 0.045 };
export type Pose = { x: number; z: number; y: number; /** Bogenmaß, im Uhrzeigersinn */ angle: number };
export type Hand = { /** Stück in der Hand */ held?: string; at: Spot; /** Folgt genau der Maus */ direct: boolean; hover?: string | undefined; focus?: string | undefined };

/** Winkel, der dem jetzigen am nächsten liegt: Ein Stück dreht sich nie zurück, wenn es über die volle Umdrehung geht. */
export const nearest = (goal: number, now: number) => goal + 2 * Math.PI * Math.round((now - goal) / (2 * Math.PI));

export function createMotion(layout: Pick<Layout, "ids" | "restOf" | "angleOf">) {
  const poses = new Map<string, Pose>(layout.ids.map((id) => { const [x, z] = layout.restOf(id); return [id, { x, z, y: 0, angle: layout.angleOf(id) }]; }));
  return {
    poses,
    /** `still`: Bewegung verringern, alles springt ans Ziel und nichts hebt sich */
    update(dt: number, hand: Hand, still: boolean) {
      for (const [id, p] of poses) {
        const held = hand.held === id, [x, z] = held ? hand.at : layout.restOf(id), ease = (half: number) => (still ? 1 : 1 - 0.5 ** (dt / half));
        const y = still ? 0 : held ? LIFT : hand.focus === id ? FOCUS : hand.hover === id && !hand.held ? HOVER : 0, k = held && hand.direct ? 1 : ease(PACE.at);
        p.x += (x - p.x) * k; p.z += (z - p.z) * k;
        p.y += (y - p.y) * ease(PACE.height);
        p.angle += (nearest(layout.angleOf(id), p.angle) - p.angle) * ease(PACE.angle);
      }
    },
  };
}
