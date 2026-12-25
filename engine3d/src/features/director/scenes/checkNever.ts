// `scene.never` (FA-E-41): Löst in keinem Ablauf etwas die Marke aus, etwa wegen eines Tippfehlers im Flag, erscheint nichts, was an ihr hängt.
import type { ContentGraph } from "@engine/core/content/graph.ts";
import { suggest } from "../../../world/issues.ts";
import type { Scene, Trigger } from "../../../world/sceneSchema.ts";
import type { Add } from "./checkTimes.ts";
import { everHolds, knownBefore } from "./facts.ts";
import { flowsOf, MOST, type Flow, type FlowContent } from "./flow.ts";

export type Self = { on: Scene["on"]; id: string };
const starts = (flows: readonly Flow[], name: string) => flows.some((f) => f.events.some((e) => e.kind === "run" && e.name === name));
/** `name` läuft in der Szene, ist sie selbst oder startet sie */
function runsBeside(content: FlowContent, name: string, { id }: Self, flows: readonly Flow[]): boolean {
  return name === id || starts(flows, name) || starts(flowsOf(content, content.cutscenes.has(name) ? "cutscene" : "dialog", name), id);
}

/** `graph` nennt, was der übrige Inhalt setzt: Das kann schon vor der Szene gelten. `open`: Der Ablauf steht nicht fest, dann ist es kein Fehler. */
export function checkNever(when: Exclude<Trigger, { says: string }>, path: string, self: Self, flows: readonly Flow[], { content, graph, add, open }: { content: FlowContent; graph: ContentGraph; add: Add; open: Add }): void {
  const tell = flows.length >= MOST || flows.some((f) => f.open) ? open : add;
  if ("runs" in when) {
    if (!runsBeside(content, when.runs, self, flows)) tell("scene.never", `${path}.runs`, `„${when.runs}“ läuft in dieser Szene nie, die Marke wird nie erreicht`);
    return;
  }
  const before = knownBefore(graph, `content/${self.on}s/${self.id}.json`);
  if (flows.some((f) => everHolds(when, f.events, before))) return;
  const hint = "flag" in when ? ` ${suggest(when.flag, Object.keys(graph.flags).filter((f) => graph.flags[f]!.set.length > 0))}` : "";
  tell("scene.never", path, `die Bedingung gilt in keinem Ablauf dieser Szene, die Marke wird nie erreicht.${hint}`);
}
