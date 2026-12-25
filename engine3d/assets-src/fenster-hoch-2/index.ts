// Fenster der Luft: Ein Flügel steht immer offen.
import { tallWindow } from "../fenster-hoch-1/window.ts";

export default tallWindow("fenster-hoch-2", {
  element: "luft", seed: "luft", wing: { side: 1, angle: 62 },
  cracks: [[-0.38, 1.74, 0.13]],
  things: [{ kind: "buecher", at: [-0.36, 0, 0.13], turn: 8 }],
});
