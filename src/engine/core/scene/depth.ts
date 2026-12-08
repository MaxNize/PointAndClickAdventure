// Tiefenskalierung (FA-E-10, Engine-Konzept: Raum, Koordinaten und Tiefe). Linear zwischen depth.far und depth.near,
// außerhalb geklemmt.
import type { Room } from "../schema/index.ts";

export function depthScale(y: number, depth: Room["depth"]): number {
  const { far, near } = depth;
  const t = Math.min(1, Math.max(0, (y - far.y) / (near.y - far.y)));
  return far.scale + t * (near.scale - far.scale);
}

/**
 * Skalierung eines Akteurs an der y-Position `y` (FA-E-10, für Props FA-E-29): Tiefe des Raums mal `unit` (Raumeinheiten
 * je viewBox-Einheit). `mirrored` spiegelt nur waagerecht, z. B. Figur nach links (FA-E-11) oder Prop mit `flip` (FA-E-28).
 */
export function placementScale(y: number, depth: Room["depth"], unit = 1, mirrored = false): { x: number; y: number } {
  const s = depthScale(y, depth) * unit;
  return { x: mirrored ? -s : s, y: s };
}
