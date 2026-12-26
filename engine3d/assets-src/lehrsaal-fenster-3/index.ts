// Fenster neben der Tafel, das Sternbild ist die Leier. Jemand hat eine Karte und ein leeres Glas liegen lassen.
import { jar, put, scroll, stack } from "../kit/stores.ts";
import { hallWindow } from "../lehrsaal-fenster-1/window.ts";

export default hallWindow("lehrsaal-fenster-3", {
  nr: 3,
  left: [[0.4, 2.7, 0.042], [0.55, 2.36, 0.028], [0.24, 2.3, 0.028], [0.4, 1.8, 0.03], [0.08, 1.9, 0.024], [0.55, 1.2, 0.026]],
  right: [[0.55, 2.62, 0.026], [0.24, 2.44, 0.034], [0.4, 1.96, 0.028], [0.08, 2.1, 0.028], [0.24, 1.18, 0.034], [0.55, 1.72, 0.022]],
  things: (kit) => stack(put(kit, scroll(kit, 0.024, 0.42), { at: [0.12, 0.024, 0.14], rotate: [0, 12, 0] }), put(kit, jar(kit, { r: 0.042, h: 0.12 }), { at: [0.44, 0, 0.12] })),
});
