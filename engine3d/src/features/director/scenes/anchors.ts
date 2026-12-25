// Zeitanker einer laufenden Szene (FA-E-41): merkt sich, wann ihre Auslöser kamen, auf der Uhr des Spielkerns. Ab dem Ereignis, mit dem
// die Szene beginnt, hört sie zu, auch wenn ihr Bild noch auf den Raumwechsel wartet. Was die Prüfung vorher ausrechnet (flow.ts), geschieht hier.
import type { Runtime } from "@engine/core/runtime/runtime.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { actorState } from "../../../world/clips.ts";
import type { SceneFlags } from "../../../world/sceneFlags.ts";
import type { Scene, Trigger } from "../../../world/sceneSchema.ts";
import { timeOf } from "./flow.ts";

export type Anchors = {
  /** Sekunden ab Beginn der Szene, zu denen die Marke erreicht ist oder wird. Ohne Namen der Beginn. `undefined`: Ihr Auslöser kam noch nicht. */
  timeOf(mark: string | undefined): number | undefined;
  /** Marken, die `t` Sekunden nach Beginn erreicht sind */
  reached(t: number): string[];
  dispose(): void;
};

/** `now`: Sekunden seit Beginn der Szene. `marks`: erreichte Marken, auch auf sie darf eine Bedingung hören. */
export function createAnchors({ marks = {} }: Pick<Scene, "marks">, { state, events }: Pick<Runtime, "state" | "events">, flags: SceneFlags, now: () => number): Anchors {
  const triggers = Object.entries(marks).flatMap(([name, m]) => (typeof m === "object" && "when" in m ? [{ name, when: m.when }] : []));
  const hits = new Map<string, number>(), said = new Map<string, number>();
  // Eine erreichte Marke bleibt erreicht, auch wenn ihr Flag wieder fällt.
  const hit = (holds: (when: Trigger) => boolean) => { for (const { name, when } of triggers) if (!hits.has(name) && holds(when)) hits.set(name, now()); };
  const world = () => { const stand = actorState(state, flags.names); hit((when) => !("says" in when) && !("runs" in when) && evalCondition(when, stand)); };
  const runs = (id: string) => hit((when) => "runs" in when && when.runs === id);
  const says = ({ actor }: { actor: string }) => {
    const who = actor.replace(/^figur-/, ""), count = (said.get(who) ?? 0) + 1;
    said.set(who, count);
    hit((when) => "says" in when && when.says === who && (when.nth ?? 1) === count);
  };
  const offs = [
    events.on("say", says), events.on("cutsceneStarted", (e) => { runs(e.cutscene); world(); }), events.on("dialogOpened", (e) => runs(e.dialog)),
    events.on("flagChanged", world), events.on("inventoryChanged", world), flags.onChange(world),
  ];
  world();
  for (const id of [...state.cutscenes, ...(state.dialog ? [state.dialog.dialog] : [])]) runs(id);
  const time: Anchors["timeOf"] = (mark) => timeOf(marks, mark, (_when, name) => hits.get(name));
  return {
    timeOf: time,
    reached: (t) => Object.keys(marks).filter((name) => (time(name) ?? Infinity) <= t),
    dispose() { for (const off of offs) off(); },
  };
}
