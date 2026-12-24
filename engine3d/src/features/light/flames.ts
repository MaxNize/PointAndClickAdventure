// Flammen für die Aufnahme der Spiegelungen. Im Spiel zeichnen sie die Effekte in einem eigenen Durchgang (features/effects), in
// der Aufnahme fehlten sie also, und nachts hatte Gold nichts Helles zu spiegeln. Die Aufnahme malt sie als leuchtende Punkte.
import { Color, Vector3 } from "three/webgpu";
import type { Glow } from "../../render/captureGlow.ts";
import type { StageRoom } from "../../world/stage.ts";

/** Je Meter `rate`: Halbmesser und Höhe der Mitte über dem Knoten, wie die Effekte sie zeichnen (candle.ts, flame.ts) */
const SHAPE: Record<string, { radius: number; lift: number }> = { candle: { radius: 0.3, lift: 0.51 }, flame: { radius: 0.42, lift: 0.45 } };
/** Heller als im Bild: Dort schneidet die Belichtung ab, für die Spiegelung zählt das ganze Licht der Flamme. */
const FIRE = new Color(1, 0.5, 0.16).multiplyScalar(40);

/** Gibt zurück, was in einem Raum gerade brennt, in Weltachsen. */
export function createFlames({ world, node, drives }: Pick<StageRoom, "world" | "node" | "drives">): () => Glow[] {
  const all = Object.entries(world.emitters).flatMap(([name, e]) => {
    const shape = SHAPE[e.effect], at = node(e.node);
    return shape && at ? [{ name, at, radius: shape.radius * e.rate, lift: shape.lift * e.rate }] : [];
  });
  return () => all.filter(({ name }) => drives.isOn("emitters", name)).map(({ at, radius, lift }) => {
    at.updateWorldMatrix(true, false);
    const middle = at.getWorldPosition(new Vector3());
    middle.y += lift;
    return { at: middle, radius, color: FIRE };
  });
}
