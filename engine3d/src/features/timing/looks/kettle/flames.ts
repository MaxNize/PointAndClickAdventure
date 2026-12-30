// Das Feuer unter dem Kessel (FA-E-66): Je Flammenstufe brennen die Flammen des Raums stärker und die Glut heller. Unruhig zuckt es, wenn es niemand hält.
import { MathUtils, type Object3D } from "three/webgpu";
import type { BrewView } from "../../../../world/timingSchema.ts";
import type { LookRoom } from "../look.ts";

/** So weit zuckt die Flamme, wenn die Hitze schwankt, und kleiner wird sie nie. */
const SWING = 1.2, LEAST = 0.1;
/** Leuchten der Glut: Grundwert und was die Flamme dazugibt */
const EMBER = 0.35, MORE = 0.6;

export function createFlames({ drives, node }: Pick<LookRoom, "drives" | "node">) {
  let now = 1, on: BrewView | undefined;
  /** Eigenes Leuchten der Glut, falls es kein Antrieb des Raums führt */
  const own = new Map<Object3D, unknown>();
  /** Immer vom Stand des Raums aus gerechnet, sonst würde die Glut in der Pause von Bild zu Bild heller. */
  const glow = (names: readonly string[], share: number) => {
    for (const name of names) node(name)?.traverse((o) => {
      if (!own.has(o)) own.set(o, o.userData.glow);
      const led = drives.glow.get(name) ?? own.get(o);
      if (led !== undefined) o.userData.glow = Number(led) * share;
    });
  };
  return {
    /** `sway`: wie weit die Flamme neben ihrer Stufe liegt */
    update(dt: number, brew: BrewView, flame: number, sway: number) {
      if (on !== brew) { this.rest(); on = brew; }
      now = MathUtils.damp(now, brew.sizes[flame] ?? 1, 7, dt);
      const level = Math.max(LEAST, now + sway * SWING);
      for (const name of brew.fires) drives.thin.set(name, level);
      glow(brew.embers ?? [], EMBER + MORE * level);
    },
    /** Alles wieder wie im Raum */
    rest() {
      if (!on) return;
      for (const name of on.fires) drives.thin.delete(name);
      glow(on.embers ?? [], 1);
      own.clear(); now = 1; on = undefined;
    },
  };
}
