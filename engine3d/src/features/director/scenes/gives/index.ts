// Übergaben aller Räume (`gives` in szenen.json, FA-E-41). Sie hängen am Spielstand und nicht an einer Szene: Auch zwischen zwei
// Gesprächen, nach schnellen Klicks und nach dem Laden hat der Richtige den Gegenstand in der Hand. Gebaut hat ihn der Raum (`given`).
import type { Object3D, Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { actorState } from "../../../../world/clips.ts";
import type { RoomPart, WorldContext } from "../../../../world/context.ts";
import type { Give } from "../../../../world/sceneSchema.ts";
import type { StageRoom } from "../../../../world/stage.ts";
import { actorKey } from "../plays/figure.ts";
import { createCarrier, type Carrier } from "./carrier.ts";
import { createPass, handsOf, type Pass, type Stand } from "./pass.ts";

type Item = { name: string; give: Give; object: Object3D; pass: Pass; carriers: Carrier[]; /** Sekunden seit `given` */ since: number };
type Standing = { room: StageRoom; items: Item[]; /** vorgewärmt, vorher bleibt alles zu sehen */ ready: boolean; /** Beim nächsten Bild ohne Übergang */ snap: boolean };
export type Gives = {
  room(room: StageRoom): RoomPart | undefined;
  warmed(room: string): void;
  /** Jedes Bild, nach allem, was Figuren bewegt, auch während einer Türfahrt. `joined`: Eine Szene schloss eben ohne Schnitt an die vorige an. */
  update(joined?: boolean): void;
  /** Ort eines Gegenstands im aktiven Raum, in der Welt, solange man ihn sieht. Daran hängt etwa eine Lampe. */
  at(name: string): Vector3 | undefined;
  dispose(): void;
};

export function createGives({ host, stage, actor, held }: Pick<WorldContext, "host" | "stage" | "actor" | "held">): Gives {
  const { state, events } = host.runtime, standing = new Map<string, Standing>(), carriers = new WeakMap<Object3D, Carrier>(), busy = new Set<Carrier>();
  /** Je Körper einmal, solange er in Ruhe steht: Kommt der Raum später wieder, wäre die Spielfigur mitten in einer Bewegung. */
  const carrierOf = (root: Object3D): Carrier => { const carrier = carriers.get(root) ?? createCarrier(root); carriers.set(root, carrier); return carrier; };
  const player = actor(PLAYER);
  if (player) carrierOf(player.root);
  let clock = host.clock;
  const snapAll = () => { for (const s of standing.values()) s.snap = true; };
  let jumped = false;
  const offs = [events.on("cutsceneEnded", ({ skipped }) => { jumped ||= skipped; }), host.onCommand(({ type }, { ok }) => { if (type === "load" && ok) snapAll(); })];

  const standOf = ({ give: { held, offers, given: when, stowed, raise }, since }: Item, holds: (when?: Condition) => boolean): Stand => {
    const given = holds(when);
    return { given, offers: holds(offers), raised: holds(raise?.when), shown: given || holds(held), stowed: given && (typeof stowed === "number" ? since >= stowed : holds(stowed)) };
  };
  const show = (s: Standing, dt: number) => {
    const { snap, items } = s, now = actorState(state, stage.marks.names), holds = (when?: Condition) => when !== undefined && evalCondition(when, now);
    for (const item of items) {
      item.since = !holds(item.give.given) ? 0 : snap ? Infinity : item.since + dt;
      item.pass.update(dt, standOf(item, holds), snap);
      // Auch im Raum hinter der Tür, wo `once` den Gegenstand gleich ausblendet: Sein Licht scheint in beide.
      held.put(s.room.id, item.name, item.pass.calm);
      for (const carrier of item.carriers) busy.add(carrier);
    }
    s.snap = false;
  };
  /** Tragen beide Räume einer Türfahrt denselben Gegenstand in denselben Händen, zeigt ihn nur der aktive. */
  const once = () => {
    const here = standing.get(stage.active.id)?.items.filter((i) => i.object.visible) ?? [];
    for (const s of standing.values()) if (s.room.id !== stage.active.id) for (const { give, pass, object } of s.items) object.visible &&= !here.some((i) => i.give.asset === give.asset && i.pass.by === pass.by);
  };
  return {
    room(room) {
      const items = Object.entries(room.world.gives).flatMap(([name, give]): Item[] => {
        const item = room.given.get(name), holder = (who: string) => { const view = actor(actorKey(who), room.id); return view && { view, carrier: carrierOf(view.root) }; };
        const from = holder(give.from), to = give.to === undefined ? undefined : holder(give.to);
        // Fehlt jemand, meldet das schon die Prüfung (scene.figure-missing).
        return item && from && (to || give.to === undefined) ? [{ name, give, object: item, since: 0, carriers: [from, ...(to ? [to] : [])].map((h) => h.carrier), pass: createPass(item, handsOf(give), from, to, give.raise) }] : [];
      });
      if (items.length === 0) return undefined;
      standing.set(room.id, { room, items, ready: false, snap: true });
      return { dispose() { standing.delete(room.id); held.leave(room.id); } };
    },
    warmed(room) { const s = standing.get(room); if (s) s.ready = true; },
    update(joined = false) {
      const dt = (host.clock - clock) / 1000;
      clock = host.clock;
      // Nach dem Überspringen gilt der Endstand, denn das Bild schneidet. Läuft es ohne Schnitt weiter, läuft auch die Übergabe weiter.
      if (jumped && !joined) snapAll();
      jumped = false;
      for (const s of standing.values()) {
        if (!s.ready) continue;
        // Wer den Raum betritt, findet alles, wie es ist.
        if (s.room.group.visible) show(s, dt); else { s.snap = true; held.leave(s.room.id); }
      }
      // Erst wenn alle Räume gerechnet sind: Wer etwas durch eine Tür trägt, steht mit demselben Gegenstand in beiden.
      for (const carrier of busy) if (!carrier.settle()) busy.delete(carrier);
      once();
    },
    at: (name) => standing.get(stage.active.id)?.items.find((i) => i.name === name)?.pass.at,
    dispose() { for (const off of offs) off(); for (const room of standing.keys()) held.leave(room); standing.clear(); },
  };
}
