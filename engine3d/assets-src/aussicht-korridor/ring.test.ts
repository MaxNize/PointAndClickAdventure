// Aussicht des Korridors: Der Ring vom Vorplatz umfasst auch hier das Incendium.
import { test } from "node:test";
import { createKit } from "../kit/index.ts";
import { heightAt, scaleAt, STONE } from "./brush.ts";
import { view } from "./land.ts";
import { checkRing } from "./testRing.ts";

test("FA-E-40: Durch die Fenster des Korridors umfasst der Ring das Incendium, und der Stein ragt weit darüber hinaus", () => {
  for (const hour of ["tag", "glut", "abend", "silber", "silbernacht"] as const) checkRing(view(createKit("aussicht-korridor").kit, hour).painting, STONE, (x, y, z) => {
    const depth = Math.hypot(x, z), ground = heightAt(0, depth);
    return { x: (Math.atan2(x, -z) * depth) / scaleAt(depth), y: (y - ground) / scaleAt(depth), depth };
  });
});
