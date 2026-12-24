// Vitrine 2: der Kompass der Wegsuche. Achteckig wie eine Kompassdose, das Samtpolster läuft in Strahlen auf ihn zu. Er
// hängt schräg im Kardanring, die Nadel dreht `director/needle.ts` zur nächsten Ecke des Wegs.
import type { Group } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import { FLOOR, showcase, showcaseHotspot } from "../kit/showcase.ts";
import { sunburst } from "../kit/showcaseParts.ts";
import { dial, needle, stand } from "./compass.ts";

const SIZE: [number, number, number] = [1.5, 1.05, 1.1];
/** Neigung des Zifferblatts gegen die Waagerechte in Grad, zur Kamera hin. */
const TILT = 36, HEIGHT = 0.206, DEPTH = -0.02;

export default defineAsset({
  id: "vitrine-kompass",
  budget: { triangles: 14100, size: SIZE },
  build(kit) {
    kit.ambient({ detail: 0, distance: 0.2, dirt: 0.2 });
    const lean = (group: Group, at: V3): Group => { group.position.set(...at); group.rotation.x = ((TILT - 90) * Math.PI) / 180; return group; };
    // Der Zapfen des Rings liegt 24 mm über der Rückseite des Blatts, deshalb sitzt der Ursprung um so viel tiefer
    const rad = (TILT * Math.PI) / 180, along = (d: number): V3 => [0, FLOOR + HEIGHT + d * Math.cos(rad), DEPTH + d * Math.sin(rad)];
    const upright = kit.group(...stand(kit, HEIGHT, DEPTH));
    upright.position.y = FLOOR - 0.002;
    return kit.group(
      ...showcase(kit, { size: SIZE, front: 0.44, label: ["KOMPASS DER WEGSUCHE"], style: "achteck", ink: "tafel", velvet: (plan, top, low) => sunburst(plan, top, low, 0.13, 36), light: { name: "vitrine-2-leiste", length: 1.06 }, tone: -0.75 }),
      upright, lean(kit.group(...dial(kit)), along(-0.024)),
      // Ruhelage: Spitze zur Rückwand. Drehung um z zählt von oben gesehen gegen den Uhrzeigersinn
      lean(kit.pivot("nadel", [0, 0, 0], ...needle(kit)), along(0.022)),
      kit.marker("anchor", "vitrine-2-blick", [0, 0.78, 0]), kit.marker("anchor", "vitrine-2-griff", [0.74, 0.93, 0.05], [1, 0, 0]),
      showcaseHotspot(kit, "hotspot-vitrine-2", SIZE),
    );
  },
});
