// Das Licht, das dem Grün an den Toren aufgemalt ist: `bild` nimmt keins vom Raum an. Es folgt den Lampen aus tore/lights.json bei offenem Tor.
import { AXIS, GATE } from "../tore-huelle/plan.ts";

/** Helligkeit an einem Ort im Hof, 0 bis 1: vor dem Tor und oben an der Krone am hellsten, in den Ecken und unten dunkel */
export function light(x: number, y: number, z: number): number {
  const gate = Math.exp(-(((x - AXIS) / 4.2) ** 2) - (Math.max(0, z - 3) / 4) ** 2), crown = Math.min(1, Math.max(0, (y - 3.1) / 1.7)), sill = Math.exp(-(((y - GATE.y) / 3) ** 2));
  return Math.min(1, 0.3 + 0.3 * gate * (0.5 + 0.5 * sill) + 0.38 * crown);
}
