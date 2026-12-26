// Das mittlere Fenster, dahinter steht das Incendium. Das Sternbild ist der Schwan, die Bank ist frei: Hier schaut man hinaus.
import { hallWindow } from "../lehrsaal-fenster-1/window.ts";

export default hallWindow("lehrsaal-fenster-2", {
  nr: 2,
  left: [[0.55, 2.8, 0.04], [0.55, 2.2, 0.036], [0.4, 1.98, 0.026], [0.24, 2.36, 0.03], [0.08, 2.0, 0.034], [0.4, 1.15, 0.022]],
  right: [[0.55, 1.8, 0.03], [0.4, 2.12, 0.028], [0.24, 1.82, 0.026], [0.08, 1.7, 0.034], [0.55, 1.12, 0.036], [0.24, 2.75, 0.024]],
  things: () => ({}),
});
