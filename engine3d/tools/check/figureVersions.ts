// Eine Figur in ihren Fassungen: die normale, dazu freiwillig eine feine mit mehr Dreiecken (docs/vertrag/figur.md). Jede besteht
// dieselben Regeln, und beide passen zusammen.
import { overLimit } from "../../assets-src/kit/figur/limits.ts";
import { loadFigure, trianglesOf } from "./figure.ts";
import { pairErrors } from "./figurePair.ts";
import type { Report } from "./figureFindings.ts";
import { checkFigure, measureFigure, type Options } from "./figureRules.ts";

export type Versions = { normal: Uint8Array; fine?: Uint8Array | undefined };
type Rest = [spec: Parameters<typeof measureFigure>[1], animations: Parameters<typeof measureFigure>[2], options?: Omit<Options, "detail">];

/** Der Code bleibt vorn, daran erkennt der Figurenraum die Meldung. */
const named = (list: readonly string[]) => list.map((text) => text.replace(/^(figure\.[a-z-]+: )?/, "$1feine Fassung: "));

/**
 * Gibt es nur die normale Fassung, gelten für sie die Regeln aus figureRules.ts, mehr nicht. Eine Ausnahme in anpassung.json gilt für
 * beide Fassungen. Überflüssig ist sie erst, wenn keine sie braucht.
 */
export async function checkVersions({ normal, fine }: Versions, ...[spec, animations, options = {}]: Rest): Promise<Report> {
  if (!fine) return checkFigure(normal, spec, animations, options);
  const [own, other] = await Promise.all([loadFigure(normal), loadFigure(fine)]), apart = pairErrors(own, other);
  // Passen sie nicht zusammen, sagen Stoff und Gang der feinen Fassung nichts. Die Grenze gilt trotzdem.
  if (apart.length) {
    const first = await measureFigure(normal, spec, animations, options), over = overLimit(trianglesOf(other), spec.role, "fein");
    return { errors: [...first.errors, ...apart, ...named(over ? [over] : [])], warnings: first.warnings, info: first.info };
  }
  const first = await measureFigure(normal, spec, animations, options), second = await measureFigure(fine, spec, animations, { ...options, detail: "fein" });
  const unused = first.unused.filter(({ entry }) => second.unused.some((u) => u.entry === entry));
  return { errors: [...first.errors, ...named(second.errors), ...unused.map((u) => u.text)], warnings: [...first.warnings, ...named(second.warnings)], info: `${first.info}; fein: ${second.info}` };
}
