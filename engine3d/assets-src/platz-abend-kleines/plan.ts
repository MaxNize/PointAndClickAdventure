// Plätze der kleinen Dinge, raumlokal in Metern. Alles steht außerhalb der begehbaren Fläche (x 1 bis 11, z 1,2 bis 7,4) und unter Augenhöhe,
// damit Stadt, Stein und Figuren frei bleiben.
import type { V3 } from "../kit/solid.ts";

export const WALK = { x: [1, 11], z: [1.2, 7.4] } as const;
export const PLACES = {
  /** Schale am Weg, sie steht noch */ bowl: [0.2, 0, 0.6] as V3, /** umgestürzte Schale rechts der Brüstung */ toppled: [12.15, 0, 1.55] as V3,
  /** Geländer an der Kante: Pfosten von links nach rechts */ rail: [2.35, 0, 0.22] as V3, /** Opferkorb und Kerzen vor der Brüstung */ basket: [7.15, 0, 0.72] as V3,
} as const;
