// Reginas Wäsche (`waeschestange`) hängt vor der Vorderwand des Zimmers. Man sieht sie durch die offene Tür vom Korridor aus. Die
// Standardkamera steht hinter dieser Wand und blickt durch sie hindurch: Von dort hinge die Wäsche im Bild, deshalb fehlt sie dann.
import type { SceneCamera } from "../../features/director/scene.ts";
import type { WorldContext } from "../../world/context.ts";

const ROOM = "zimmer", PART = "part:waesche";
/** Bis hier (Planeinheiten, Tiefe im Raum) steht die Kamera vor der Wäsche. */
export const BEFORE = 960;
export const seen = (depth: number): boolean => depth < BEFORE;

export const createLaundry = ({ camera }: WorldContext): SceneCamera => ({
  room(room) {
    const linen = room.id === ROOM ? room.node(PART) : undefined;
    if (!linen) return undefined;
    // Läuft auch während der Türfahrt, anders als `update` der Szene.
    return { update() { linen.visible = seen(room.frame.toPlan(camera.position)[1]); }, dispose() {} };
  },
  update() {}, reset() {}, dispose() {},
});
