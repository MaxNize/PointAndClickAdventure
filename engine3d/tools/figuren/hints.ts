// Was beim Übernehmen einer Figur auffällt, bevor jemand sie baut: Gang und Greifhand. Für `npm run figur` und den Figurenraum.
import type { Imported } from "../../assets-src/kit/import/figure.ts";
import { MAX_SLIP } from "../check/figureRules.ts";

export const cm = (m: number) => (m * 100).toFixed(1).replace(".", ",");

/** Was der Import am Gang korrigiert hat. */
export function gaitDone({ gait }: Pick<Imported, "gait">): string[] {
  if (!gait?.timing) return [];
  const { before, after, change } = gait;
  return [`         Gang: Fuß rutschte ${cm(before.slip)} cm, jetzt ${cm(after.slip)} (Fuß höchstens ${cm(Math.max(change!.shift, change!.lift))} cm verschoben, Gelenke ${change!.turn.toFixed(1)}°)`];
}

const slips = ({ gait }: Pick<Imported, "gait">) => (gait && !gait.timing && gait.after.slip > MAX_SLIP ? [`figure.gait-slip: Fuß rutscht im Gang ${cm(gait.after.slip)} cm, keine Korrektur gelang, der gelieferte Gang bleibt`] : []);

/** Hinweise mit Code. Sie ändern die Ampel nicht. */
export function hintsOf(plan: Imported): string[] {
  const { source, delivery } = plan, busy = !delivery.figure.reach && [...source.parts.values()].some((p) => p.joint.some((j, i) => p.weight[i] > 0 && source.bones[j].name === "prop_r"));
  return [...slips(plan), ...(busy ? ["figure.hand-busy: In der Greifhand steckt eine Requisite"] : [])];
}
