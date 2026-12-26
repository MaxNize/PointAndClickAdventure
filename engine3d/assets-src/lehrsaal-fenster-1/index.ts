// Fenster beim Athanor. Links der Große Wagen, auf der Bank trocknet jemandes Kräuterdose.
import { put, stack, tin } from "../kit/stores.ts";
import { hallWindow } from "./window.ts";

export default hallWindow("lehrsaal-fenster-1", {
  nr: 1,
  left: [[0.55, 2.72, 0.034], [0.4, 2.62, 0.03], [0.24, 2.3, 0.034], [0.08, 2.1, 0.03], [0.55, 1.8, 0.022], [0.24, 1.15, 0.024]],
  right: [[0.55, 2.02, 0.036], [0.4, 1.7, 0.03], [0.08, 1.84, 0.034], [0.24, 2.32, 0.024], [0.4, 2.85, 0.03], [0.55, 0.9, 0.024]],
  things: (kit) => stack(put(kit, tin(kit, { r: 0.05, h: 0.13, tone: 0.3 }), { at: [-0.4, 0, 0.12] }), put(kit, tin(kit, { r: 0.036, h: 0.09, lid: "open" }), { at: [-0.29, 0, 0.17] })),
});
