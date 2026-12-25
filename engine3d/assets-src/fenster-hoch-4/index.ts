// Fenster der Erde, ganz rechts bei den Zimmern. Jemand gießt hier einen Zweig, der längst verdorrt.
import { tallWindow } from "../fenster-hoch-1/window.ts";

export default tallWindow("fenster-hoch-4", {
  element: "erde", seed: "erde", wing: { side: -1, angle: 24 },
  cracks: [[0.22, 1.98, 0.12]],
  things: [{ kind: "zweig", at: [0.4, 0, 0.1] }, { kind: "buecher", at: [-0.3, 0, 0.12], turn: -30 }],
});
