// Feste Ansichten für Bilder (`npm run shot -- --scene game --view links`), aus Maßen und Standardkamera des Raums abgeleitet.
// `standard` ist die Kamera des Spiels selbst und steht deshalb nicht hier.
import type { Room } from "@engine/core/schema/index.ts";
import { METERS_PER_UNIT } from "../world/roomFrame.ts";
import type { Vec3 } from "../world/schema.ts";
import type { StandardView } from "../world/standardView.ts";

/** Raumlokale Meter, `fov` senkrecht in Grad */
export type Shot = { from: Vec3; to: Vec3; fov: number };
/** `tuer` zeigt die erste Tür des Raums, `tuer-<raum>` die Tür dorthin. */
export const viewsOf = (def: Room) => ["standard", "links", "mitte", "rechts", "tuer", ...Object.values(def.hotspots ?? {}).flatMap((h) => (h.exit ? [`tuer-${h.exit.room}`] : []))];

const FOV = 38, EYE = 1.8;
/** So viel vom Weg der Standardkamera zu ihrem Blickpunkt geht die Ansicht näher heran */
const CLOSER = 0.45;
/** Abstand zur Tür in Metern, von der Raummitte her gesehen */
const DOOR_DISTANCE = 3.2, DOOR_BEYOND = 0.6;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function shotOf(name: string, { def, view, outline, floorAt }: { def: Room; view: StandardView; /** Grundriss */ outline: readonly (readonly [number, number])[]; floorAt(p: [number, number]): number }): Shot | undefined {
  const xs = outline.map(([x]) => x * METERS_PER_UNIT), zs = outline.map(([, z]) => z * METERS_PER_UNIT), [left, right, back, front] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const sides: Record<string, number> = { links: 0.19, mitte: 0.5, rechts: 0.81 }, side = sides[name];
  if (side !== undefined) {
    const { position: p, target: t } = view, x = mix(left, right, side), middle = (left + right) / 2;
    // Von etwas weiter innen schräg nach außen, damit auch die Seitenwand ins Bild kommt.
    return { from: [mix(middle, x, 0.4), Math.max(EYE, mix(p[1], t[1], CLOSER)), mix(p[2], t[2], CLOSER)], to: [x, t[1], Math.max(back, t[2] - 0.5)], fov: FOV };
  }
  if (name !== "tuer" && !name.startsWith("tuer-")) return undefined;
  const wanted = name.slice("tuer-".length), door = Object.values(def.hotspots ?? {}).find((h) => h.exit && h.walkTo && (name === "tuer" || h.exit.room === wanted));
  if (!door?.walkTo) return undefined;
  const { x, y } = door.walkTo, at = [x * METERS_PER_UNIT, y * METERS_PER_UNIT] as const, floor = floorAt([x, y]);
  const out = [at[0] - (left + right) / 2, at[1] - (back + front) / 2] as const, far = Math.hypot(...out) || 1, dir = [out[0] / far, out[1] / far] as const;
  return {
    from: [at[0] - dir[0] * DOOR_DISTANCE, floor + 1.7, at[1] - dir[1] * DOOR_DISTANCE],
    to: [at[0] + dir[0] * DOOR_BEYOND, floor + 1.3, at[1] + dir[1] * DOOR_BEYOND], fov: FOV,
  };
}
