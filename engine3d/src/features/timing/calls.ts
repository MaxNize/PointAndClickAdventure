// Zurufe der Zeitspiele für den Klang (FA-E-63, FA-E-64, FA-E-66): `<zeitspiel>-<name>` in sounds.json. Fehlt ein Eintrag, bleibt es still.
import type { Room3D } from "../../world/schema.ts";
import { FALL } from "./looks/kettle/level.ts";
import type { Judged, OpenTiming, TimingSource } from "./source.ts";

const VERDICTS = ["hit", "miss", "boiled", "solved"] as const, FLAMES = ["flame-up", "flame-down"] as const;
export const callName = (timing: string, what: string) => `${timing}-${what}`;
const dropOf = (item: string) => `drop-${item}`;
/** Alle Zurufe, die in diesem Raum vorkommen können: je Wertung einer, dazu je Fehler der Figur einer, sobald man ihn sieht, beim Brauen je Zutat und für die Flamme */
export const timingCalls = ({ timings }: Pick<Room3D, "timings">) => Object.entries(timings).flatMap(([id, { acts, brew }]) =>
  [...VERDICTS, ...Object.keys(acts ?? {}), ...(brew ? [...FLAMES, ...Object.keys(brew.drops).map(dropOf)] : [])].map((what) => callName(id, what)));

/** Ruft `say` einmal je Wertung und einmal, sobald ein Fehler zu sehen ist. `update` einmal je Bild, `clock`: Spieluhr (ms) */
export function createTimingCalls(source: TimingSource, say: (name: string) => void, clock: () => number = () => 0) {
  let seen: number | undefined, fire: { run: number; flame: number } | undefined, soon: { name: string; at: number }[] = [];
  const later = (name: string) => void soon.push({ name, at: clock() + FALL * 1000 });
  const judged = ({ timing, verdict, item }: Judged) => {
    const name = callName(timing, verdict);
    // Eine Zutat hört man erst, wenn sie den Sud trifft, und erst dann stößt er sie ab. Das Holz rührt sofort.
    if (item !== undefined && verdict === "miss") later(name); else say(name);
    if (item !== undefined && verdict === "hit") later(callName(timing, dropOf(item)));
  };
  /** Die Stufe der Flamme ändert nur der Spieler. Zu Beginn einer Runde steht sie einfach da. */
  const flame = (open: OpenTiming | undefined) => {
    const now = open?.phase === "play" && open.heat ? { run: open.run, flame: open.heat.flame } : undefined;
    if (now && now.run === fire?.run && now.flame !== fire.flame) say(callName(open!.timing, now.flame > fire.flame ? FLAMES[0] : FLAMES[1]));
    fire = now;
  };
  return {
    dispose: source.onJudged(judged),
    update() {
      const { open } = source, run = open?.phase === "play" && open.call && open.at >= open.call.shownAt && open.call.wrong ? open.run : undefined;
      // Macht sie denselben Fehler in dieser Runde noch einmal, war er dazwischen nicht zu sehen.
      if (run !== undefined && run !== seen) say(callName(open!.timing, open!.call!.act));
      seen = run;
      flame(open);
      const due = soon.filter(({ at }) => at <= clock());
      if (due.length) { soon = soon.filter((s) => !due.includes(s)); for (const { name } of due) say(name); }
    },
  };
}
