// Der nasse Boden eines Raums: liest in jedem Bild den Spielstand, reicht Mopp und Füße an die Rechnung weiter (paint.ts) und gibt die
// Karte an die Bildkette. Kommt der Raum wieder, beginnt er beim Spielstand, ohne Abdrücke.
import { DataTexture, LinearFilter, RGFormat, Vector4 } from "three/webgpu";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { polishedParts } from "../../materials/floorPolish.ts";
import type { FloorMap } from "../../render/floorMap.ts";
import { actorState } from "../../world/clips.ts";
import type { RoomPart, SceneEvents, WorldContext } from "../../world/context.ts";
import type { FloorFinish } from "../../world/floorSchema.ts";
import { DEFAULT_OUTLINE } from "../../world/roomShape.ts";
import type { StageRoom } from "../../world/stage.ts";
import type { Spot } from "./grid.ts";
import { createMop } from "./mop.ts";
import { CLOSE_TIME, creatingWetPaint, DRY_TIME, type WetState } from "./paint.ts";

type Wet = NonNullable<FloorFinish["wet"]>;
/** Höher über dem Boden zählt ein Fuß nicht, m: Er steht auf einem Podest oder einer Stufe. */
const ON_FLOOR = 0.05;
/** So lange braucht ein Übergang höchstens, s. Das Schließen bereitet sich ein paar Bilder lang vor. */
const lengthOf = (to: WetState) => (to === "trocken" ? DRY_TIME : CLOSE_TIME) + 0.5;

/** Bis die Karte gerechnet ist, hört und meldet hier noch nichts. Danach entsteht alles in einem Schritt. */
export function* createWetRoom({ host: { runtime }, stage, events, floors, actor }: Pick<WorldContext, "host" | "stage" | "events" | "floors" | "actor">, room: StageRoom, polish: number, wet: Wet): Generator<string, RoomPart> {
  const { frame, world, group } = room, ground = world.frame.position[1];
  const spot = (p: Point): Spot => { const { x, z } = frame.toWorld(p, 0); return [x, z]; };
  const paint = yield* creatingWetPaint({ ring: (world.frame.outline ?? DEFAULT_OUTLINE).map(spot), dry: wet.dry?.area.map(spot), prints: wet.prints }), { data, width, height, area } = paint.map;
  yield "Nässe: Karte";
  const image = Object.assign(new DataTexture(data, width, height, RGFormat), { minFilter: LinearFilter, magFilter: LinearFilter });
  const map: FloorMap = { image, area: new Vector4(...area), matt: wet.matt }, shell = room.asset(`${room.id}-huelle`), tiles = shell ? polishedParts(shell.root) : [];
  const mop = wet.mop && createMop(wet.mop, ground, () => actor(`figur-${wet.mop!.actor}`, room.id)?.root);

  const read = (): WetState => {
    const now = actorState(runtime.state, stage.marks.names);
    if (!evalCondition(wet.when, now)) return "trocken";
    return wet.dry && evalCondition(wet.dry.when, now) ? "insel" : "nass";
  };
  /** `left`: So lange läuft der Übergang noch. `dryness`: wie weit der ganze Boden getrocknet ist, 0 bis 1 */
  let state = read(), seen = false, skipped = false, stale = false, left = 0, dryness = -1;

  /**
   * Trocknet der ganze Boden, verliert auch das Material seinen Glanz, sonst stünden Lampen weiter wie auf Lack darin. Dafür nimmt die
   * Karte weniger: Beide zusammen lassen immer genau `matt` übrig.
   */
  const dull = (to: number) => {
    if (to === dryness) return;
    dryness = to;
    const share = 1 - (1 - wet.matt) * dryness;
    for (const t of tiles) t.polish = polish * share;
    map.matt = share > 0 ? wet.matt / share : 1;
  };
  const settle = () => { paint.reset(state); left = 0; dull(state === "trocken" ? 1 : 0); };
  settle();
  floors.set(room, map);

  const step = ({ foot, at, yaw }: SceneEvents["footPlanted"]) => {
    if (state !== "trocken" && group.visible && Math.abs(at.y - ground) < ON_FLOOR) paint.print({ at: [at.x, at.z], yaw, foot });
  };
  const offs = [events.on("footPlanted", step), runtime.events.on("cutsceneEnded", (e) => { skipped ||= e.skipped; })];

  /** Übergänge gibt es nur vor den Augen des Spielers. Wer überspringt oder erst kommt, sieht gleich das Ende. */
  const follow = (dt: number) => {
    const before = state, watched = group.visible && seen;
    state = read();
    if (state !== before) left = lengthOf(state);
    if (left > 0 && (skipped || (state !== before && !watched))) settle();
    left = Math.max(0, left - dt);
    dull(state === "trocken" ? Math.min(1, dryness + dt / DRY_TIME) : Math.max(0, dryness - dt / CLOSE_TIME));
    seen = group.visible; skipped = false;
  };

  return {
    update({ dt }) {
      follow(dt);
      if (state !== "trocken") mop?.wipe(paint);
      stale = paint.update(dt, { wet: state !== "trocken", island: state === "insel" }) || stale;
      if (stale && group.visible) { image.needsUpdate = true; stale = false; }
    },
    dispose() {
      for (const off of offs) off();
      floors.set(room, undefined);
      image.dispose();
    },
  };
}
