// Flüssigkeiten an einer Figur (`liquids` in world3d/figuren/<id>.json): schwappen nach allen anderen Bewegungen des Rigs,
// bleiben in den genannten Clips beim Clip und leuchten auf, solange eine Bedingung gilt.
import type { Object3D } from "three";
import { evalCondition, type WorldState } from "@engine/core/state/conditions.ts";
import { createFlywheel } from "./flywheel.ts";
import { createLiquid, type Liquid } from "./liquids.ts";
import type { FigureLiquid } from "./schema.ts";

export type FigureLiquids = {
  readonly list: readonly Liquid[];
  /** Aus: Alles bleibt wie im Clip, für Vergleiche */
  on: boolean;
  /** Zuletzt im Bild. `weight`: Anteil eines Clips an der Haltung, 0 bis 1 */
  update(dt: number, weight: (clip: string) => number): void;
  /** Neuer Spielstand. `snap`: steht sofort, und ein Aufleuchten auf Zeit (`forMs`) beginnt nicht. */
  sync(state: WorldState, snap: boolean): void;
  reset(): void;
};

type Swell = NonNullable<FigureLiquid["swell"]>;

/** Leuchtstärke als Faktor. `forMs` wie bei den Antrieben: Es beginnt nur beim Wechsel von aus nach an (drives.ts). */
export function createSwell({ when, to, ms, offMs = ms, forMs }: Swell) {
  const ramp = createFlywheel(0, ms / 1000, offMs / 1000);
  let time = 0, on = false, until: number | undefined;
  return {
    sync(state: WorldState, snap: boolean) {
      const before = on;
      on = evalCondition(when, state);
      if (forMs === undefined) ramp.set(on, time, snap);
      else if (snap || !on) { ramp.set(false, time, snap); until = undefined; }
      else if (!before) { ramp.set(true, time); until = time + forMs / 1000; }
    },
    update(dt: number): number {
      time += dt;
      if (until !== undefined && time >= until) { ramp.set(false, until); until = undefined; }
      const x = ramp.level(time);
      return 1 + (to - 1) * x * x * (3 - 2 * x);
    },
  };
}

export function createFigureLiquids(root: Object3D, defs: readonly FigureLiquid[] = [], calm?: () => boolean): FigureLiquids {
  const all = defs.map(({ keepClips = [], swell, ...def }) => {
    const liquid = createLiquid(root, def, calm && { calm });
    return { liquid, keepClips, swell: swell && { ...createSwell(swell), to: swell.to }, glow: (liquid.mesh.userData.glow as number | undefined) ?? 1 };
  });
  const own: FigureLiquids = {
    list: all.map((l) => l.liquid), on: true,
    update(dt, weight) {
      if (!own.on) return;
      for (const { liquid, keepClips, swell, glow } of all) {
        const kept = Math.min(1, keepClips.reduce((sum, clip) => sum + weight(clip), 0));
        liquid.update(dt, 1 - kept * kept * (3 - 2 * kept));
        if (!swell) continue;
        // Mit dem Leuchten gerät die Flüssigkeit in Bewegung, bei „Bewegung verringern“ leuchtet sie nur.
        const gain = swell.update(dt);
        liquid.set({ glow: glow * gain, stir: calm?.() || swell.to <= 1 ? 0 : (gain - 1) / (swell.to - 1) });
      }
    },
    sync(state, snap) { for (const { swell } of all) swell?.sync(state, snap); },
    reset() { for (const { liquid } of all) liquid.reset(); },
  };
  return own;
}
