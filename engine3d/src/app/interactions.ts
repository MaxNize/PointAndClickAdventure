// Merkt, wann Lio eine Aktion wirklich beginnt. Der Kern meldet nur Wege und Effekte, nicht die Ankunft. Hier fällt
// `approaching` von true auf false, ohne dass ein anderer Befehl die Aktion ersetzt oder eine Sanduhr sie verworfen hat (FA-E-65).
import { ALLOWED_WHILE_BUSY, CHECK_REST_THEMSELVES, KEEPS_APPROACH, type Command, type CommandResult } from "@engine/core/runtime/commands.ts";
import { findTarget, looksFromAfar } from "@engine/core/interaction/targets.ts";
import type { EventBus } from "@engine/core/runtime/events.ts";
import type { RuntimeHost } from "./runtimeHost.ts";
import type { SceneEvents } from "../world/context.ts";

type Action = Extract<Command, { type: "interact" | "useItem" }>;
/** Befehle, die eine vorgemerkte Aktion stehen lassen. Welche das sind, sagt der Kern. */
const KEEP = [...ALLOWED_WHILE_BUSY, ...CHECK_REST_THEMSELVES, ...KEEPS_APPROACH];
/** Verben, bei denen Lio zugreift. Ansehen und Reden melden kein `interactionStarted`. */
const HANDS = ["use", "take", "open"];

export type Interactions = {
  /** Nach jedem Bild aufrufen. */
  check(): void;
  dispose(): void;
};

/** `onArrive`: Lio steht am Ziel, bei jedem Verb, oder sieht es mit `afar` von dort an, wo er gerade ist (FA-E-89). `interactionStarted` kommt nur, wenn er dabei zugreift. */
export function trackInteractions(host: RuntimeHost, events: EventBus<SceneEvents>, onArrive: (target: string, afar: boolean) => void): Interactions {
  const { runtime } = host;
  let pending: Action | undefined;
  const fire = (a: Action) => {
    const target = findTarget(runtime.content, runtime.state, a.target);
    onArrive(a.target, target !== undefined && a.type === "interact" && looksFromAfar(target, a.verb));
    if (a.type === "useItem") events.emit("interactionStarted", { target: a.target, item: a.item });
    else if (HANDS.includes(a.verb)) events.emit("interactionStarted", { target: a.target, verb: a.verb });
  };
  const onCommand = (command: Command, result: CommandResult) => {
    if (KEEP.includes(command.type)) return;
    if (!result.ok) {
      // Abgelehnt mit `command.busy` bleibt die alte Aktion vorgemerkt, sonst hat der Kern sie verworfen.
      if (!runtime.approaching) pending = undefined;
      return;
    }
    pending = undefined;
    if (command.type !== "interact" && command.type !== "useItem") return;
    if (runtime.approaching) pending = command;
    else fire(command);
  };
  const drop = () => { pending = undefined; };
  const offs = [host.onCommand(onCommand), ...(["roomEntered", "gameEnded", "approachDropped"] as const).map((name) => runtime.events.on(name, drop))];
  return {
    check() {
      if (!pending || runtime.approaching) return;
      const done = pending;
      pending = undefined;
      fire(done);
    },
    dispose: () => offs.forEach((off) => off()),
  };
}
