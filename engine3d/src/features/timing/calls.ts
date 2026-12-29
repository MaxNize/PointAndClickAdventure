// Zurufe der Zeitspiele für den Klang (FA-E-63, FA-E-64): `<zeitspiel>-<name>` in sounds.json. Fehlt ein Eintrag, bleibt es still.
import type { Room3D } from "../../world/schema.ts";
import type { TimingSource } from "./source.ts";

const VERDICTS = ["hit", "miss", "boiled", "solved"] as const;
export const callName = (timing: string, what: string) => `${timing}-${what}`;
/** Alle Zurufe, die in diesem Raum vorkommen können: je Wertung einer, dazu je Fehler der Figur einer, sobald man ihn sieht */
export const timingCalls = ({ timings }: Pick<Room3D, "timings">) => Object.entries(timings).flatMap(([id, { acts }]) => [...VERDICTS, ...Object.keys(acts ?? {})].map((what) => callName(id, what)));

/** Ruft `say` einmal je Wertung und einmal, sobald ein Fehler zu sehen ist. `update` einmal je Bild */
export function createTimingCalls(source: TimingSource, say: (name: string) => void) {
  let seen: number | undefined;
  return {
    dispose: source.onJudged(({ timing, verdict }) => say(callName(timing, verdict))),
    update() {
      const { open } = source, run = open?.phase === "play" && open.call && open.at >= open.call.shownAt && open.call.wrong ? open.run : undefined;
      // Macht sie denselben Fehler in dieser Runde noch einmal, war er dazwischen nicht zu sehen.
      if (run !== undefined && run !== seen) say(callName(open!.timing, open!.call!.act));
      seen = run;
    },
  };
}
