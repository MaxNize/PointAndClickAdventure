// Ein Brett als echte Dinge auf dem Tisch (FA-E-62): Stücke, Unterlage und Leim aus dem Asset, eigene Lampen, Kamera. Es entsteht mit
// seinem Raum und geht mit ihm.
import { Group, MathUtils, Raycaster, Vector2, type Object3D } from "three/webgpu";
import { shownBoard } from "@engine/core/board/plan.ts";
import type { Laid } from "@engine/core/board/rules.ts";
import { laidOf } from "@engine/core/state/boards.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import type { Board } from "@engine/core/schema/index.ts";
import { calmMotion } from "../../../app/motion.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import type { WorldContext } from "../../../world/context.ts";
import { freeTree, holdGeometry } from "../../../world/freeRoom.ts";
import type { StageRoom } from "../../../world/stage.ts";
import type { Claim, Desk, Shot } from "../desk.ts";
import { poseOf } from "../scenes/glide.ts";
import { toWorld, viewIn } from "../scenes/sceneRide.ts";
import { createFlow } from "./flow.ts";
import { createGlue } from "./glue.ts";
import { createLayout, type Spot } from "./layout.ts";
import { createLook } from "./look.ts";
import { createMotion, TOP, type Hand, type Pose } from "./motion.ts";
import { spotUnder } from "./plane.ts";
import { pushIn, seenAt, wayHome } from "./ride.ts";

type Eye = Pick<ReturnType<typeof poseOf>, "position" | "target" | "fov">;
/** Liegen keine Stücke da, sind sie so weit unter der Platte: So stehen ihre Programme schon beim Betreten. Wo keine Platte ist, sind sie unsichtbar. */
const AWAY = -0.09;
type Deps = { ctx: WorldContext; desk: Desk; room: StageRoom; def: Board; look: BoardLook; /** Stücke, Unterlage und Leim (`StageRoom.boards`) */ root: Object3D; hands(on: boolean): void };

/** Fahrt der Kamera an den Tisch und zurück */
function createRide(desk: Desk, room: StageRoom, name: string) {
  let clock = 0, ride: { claim: Claim; born: number; push: ReturnType<typeof pushIn>; still: boolean } | undefined;
  const shotOf = ({ position, target, fov }: Eye): Shot => { const goal = toWorld(room, target); return { position: toWorld(room, position), target: goal, focus: goal, fov }; };
  return {
    get near() { return ride !== undefined; },
    begin() {
      const claim = desk.claim("brett", 20), born = clock, still = calmMotion(), push = pushIn(room.world.cameras[name]!);
      claim.cut(() => shotOf(poseOf(seenAt(push, clock - born, still))));
      ride = { claim, born, push, still };
    },
    end() {
      const last = ride;
      ride = undefined;
      if (!last) return;
      const left = clock - last.born, way = wayHome(last.push, left, viewIn(room, last.claim.goal()), last.still);
      last.claim.release(way.sec, () => shotOf(way.poseAt(clock - last.born - left)));
    },
    forget() { ride = undefined; },
    update(dt: number) { clock += dt; },
  };
}

/** Stellt die Dinge in den Raum. Rückgabe räumt sie wieder weg. */
function furnish({ ctx, room, def, look, root }: Deps) {
  // Der Tisch geht vor seinem Raum. Was er hier nicht freigibt, findet dort niemand mehr.
  const held = holdGeometry(root), group = new Group(), paint = createLook(ctx.renderer, group, look, def.places.length), named = new Map<string, Object3D>();
  group.position.set(...look.position); group.rotation.x = MathUtils.degToRad(look.tilt ?? 0); group.add(root);
  root.traverse((o) => { named.set((o.userData.name as string | undefined) ?? o.name, o); });
  paint.dress(root, named.get(look.mat.node)!);
  const pieces = new Map(Object.entries(look.pieces).map(([id, { node }]) => [id, named.get(node)!]));
  const seams = (look.glue?.seams ?? []).map((name) => named.get(name)!), glue = createGlue(seams);
  for (const seam of seams) seam.position.y = TOP;
  room.group.add(group); room.group.updateWorldMatrix(true, true);
  const rig = new Group(); rig.add(...paint.rig); rig.matrixAutoUpdate = false; rig.matrix.copy(group.matrixWorld); ctx.stage.lamps.add(rig);
  glue.material.lightsNode = paint.lights;
  const carried = (look.mat.carries ?? []).flatMap((name) => room.node(name) ?? []);
  for (const o of carried) o.position.y += look.mat.thick;
  return { group, pieces, paint, glue, dispose() { for (const o of carried) o.position.y -= look.mat.thick; rig.removeFromParent(); freeTree(group, held); paint.dispose(); glue.dispose(); } };
}

export function createTable(deps: Deps) {
  const { ctx, desk, room, def, look, hands } = deps, { runtime } = ctx.host, { state } = runtime;
  const things = furnish(deps), { group, pieces, paint, glue } = things, ray = new Raycaster(), ndc = new Vector2();
  /** Die Lage aus den Flags zu lesen, kostet. Solange `update` zeichnet, ändert sie niemand, dann genügt einmal je Bild */
  let laid: Laid | undefined;
  const read = () => laidOf(shownBoard(def, state), state.flags);
  const layout = createLayout(def, look, {
    laid: () => laid ?? read(),
    place: (piece, place) => void runtime.dispatch({ type: "place", piece, place }),
    turn: (piece, by) => void runtime.dispatch({ type: "turnPiece", piece, by }),
  });
  const hides = look.mat.when !== undefined || Boolean(look.tilt);
  const put = (o: Object3D, p: Pose, on: boolean) => { o.position.set(p.x, on ? TOP + p.y : AWAY, p.z); o.rotation.y = -p.angle; if (hides) o.visible = on; };
  const motion = createMotion(layout), ride = createRide(desk, room, look.camera);
  const flow = createFlow({ runtime, board: def.id, look, near: ride.begin, home: ride.end, table: hands });
  /** Liegt die Unterlage da? Am offenen Brett immer, auch wenn seine letzten Effekte die Bedingung schon ändern. */
  const lies = () => look.mat.when === undefined || flow.phase !== "idle" || evalCondition(look.mat.when, state);
  group.visible = lies();
  const draw = (dt: number, hand: Hand) => {
    const there = group.visible = lies();
    // Ein Stück, das nicht zur Wahl steht (FA-E-74), fehlt samt Schatten.
    const here = new Set(there && flow.out ? layout.ids : []);
    motion.update(dt, hand, calmMotion());
    const poses = flow.wrong && flow.glued !== undefined ? new Map([...motion.poses].map(([id, p]) => [id, { ...p }])) : motion.poses;
    glue.update(flow.glued, flow.wrong, layout, poses);
    for (const [id, o] of pieces) put(o, poses.get(id)!, here.has(id));
    paint.update(dt, poses, layout.slots(), hand.held && layout.slotAt(hand.at), there ? (ride.near ? 1 : 0) : undefined, here);
  };
  return {
    def, layout, flow,
    get near() { return ride.near; },
    /** Punkt auf der Unterlage unter einem Punkt des Fensters */
    point(x: number, y: number): Spot | undefined {
      const r = ctx.renderer.domElement.getBoundingClientRect();
      ray.setFromCamera(ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), ctx.camera);
      return spotUnder(ray.ray, group, TOP + 0.01);
    },
    update(dt: number, hand: Hand) {
      ride.update(dt); flow.update(dt);
      laid = read();
      try { draw(dt, hand); } finally { laid = undefined; }
    },
    /** Eine Fahrt durch die Tür übernimmt: Leim, Knöpfe und Kamera lassen gleich los, während der Fahrt läuft kein `update`. */
    reset() { flow.drop(); ride.forget(); },
    dispose() { flow.drop(); ride.forget(); things.dispose(); },
  };
}
export type Table = ReturnType<typeof createTable>;
