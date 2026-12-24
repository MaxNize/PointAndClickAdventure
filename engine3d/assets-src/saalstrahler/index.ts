// Strahler für das Saallicht: dieselbe Bauart wie der Scheinwerfer an der Traverse, kleiner, starr an einem Rohr unter der
// Decke. Er leuchtet von links vorn auf Vorhang und Podest. Ursprung auf Raumnull unter dem Rohr.
import { Vector3 } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import { headParts, TILT, yoke } from "../scheinwerfer/kopf.ts";

const CEILING = 6.2, SCALE = 0.8;
/** Drehzapfen des Bügels, im Asset */
export const PIN: V3 = [0, 5.12, 0];
/** Standort im Raum (m) und Ziel: Vorhang, eine Handbreit rechts der Mitte, auf Brusthöhe eines Darstellers */
export const PLACE = [3.25, 3.4] as const, TARGET: V3 = [5, 1.35, 1.75];
const to = new Vector3(TARGET[0] - PLACE[0], TARGET[1] - PIN[1] + TILT * SCALE, TARGET[2] - PLACE[1]);
const YAW = Math.atan2(to.x, to.z), PITCH = Math.atan2(-to.y, Math.hypot(to.x, to.z));

export default defineAsset({
  id: "saalstrahler",
  budget: { triangles: 9000, size: [0.6, 1.7, 0.6], tolerance: 0.25 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.1, ground: false, wall: false });
    const [, y] = PIN, head = kit.pivot("saalstrahler-kopf", [0, -TILT, 0], ...headParts(kit, "saal-"), kit.marker("light", "saalstrahler", [0, 0, 0.23], [0, 0, 1]));
    head.rotation.x = PITCH;
    const hung = kit.pivot("saalstrahler-buegel", PIN, ...yoke(kit), kit.mesh(kit.tube([[0.03, 0.12, -0.02], [0.1, 0.06, -0.03], [0.245, -0.07, -0.06], [0.262, -0.18, -0.066], [0.226, -0.262, -0.055], [0.146, -0.275, -0.05]], 0.0075, { bend: 0.04, bendSegments: 3, radial: 7 }), "gummi"), head);
    hung.rotation.y = YAW;
    hung.scale.setScalar(SCALE);
    const rod = kit.tube([[0, y - 0.01, 0], [0, CEILING, 0]], 0.014, { radial: 10 }), clamps = [0.16, 0.5, 0.86].map((up) => kit.place(kit.bevelBox(0.05, 0.018, 0.036, { bevel: 0.003, rim: 0 }), { at: [0.008, y + up, 0] }));
    const plate = kit.place(kit.lathe([[0, 0], [0.085, 0], [0.085, 0.01], [0.03, 0.03], [0, 0.03]], { segments: 20, bevel: 0.002 }), { at: [0, CEILING - 0.001, 0], up: [0, -1, 0] });
    return kit.group(
      kit.mesh(kit.merge(rod, plate), "gusseisen"), kit.mesh(kit.merge(...clamps), "messing"),
      // Zuleitung am Rohr herunter in den Kopf
      kit.mesh(kit.tube([[0.024, CEILING - 0.02, 0], [0.024, y + 0.09, 0]], 0.0065, { radial: 7 }), "gummi"),
      hung, kit.marker("anchor", "saalstrahler", [0, y - TILT * SCALE, 0]),
    );
  },
});
