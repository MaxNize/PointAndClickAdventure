// Fenster des Wassers: der größte Sprung. Eine Scheibe hat jemand mit Blei geflickt.
import { tallWindow } from "../fenster-hoch-1/window.ts";

export default tallWindow("fenster-hoch-3", {
  element: "wasser", seed: "wasser",
  patched: [[0, 1]], cracks: [[-0.16, 1.12, 0.24], [0.4, 0.9, 0.1]],
  things: [{ kind: "kolben", at: [0.44, 0, 0.1] }],
});
