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
import { createBelt, type Belt } from "./hold.ts";
import { createPass, handsOf, type Pass, type Stand } from "./pass.ts";

type Item = { name: string; give: Give; object: Object3D; pass: Pass; /** Sekunden seit `given` */ since: number };
type Standing = { room: StageRoom; items: Item[]; /** vorgewärmt, vorher bleibt alles zu sehen */ ready: boolean; /** Beim nächsten Bild ohne Übergang */ snap: boolean };
export type Gives = {
  room(room: StageRoom): RoomPart | undefined;
  warmed(room: string): void;
  /** Jedes Bild, nach allem, was Figuren bewegt, auch während einer Türfahrt */
  update(): void;
  /** Ort eines Gegenstands im aktiven Raum, in der Welt, solange man ihn sieht. Daran hängt etwa eine Lampe. */
  at(name: string): Vector3 | undefined;
  dispose(): void;
};

export function createGives({ host, stage, actor }: Pick<WorldContext, "host" | "stage" | "actor">): Gives {
  const { state, events } = host.runtime, standing = new Map<string, Standing>(), belts = new WeakMap<Object3D, Belt>();
  /** Je Körper einmal, solange er in Ruhe steht: Kommt der Raum später wieder, wäre die Spielfigur mitten in einer Bewegung. */
  const beltOf = (root: Object3D): Belt => { const belt = belts.get(root) ?? createBelt(root); belts.set(root, belt); return belt; };
  const player = actor(PLAYER);
  if (player) beltOf(player.root);
  let clock = host.clock;
  const off = events.on("cutsceneEnded", ({ skipped }) => { if (skipped) for (const s of standing.values()) s.snap = true; });

  const standOf = ({ give: { held, offers, given: when, stowed }, since }: Item, holds: (when?: Condition) => boolean): Stand => {
    const given = holds(when);
    return { given, offers: holds(offers), shown: given || holds(held), stowed: given && (typeof stowed === "number" ? since >= stowed : holds(stowed)) };
  };
  const show = (s: Standing, dt: number) => {
    const { snap, items } = s, now = actorState(state, stage.marks.names), holds = (when?: Condition) => when !== undefined && evalCondition(when, now);
    for (const item of items) {
      item.since = !holds(item.give.given) ? 0 : snap ? Infinity : item.since + dt;
      item.pass.update(dt, standOf(item, holds), snap);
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
        const item = room.given.get(name), holder = (who: string) => { const view = actor(actorKey(who), room.id); return view && { view, belt: beltOf(view.root) }; };
        const from = holder(give.from), to = give.to === undefined ? undefined : holder(give.to);
        // Fehlt jemand, meldet das schon die Prüfung (scene.figure-missing).
        return item && from && (to || give.to === undefined) ? [{ name, give, object: item, since: 0, pass: createPass(item, handsOf(give), from, to) }] : [];
      });
      if (items.length === 0) return undefined;
      standing.set(room.id, { room, items, ready: false, snap: true });
      return { dispose() { standing.delete(room.id); } };
    },
    warmed(room) { const s = standing.get(room); if (s) s.ready = true; },
    update() {
      const dt = (host.clock - clock) / 1000;
      clock = host.clock;
      for (const s of standing.values()) {
        if (!s.ready) continue;
        // Wer den Raum betritt, findet alles, wie es ist.
        if (s.room.group.visible) show(s, dt); else s.snap = true;
      }
      once();
    },
    at: (name) => standing.get(stage.active.id)?.items.find((i) => i.name === name)?.pass.at,
    dispose() { off(); standing.clear(); },
  };
}
