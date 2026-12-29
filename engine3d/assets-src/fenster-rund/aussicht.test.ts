// Aussicht des Zimmers: Der Ring vom Vorplatz umfasst auch hier das Incendium.
import { test } from "node:test";
import { checkRing } from "../aussicht-korridor/testRing.ts";
import { createKit } from "../kit/index.ts";
import { scaleAt, seen, STONE, view } from "./view.ts";

test("FA-E-40: Durch das Fenster des Zimmers umfasst der Ring das Incendium, und der Stein ragt weit darüber hinaus", () => {
  for (const hour of ["glut", "abend", "silber", "silbernacht", "schwefel", "schwefelnacht"] as const) checkRing(view(createKit("fenster-rund").kit, hour).painting, STONE, (x, y, z) => { const [x0, y0] = seen(0, 0, z), k = scaleAt(z); return { x: (x - x0) / k, y: (y - y0) / k, depth: -z }; });
});
