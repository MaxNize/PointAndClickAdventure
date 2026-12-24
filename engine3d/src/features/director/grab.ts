// Greifen und Einstecken: Der Kern nimmt einen Gegenstand, sobald Lio am Ziel steht, die Hand ist aber erst danach dort.
// Bis dahin bleibt er liegen, dann nimmt ihn die Hand mit und steckt ihn ein. Für Klicks ist er schon weg.
import { Box3, MathUtils, Vector3, type Object3D } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { WorldContext } from "../../world/context.ts";

/** Sekunden ab `interactionStarted`, passend zum Clip `reach` (0,7 s, Hand am Ziel von 0,28 bis 0,42 s) */
export const TOUCH = 0.28, HELD = 0.46, POCKET = 0.5, GONE = 0.68;

/** `hand`: 0 am alten Platz, 1 in der Hand. `size`: schrumpft, während er in der Tasche verschwindet. */
export const carry = (t: number) => ({ hand: MathUtils.smoothstep(t, TOUCH, HELD), size: Math.max(0.02, 1 - MathUtils.smoothstep(t, POCKET, GONE)) });

export function createGrab({ events, actor, stage }: WorldContext) {
  let held: { root: Object3D; palm: Object3D | undefined; room: string; t: number; middle: number; home: Vector3; restore(): void } | undefined;
  const at = new Vector3();
  const drop = () => { if (!held) return; held.root.visible = false; held.restore(); held = undefined; };
  const off = events.on("interactionStarted", ({ target, verb }) => {
    const root = verb === "take" ? actor(`gegenstand-${target}`)?.root : undefined;
    // Schon unsichtbar heißt: wirklich genommen. Sonst hat Lio nur etwas dazu gesagt.
    if (!root || root.visible) return;
    drop();
    const layers: [Object3D, number][] = [], home = root.position.clone(), scale = root.scale.clone(), box = new Box3();
    root.traverse((o) => { if (o.userData.target !== undefined) { layers.push([o, o.layers.mask]); o.layers.disableAll(); } else if ("geometry" in o) box.expandByObject(o); });
    let palm: Object3D | undefined;
    actor(PLAYER)?.root.traverseVisible((o) => { if (o.userData.grip) palm = o; /* Greifhand der Figur, von characterRig.ts markiert */ });
    held = {
      root, palm, room: stage.active.id, t: 0, home, middle: box.isEmpty() ? 0 : (box.min.y + box.max.y) / 2 - home.y,
      restore: () => { for (const [o, mask] of layers) o.layers.mask = mask; root.position.copy(home); root.scale.copy(scale); },
    };
  });
  return {
    update(dt: number) {
      if (!held) return;
      held.t += dt;
      const { root, palm, home, middle, t } = held;
      if (t >= (palm ? GONE : HELD) || stage.active.id !== held.room) return drop();
      root.visible = true;
      const { hand, size } = carry(t);
      root.scale.setScalar(size);
      // Die Hand fasst ihn in der Mitte, der Ursprung liegt am Boden.
      if (palm && hand > 0) root.position.lerpVectors(home, palm.getWorldPosition(at).setY(at.y - middle * size), hand);
    },
    dispose() { off(); drop(); },
  };
}
