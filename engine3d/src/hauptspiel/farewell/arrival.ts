// Nach dem ersten Schnitt: Dunkel, nur der Lichtspalt unter der Zimmertür, zwei Schatten davor. Die Tür geht auf, Vita tritt ein, und
// die Kamera zieht gerade zurück, bis das Zimmer zu sehen ist. Das Dunkel ist allein die Belichtung, das Licht des Raums bleibt.
import { MathUtils, Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../../app/motion.ts";
import type { Claim, Desk, Shot } from "../../features/director/desk.ts";
import type { SceneCamera } from "../../features/director/scene.ts";
import type { WorldContext } from "../../world/context.ts";
import { goalAt, lifted } from "../../world/viewCamera.ts";
import { ROOM } from "../forecourt/index.ts";
import { valueAt } from "../opening/ride.ts";
import { soundBoard } from "../../features/sound/board.ts";
import { arrivalSound } from "../sound/farewell.ts";
import { withoutUi } from "./chapter.ts";
import { createDoorLight } from "./doorLight.ts";
import { createGlide, poseOf, viewOf } from "./glide.ts";
import { createGestures, GUTTA, walk } from "./index.ts";
import { ARRIVAL, stepAt } from "./score.ts";

const CHAMBER = "zimmer", DOOR = "tuer-zimmer", SCENE = "ankunft";

function build(ctx: WorldContext, desk: Desk): SceneCamera {
  const { stage, camera } = ctx, { state } = ctx.host.runtime, room = stage.room(CHAMBER), light = createDoorLight(), gestures = createGestures(ctx, CHAMBER);
  let run: { t: number; claim: Claim; released: boolean } | undefined, due = false;
  room.group.add(light.group);
  light.set({ level: 1, open: 0.5, feet: 1, night: 1 }); // sichtbar, damit das Vorwärmen sein Programm baut

  const begin = () => {
    const calm = calmMotion(), { position: p, target: q, fov } = lifted(goalAt(room.frame, room.world, [state.player.x, state.player.y]), camera.aspect);
    const glide = createGlide(ARRIVAL.gap), home = viewOf([p.x, p.y, p.z], [q.x, q.y, q.z], fov), claim = desk.claim(SCENE, 20);
    glide.go(calm ? ARRIVAL.open[2]![0] : ARRIVAL.back, { from: home, to: home, sec: 1 }, calm ? 0 : ARRIVAL.backSec);
    const now = (run = { t: 0, claim, released: false });
    claim.cut((): Shot => {
      const pose = poseOf(glide.viewAt(now.t)), target = new Vector3(...pose.target);
      return { position: new Vector3(...pose.position), target, fov: pose.fov, focus: target, blur: 0, exposure: valueAt(ARRIVAL.exposure, now.t), letterbox: valueAt(ARRIVAL.letterbox, now.t) };
    });
  };
  const finish = (sec: number) => {
    if (!run) return;
    const { t: at0 } = run;
    if (!run.released) run.claim.release(sec);
    run = undefined;
    light.group.visible = false;
    if (at0 < ARRIVAL.end) soundBoard.hush();
    stage.setDoor(DOOR, 0);
    gestures.clear();
    const { x, y } = state.player, at = room.frame.toWorld([x, y]);
    ctx.actor(PLAYER)?.place({ position: at, yaw: room.frame.yawOf(state.player.facing), moving: false }, { snap: true });
    ctx.actor(PLAYER)?.setActivity("idle");
  };
  const people = (t: number) => {
    const { vita, guttaIn, guttaOut } = ARRIVAL, girl = stepAt(vita, t), out = t >= guttaOut.go[0][0], man = stepAt(out ? guttaOut : guttaIn, t), first = t === 0;
    const at = (s: typeof girl, x: number, z: number) => (s.moving ? s : { ...s, yaw: Math.atan2(x - s.x, z - s.z) });
    walk(ctx, PLAYER, CHAMBER, girl.moving || t < vita.go[0][0] ? { ...girl, yaw: girl.moving ? girl.yaw : 0 } : t < guttaOut.go[0][0] ? at(girl, man.x, man.z) : { ...girl, yaw: room.frame.yawOf(state.player.facing) }, 0, first);
    walk(ctx, GUTTA, CHAMBER, t < guttaIn.go[0][0] ? { ...man, yaw: 0 } : at(man, girl.x, girl.z), 0, first);
    gestures.set(PLAYER, girl.moving ? "walk" : "idle");
    if (!state.speech) gestures.set(GUTTA, man.moving ? "walk" : "idle");
  };
  const off = ctx.events.on("transit", ({ phase, from, to }) => { if (phase === "end") due = from === ROOM && to === CHAMBER; });

  return {
    update(dt) {
      if (stage.active.id !== CHAMBER) return;
      const plays = state.cutscenes.includes(SCENE);
      if (due && plays) { light.group.visible = true; begin(); }
      due = false;
      withoutUi(run !== undefined && plays);
      if (!run) { light.group.visible = false; return; }
      if (!plays) { finish(run.t < ARRIVAL.end ? 0 : 1.4); return; }
      const { t } = run, open = valueAt(ARRIVAL.open, t), exposure = valueAt(ARRIVAL.exposure, t);
      people(t);
      arrivalSound(t, dt, { x: ARRIVAL.door, y: 1, z: 0 });
      stage.setDoor(DOOR, open);
      light.set({ level: 1 / exposure, open, feet: MathUtils.smoothstep(t, ...ARRIVAL.shadows), night: 1 - MathUtils.smoothstep(t, 3.6, ARRIVAL.exposure[2]![0]) });
      run.t += dt;
    },
    reset() { if (run) { run.released = true; finish(0); } },
    dispose() { off(); light.dispose(); },
  };
}
const NONE: SceneCamera = { update() {}, reset() {}, dispose() {} };
export const createArrival = (ctx: WorldContext, desk: Desk): SceneCamera => (ctx.stage.rooms.has(CHAMBER) && ctx.stage.rooms.has(ROOM) ? build(ctx, desk) : NONE);
