// Fenster des Feuers, ganz links beim Prüfungssaal. Dahinter stehen Incendium und Sonne. Hier wartet man, also ist die Bank blank.
import { tallWindow } from "./window.ts";

export default tallWindow("fenster-hoch-1", {
  element: "feuer", seed: "feuer",
  cracks: [[0.2, 0.36, 0.16]],
  things: [{ kind: "kerzen", at: [-0.42, 0, 0.12] }],
});
