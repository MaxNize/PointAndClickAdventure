// Der Kompass der Wegsuche (Vitrine 2 der Galerie): Die Nadel zeigt zur nächsten Ecke auf Lios Weg, nie zum Ziel. Steht er,
// zittert sie um ihre letzte Richtung. Rein darstellend. Knoten `pivot:nadel`, 0 Grad zeigt zur Rückwand, positiv gegen den
// Uhrzeigersinn von oben (befunde/a12.md).
import { MathUtils, Vector3 } from "three";
import type { WorldContext } from "../../world/context.ts";

/** Schwingt wie eine Magnetnadel: Hz und Dämpfung (1 schwingt nicht über) */
const SWING = { hz: 0.9, damping: 0.32 } as const;
/** Ausschlag des Zitterns in Ruhe (Grad) */
export const TREMBLE = 3;
/** Näher als das ist die Ecke erreicht, die Richtung wäre zufällig (Einheiten, 5 mm). */
const NEAR = 20;

/** Winkel zur Ecke `to`, von `from` aus, im Bogenmaß */
export const bearing = ([x, y]: readonly [number, number], to: readonly [number, number]) => Math.atan2(x - to[0], y - to[1]);
const wrap = (a: number) => MathUtils.euclideanModulo(a + Math.PI, 2 * Math.PI) - Math.PI;

export function createNeedle({ host, stage }: Pick<WorldContext, "host" | "stage">) {
  const { state } = host.runtime, here = new Vector3();
  let angle = 0, speed = 0, aim = 0, time = 0;
  return {
    update(dt: number) {
      const room = stage.active, node = room.id === "galerie" ? room.node("pivot:nadel") : undefined;
      if (!node || dt === 0) return;
      time += dt;
      const { player } = state, from = room.frame.toPlan(node.getWorldPosition(here)), corner = player.path.find((p) => Math.hypot(p[0] - player.x, p[1] - player.y) > NEAR);
      if (corner) aim = bearing(from, corner);
      const goal = aim + (corner ? 0 : MathUtils.DEG2RAD * TREMBLE * (0.6 * Math.sin(time * 5.1) + 0.4 * Math.sin(time * 8.3 + 1)));
      const w = 2 * Math.PI * SWING.hz, steps = Math.ceil(dt / 0.01), h = dt / steps;
      for (let i = 0; i < steps; i++) { speed += (w * w * wrap(goal - angle) - 2 * SWING.damping * w * speed) * h; angle = wrap(angle + speed * h); }
      node.rotation.z = angle;
    },
  };
}
