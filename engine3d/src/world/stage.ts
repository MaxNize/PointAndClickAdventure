// Bühne: eine Welt, in der Räume stehen, dazu gemeinsame Türen und Lichter je Raum. Für jedes Asset aus base.json steht
// entweder die GLB oder ihr Graukasten da, der Rest des Codes merkt den Unterschied nicht. `add` setzt einen Raum auf einen Platz
// (seats.ts), `remove` gibt ihn wieder her. Wann das geschieht, regelt roomHost.ts.
import { Group } from "three/webgpu";
import { readGauge } from "@engine/core/state/gauges.ts";
import { invalidateShadows } from "../render/shadowCache.ts";
import { createBetween } from "./betweenRooms.ts";
import { actorState } from "./clips.ts";
import { overlapping } from "./doors.ts";
import type { Furnishings } from "./furnish.ts";
import { buildRoom, type BuiltRoom } from "./roomBuild.ts";
import { finish } from "./steps.ts";
import { visibleParts } from "./roomChecks.ts";
import { createRoomFrame } from "./roomFrame.ts";
import { createSceneFlags } from "./sceneFlags.ts";
import { createSeats, type SeatKind } from "./seats.ts";
import { standardView } from "./standardView.ts";
import type { LightGroup, RoomPlan, Stage, StageOptions, StageRoom } from "./stageTypes.ts";

export type { LightGroup, RoomPlan, Stage, StageOptions, StageRoom } from "./stageTypes.ts";

const SHARED = "shared";
/** Lichtgruppe der Türen: Sie gehören zu zwei Räumen, tragen aber keine Figurensäume. */
export const DOORS = "doors";

/** three rechnet die Lagen auch unter dem, was es nicht zeichnet. Ein Raum, den man nicht sieht, spart sich das. */
const rest = (group: Group) => { group.updateMatrixWorld = () => {}; };
const wakeUp = (group: Group) => { delete (group as Partial<Group>).updateMatrixWorld; };

/** Lage und Maße jedes Raums, auch wenn er nicht steht */
function plansOf({ worlds, content }: Pick<StageOptions, "worlds" | "content">): Map<string, RoomPlan> {
  return new Map([...worlds].map(([id, world]) => {
    const def = content.rooms.get(id)?.def;
    if (!def) throw new Error(`stage.room-missing: „${id}“ steht in world3d, aber nicht in content3d`);
    return [id, { id, def, world, frame: createRoomFrame(world.frame), view: standardView(world) }];
  }));
}

export function createStage({ scene, content, worlds, assets: loaded, rooms: first = [...worlds.keys()], looks = new Map(), stuffs = new Map(), bakedRoom, onHit }: StageOptions): Stage {
  const plans = plansOf({ worlds, content }), built = new Map<string, BuiltRoom>(), rooms = new Map<string, StageRoom>(), lamps = new Group(), seats = createSeats(), marks = createSceneFlags();
  const between = createBetween(content, worlds, { shared: seats.take(SHARED, "free"), doors: seats.take(DOORS, "free") });
  // Vor jedem Zeichnen, auch für Aufnahmen und Schatten: Sonst rechnet three die Matrizen nur für das, was in der Szene steht.
  scene.onBeforeRender = () => lamps.updateMatrixWorld();
  scene.add(between.root);
  const known = <T>(from: ReadonlyMap<string, T>, id: string, what: string): T => {
    const found = from.get(id);
    if (!found) throw new Error(`stage.room-missing: Raum „${id}“ ${what}. Bekannt: ${[...from.keys()].join(", ")}`);
    return found;
  };
  const room = (id: string) => known(rooms, id, "steht nicht auf der Bühne"), plan = (id: string) => known(plans, id, "gibt es nicht");
  const seat = (group: LightGroup) => { const s = seats.of(group); if (!s) throw new Error(`stage.seat-missing: „${group}“ hat keinen Platz`); return s; };
  lamps.add(seat(SHARED).root, seat(DOORS).root);
  // Übergaben und liegende Gegenstände sind Kopien. Steht das Original selbst in einem Raum, trügen sie dessen Licht und Materialien mit.
  const uses = Map.groupBy([...worlds.values()].flatMap((w) => [...w.assets.map((a) => a.id), ...Object.values(w.gives).map((g) => g.asset), ...(plans.get(w.id)!.def.items ?? []).map((i) => i.item)]), (id) => id), usesOf = (asset: string) => uses.get(asset)?.length ?? 0;
  const kindOf = (id: string): SeatKind => (bakedRoom?.(id) ? "baked" : "free");

  const adding: Stage["adding"] = function* (id, assets) {
    if (rooms.has(id)) throw new Error(`stage.room-twice: „${id}“ steht schon`);
    const wanted = plan(id), at = seats.take(id, kindOf(id));
    let made: BuiltRoom | undefined;
    // Scheitert der Aufbau, hat `buildRoom` schon aufgeräumt. Der Platz wartet dann auf den nächsten Versuch.
    try { made = yield* buildRoom(wanted, assets, at, { between, looks, stuffs, onHit, usesOf, read: (name, state) => readGauge(content, state, name) }); } finally { if (!made) seats.give(id); }
    made.room.group.visible = false;
    lamps.add(at.root);
    scene.add(made.room.group);
    built.set(id, made); rooms.set(id, made.room);
    invalidateShadows();
    return made.room;
  };
  const add: Stage["add"] = (id, assets) => finish(adding(id, assets));
  for (const id of first) add(id, loaded);
  let active = [...rooms.values()][0]!, clock = 0;

  const checkFree = (id: string) => { if (room(id).group.visible || active.id === id) throw new Error(`stage.room-in-use: „${id}“ ist aktiv oder zu sehen und lässt sich nicht freigeben`); };
  const flow = ({ liquids }: Furnishings, dtSec: number) => {
    for (const { room: id, name, liquid } of liquids) {
      const r = rooms.get(id);
      if (r?.group.visible) { liquid.set(r.drives.liquids.get(name)!); liquid.update(dtSec); } else liquid.reset();
    }
  };
  return {
    scene, lamps, worlds, rooms, room, plan, add, adding, seat, seats, marks,
    setLights: (group, lights) => seat(group).setLights(lights), prepare: (root, group) => seat(group).prepare(root),
    bakes: (room) => kindOf(room) === "baked", library: (group) => seat(group).library, lights: (group) => seat(group).lights,
    get active() { return active; },
    setActive(id) { active = room(id); },
    checkFree,
    remove(id) {
      checkFree(id);
      built.get(id)!.free();
      built.delete(id); rooms.delete(id); seats.give(id);
      invalidateShadows();
    },
    show(ids, { all = false } = {}) {
      const clash = all ? undefined : overlapping(worlds, ids);
      if (clash) throw new Error(clash);
      for (const r of rooms.values()) { const on = ids.includes(r.id); if (r.group.visible && !on) rest(r.group); else if (on) wakeUp(r.group); r.group.visible = on; }
      between.show(ids);
    },
    setDoor: between.setDoor,
    sync(state, { snap = false, arrive = false, room: only } = {}) {
      const now = actorState(state, marks.names);
      for (const { room: r, greys } of built.values()) {
        if (only !== undefined && r.id !== only) continue;
        r.drives.sync(now, { snap }); r.dissolves.sync(now, { snap }); r.walkers.sync(r.drives.walks, { snap, arrive });
        const visible = visibleParts(r.def, state);
        for (const g of greys) g.sync({ visible, world: state }, { snap });
      }
    },
    catchUp(state) {
      const now = actorState(state, marks.names), visible = [...built.values()].filter((b) => b.room.group.visible);
      for (const { room: r, greys } of built.values()) {
        r.drives.sync(now, { arrive: true }); r.dissolves.sync(now, { snap: true }); r.walkers.sync(r.drives.walks, { arrive: true });
        for (const g of greys) g.sync({ visible: visibleParts(r.def, state), world: state }, { snap: true });
      }
      // `update` lief in diesem Bild schon. Ohne das zeigte es noch den alten Stand.
      for (const b of visible) { b.apply(0); for (const g of b.greys) g.update(clock); }
      for (const b of [...visible, ...between.all()]) flow(b, 0);
    },
    pose(id) { built.get(id)?.apply(0); },
    update(dtSec, time) {
      clock = time;
      for (const r of rooms.values()) r.drives.update(dtSec);
      for (const b of built.values()) if (b.room.group.visible) b.apply(dtSec); // im Dunkeln einer Blende läuft also nichts los
      // Nach den Bewegungen: Dann steht das Gefäß an seinem Platz
      for (const b of built.values()) { flow(b, dtSec); if (b.room.group.visible) for (const g of b.greys) g.update(time); }
      for (const b of between.all()) { flow(b, dtSec); for (const g of b.greys) g.update(time); }
    },
  };
}
