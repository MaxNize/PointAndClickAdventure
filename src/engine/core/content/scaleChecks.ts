// Prüfungen der Waagen (FA-E-67, Asset-Vertrag: Waage). Verweise und nie gesetzte Flags prüft references.ts, fremde `setFlag`
// auf Flags der Waage counterChecks.ts.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex, ScaleEntry } from "./load.ts";
import { collectUses } from "./references.ts";
import { possibleSums } from "./scaleFacts.ts";

const isReachable = ({ def }: ScaleEntry) => possibleSums(Object.values(def.values), def.target + 1).has(def.target);

export function scaleErrors(content: ContentIndex): ContentError[] {
  const unreachable = [...content.scales.values()].filter((s) => !isReachable(s)).map(({ def, file }): ContentError => ({
    code: "scale.unreachable", file, message: `Keine Auswahl aus „values“ ergibt genau ${def.target}. So herrscht nie Gleichstand`,
  }));
  const unknown = collectUses(content).weighed.flatMap(({ type, scale, item, file, where }): ContentError[] => {
    const def = content.scales.get(scale)?.def;
    if (!def || item === undefined || Object.hasOwn(def.values, item)) return [];
    return [{ code: "scale.item-unknown", file, message: `${where}: ${type} nennt „${item}“, aber die Waage „${scale}“ hat dafür keinen Wert in „values“` }];
  });
  return [...unreachable, ...unknown];
}
