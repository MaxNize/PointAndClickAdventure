// Hinweise zu den Sanduhren (FA-E-65, Asset-Vertrag: Sanduhr). Verweise und nie gesetzte Flags prüft references.ts, fremde `setFlag`
// auf Flags der Uhr counterChecks.ts.
import type { ContentError } from "../schema/index.ts";
import type { ContentIndex } from "./load.ts";
import { collectUses } from "./references.ts";

/**
 * Warnungen: Der Inhalt läuft, aber vermutlich fehlt etwas. Eine Uhr, die niemand anhält, läuft immer ab, auch wenn der Spieler
 * rechtzeitig fertig ist. Gemeldet einmal je Uhr. Der Validator zählt sie nicht als Fehler.
 */
export function clockWarnings(content: ContentIndex): ContentError[] {
  const { timed } = collectUses(content), named = (type: "startClock" | "stopClock") => new Set(timed.flatMap((t) => (t.type === type ? [t.clock] : [])));
  const started = named("startClock"), stopped = named("stopClock");
  return [...content.clocks.values()].filter(({ def: { id } }) => started.has(id) && !stopped.has(id)).map(({ def: { id }, file }) => ({
    code: "clock.never-stopped", file, message: `Sanduhr „${id}“ wird gestartet, aber nirgends angehalten. Ohne stopClock läuft sie immer ab, auch wenn alles rechtzeitig geschafft ist`,
  }));
}
