// Die Zeichnung des Originals zum laufenden Spielstand: gebaut und bewegt von den Teilen der Engine selbst.
import { Vector3 } from "three";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { sceneActors, type Actor } from "@engine/core/scene/actors.ts";
import type { Room } from "@engine/core/schema/index.ts";
import { bindAnimations } from "@engine/render/actorAnimation.ts";
import { bindProps } from "@engine/render/props/roomProps.ts";
import { bindRoomAnimations } from "@engine/render/roomAnimation.ts";
import { bindParts } from "@engine/render/roomParts.ts";
import { buildRoomSvg } from "@engine/render/roomSvg.ts";
import type { WorldContext } from "../../world/context.ts";
import { standardGoal } from "../../world/viewCamera.ts";
import { depthScale } from "@engine/core/scene/depth.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { annexAt } from "../../world/roomShape.ts";
import { drawnPoint, drawnRoom, paintedSpot } from "./plan.ts";

/** Eine Einheit der Zeichnung an einer Figur im gebauten Raum (m): Lio misst 430 Einheiten und 1,75 m. Vita ist auch gezeichnet kleiner. */
const METERS_PER_DRAWN = 1.75 / 430;

const files = import.meta.glob<Room>("../../../../demo/rooms/*/room.json", { import: "default" });
export function loadOriginal(room: string): Promise<Room> {
  const load = files[`../../../../demo/rooms/${room}/room.json`];
  return load ? load() : Promise.reject(new Error(`compare.room-missing: Zum Raum „${room}“ gibt es keine Zeichnung`));
}

/** Hängt die Zeichnung in `into` und hält sie am Spielstand. Kommt oder geht eine Figur oder ein Gegenstand, entsteht sie neu. */
export function showDrawing(ctx: WorldContext, original: Room, into: HTMLElement): () => void {
  const { host: { runtime }, stage } = ctx, active = stage.active, goal = standardGoal(active.frame, active.view);
  // Der Raum aus dem Inhalt, nicht von der Bühne: Die behält Lios Fassung mit Vita als Gast, auch wenn man Vita spielt.
  const now = runtime.content.rooms.get(active.id)!, entry = { ...now, def: drawnRoom(now.def, original) };
  const content: ContentIndex = { ...runtime.content, rooms: new Map(runtime.content.rooms).set(active.id, entry) };
  /** Figuren stehen, wo die Standardkamera ihre Füße zeigt. Gegenstände behalten ihren Platz in der Zeichnung. */
  const placed = (a: Actor): Actor => {
    const root = a.kind === "character" ? ctx.actor(a.key, a.key === PLAYER ? undefined : active.id)?.root : undefined;
    if (!root) return a;
    const [x, y] = drawnPoint(goal, root.getWorldPosition(new Vector3()));
    return { ...a, x, y, baseline: y };
  };
  /** Steht Lio im großen Gemälde, steht er auch in der Zeichnung klein auf dem gemalten Weg. Die Uhr steht, er bewegt sich nicht. */
  const enterPicture = (root: Element) => {
    const { player } = runtime.state, lio = root.querySelector(`[data-actor="${PLAYER}"]`), root3D = ctx.actor(PLAYER)?.root;
    if (!lio || !root3D || annexAt(active.world.annex, [player.x, player.y]) === undefined) return;
    const [px, py] = active.frame.toPlan(root3D.position), { at: [x, y], perMeter } = paintedSpot(px * METERS_PER_UNIT, py * METERS_PER_UNIT);
    const [fx, fy] = drawnPoint(goal, root3D.position);
    lio.setAttribute("transform", `translate(${x} ${y}) scale(${(perMeter * METERS_PER_DRAWN) / depthScale(fy, original.depth)}) translate(${-fx} ${-fy}) ${lio.getAttribute("transform") ?? ""}`);
  };
  let offs: (() => void)[] = [], shown = "";
  const actorsNow = () => sceneActors(content, active.id, { ...runtime.state.player }, runtime.state).actors;
  const build = () => {
    const actors = actorsNow(), key = actors.map((a) => a.key).join();
    if (key === shown) return;
    shown = key;
    for (const off of offs) off();
    const room = buildRoomSvg(entry, content, actors.map(placed));
    into.replaceChildren(room.element);
    room.layout();
    enterPicture(room.element);
    offs = [
      bindAnimations(room.animators ?? new Map(), runtime), ...(room.parts ? [bindParts(room.parts, runtime)] : []), ...(room.props ? [bindProps(room.props, runtime)] : []),
      ...(room.roomAnimations ? [bindRoomAnimations(room.roomAnimations, runtime)] : []),
    ];
  };
  build();
  const watch = [runtime.events.on("flagChanged", build), runtime.events.on("inventoryChanged", build)];
  return () => { for (const off of [...watch, ...offs]) off(); into.replaceChildren(); };
}
