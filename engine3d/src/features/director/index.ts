// Kamera und Inszenierung. Läuft nach der Folgekamera der Bühne und überschreibt ctx.camera und ctx.view. Wer
// die Kamera führt, regelt desk.ts, Anleitung für weitere Szenen: docs/kamera.md.
import extras from "@game";
import { Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { Feature, SceneEvents } from "../../world/context.ts";
import type { Opening } from "../../world/gameExtras.ts";
import type { StageRoom } from "../../world/stage.ts";
import { calmMotion } from "../../app/motion.ts";
import { createCutWatch } from "../../render/cut.ts";
import { DARK } from "../../world/darkEnd.ts";
import { doorFrom } from "../../world/doors.ts";
import { applySway, createSway } from "../../world/sway.ts";
import { applyFov, lifted, standardGoal, type CameraGoal } from "../../world/viewCamera.ts";
import { createBird } from "./bird.ts";
import { createBoards } from "./boards/index.ts";
import { createBustCamera } from "./bust.ts";
import { createCatchUp, standAtHome } from "./catchUp.ts";
import { createCompareCamera } from "./compareCamera.ts";
import { createDesk, type Shot } from "./desk.ts";
import { createDialogCamera } from "./dialog.ts";
import { createDip } from "./dip.ts";
import { createEpilogs } from "./epilogs/index.ts";
import { createFade } from "./fade.ts";
import { createFinaleCamera } from "./finale.ts";
import { createFollowCamera } from "./follow.ts";
import { createFreeLook } from "./freeLook.ts";
import { createGalleryCamera } from "./gallery.ts";
import { createGrab } from "./grab.ts";
import { createHardSwitch } from "./hardSwitch.ts";
import { createLens } from "./lens.ts";
import { nearWanted } from "./nearPlace.ts";
import type { NearGoal, NearNow } from "./nearView.ts";
import { createNeedle } from "./needle.ts";
import { createPaintShadow } from "./paintShadow.ts";
import { createPaintingCamera } from "./painting.ts";
import { createRepair } from "./repair.ts";
import { createRise } from "./rise.ts";
import { enteringAll } from "./roomHolders.ts";
import type { SceneCamera } from "./scene.ts";
import { createGives } from "./scenes/gives/index.ts";
import { createScenePlayer } from "./scenes/player.ts";
import { createStartup } from "./startup.ts";
import { createTheatreCamera } from "./theatre.ts";
import { createTimings } from "../timing/scene.ts";
import { startOpening } from "./opening.ts";

const director: Feature = (ctx) => {
  const { stage, camera, view, events } = ctx, lio = ctx.actor(PLAYER)!.root;
  const { state } = ctx.host.runtime;
  let riding = false, /** Der Raum wechselt ohne Fahrt, und die Belichtung gehört dem Wechsel. */ veiled = false, /** Bild, auf dem ein Wechsel ohne Tür endet, wenn es nicht die Ansicht des Raums ist */ arrival: Shot | undefined;
  const follow = createFollowCamera();
  /** Nahe Ansicht, die jetzt gelten soll. Lädt der Raum hinter einer Tür noch, steht die Figur im Kern schon dort: Bis er zu sehen ist, bleibt, was gilt. */
  const nearNow = (loaded = false): NearGoal | undefined => {
    const { id, frame, view: standard, world, def } = stage.active, name = state.room === id ? nearWanted(world, def, state, follow.near.wanted, loaded) : follow.near.wanted;
    return name === undefined ? undefined : { name, goal: standardGoal(frame, { ...standard, ...world.cameras[name]!, follow: { center: 0, deadZone: 0, factor: 0 } }) };
  };
  /** Neu ansetzen, genau auf der Standardansicht, `near` gleich auf der nahen. Hier zählt der Ort im Kern: Dort endet auch die Türfahrt, außer der Raum hat eine `einfahrt`. */
  const start = (near?: NearGoal) => { follow.snap(near); return lifted(follow.update(0, stage.active, stage.active.frame.toWorld([state.player.x, state.player.y])), camera.aspect); };
  let followed = start(nearNow(true)), shown: CameraGoal = followed;
  const desk = createDesk(() => followed), dialog = createDialogCamera(ctx, desk), compare = createCompareCamera(ctx, desk);
  /** Einstellung, die gerade zu sehen ist. Auch die nahe Ansicht zählt: Eine Türfahrt schneidet dann, sonst spränge der Bildwinkel. */
  const shotName = () => desk.owner ?? follow.near.name;
  /** Ist das Bild schwarz, etwa für einen Wechsel des Platzes? Dann sieht niemand, dass die Kamera springt. */
  const dark = () => (view.graded ?? 1) <= DARK;
  const nearing = (): NearNow => ({ wanted: nearNow(), mode: desk.covered || dark() ? "cover" : desk.owner !== undefined || desk.returning ? "hold" : "free", still: calmMotion() });
  const player = createScenePlayer(ctx, desk, () => followed, extras.blocks), gives = createGives(ctx);
  const scenes: SceneCamera[] = [createTheatreCamera(ctx, desk), createFinaleCamera(ctx, desk), createRepair(ctx, desk), createStartup(ctx, desk), createBustCamera(ctx, desk), createPaintingCamera(ctx, desk, () => followed, () => shown), createBoards(ctx, desk), createEpilogs(ctx, desk), ...(extras.scenes ?? []).map((create) => create(ctx, desk)), player, createTimings(ctx, desk)], gallery = createGalleryCamera(ctx, desk, () => followed), rise = createRise(), dip = createDip();
  const catchUp = createCatchUp(ctx, (cutscene) => scenes.some((s) => s.cutscene === cutscene)), hardSwitch = createHardSwitch(ctx);
  const look = createFreeLook(ctx.renderer.domElement, follow, () => !riding && desk.owner === undefined);
  const fade = createFade(stage), grab = createGrab(ctx), motions = [createNeedle(ctx), createBird(ctx), createLens(ctx)];
  const shadow = createPaintShadow(ctx, lio);
  /** Sie gehört dem Raum, in dem das Spiel beginnt, und ist vorbei, lange bevor er geht. */
  let opening: Opening | undefined = startOpening(extras.opening, ctx, desk, () => followed);
  const first = stage.active.id, intro = { room: ({ id }: StageRoom) => (id === first ? { dispose() { opening?.dispose(); opening = undefined; } } : undefined) };
  const sway = createSway(calmMotion);
  const swing = (dt: number) => { const pose = sway.update(dt, view.sway, riding ? "fahrt" : desk.still ? "still" : "frei"); if (pose) applySway(camera, pose); };
  const ahead = new Vector3(), forward = new Vector3();
  const show = ({ position, target, fov, focus, blur = 0, exposure = 1, letterbox = 0 }: Shot) => {
    camera.position.copy(position);
    camera.lookAt(target);
    applyFov(camera, fov);
    Object.assign(view, { blur, exposure, letterbox });
    if (focus) view.focusDistance = Math.max(0.3, ahead.copy(focus).sub(position).dot(camera.getWorldDirection(forward)));
  };
  /** Schneidet die Kamera, und sei es ein kurzes Stück? Mit eigener Ablage, `userData.cut` gehört der Bildkette. */
  const cut = createCutWatch(Object.create(camera, { userData: { value: {} } }) as typeof camera, { meters: 0.25, degrees: 4, zoom: 1.05 });
  /** Zuletzt im Bild, nach allem, was Figuren bewegt, und mit seiner Kamera. `due`: Nach dem Überspringen steht alles am Ziel, auch ohne Schnitt. */
  const settle = (due: boolean) => { const jump = cut(); hardSwitch(); gives.update(catchUp.update(jump || due)); };
  /** Nach einer Abblende wird es an einer Tür wieder hell: mit der Fahrt oder nach dem Schnitt. Eine Blende rechnet selbst, und Räume ohne Tür schneiden hart. */
  const brighten = ({ phase, passage, from, to }: SceneEvents["transit"]) => {
    if (phase === "start") { rise.begin(passage ? 1 : view.exposure); dip.reset(); }
    else if (phase === "threshold" && passage?.how === "schnitt" && view.exposure <= DARK && doorFrom(stage.worlds, from, to)) rise.begin(view.exposure);
  };
  const off = events.on("transit", (e) => {
    const { phase, passage } = e;
    brighten(e);
    if (phase === "threshold") { if (passage && calmMotion()) { followed = start(); arrival = player.arrival(); } return; }
    arrival = undefined;
    riding = phase !== "end";
    veiled = passage !== undefined;
    followed = start();
    desk.reset();
    dialog.reset();
    for (const s of scenes) s.reset();
    compare.reset();
    gallery.reset();
    if (phase === "end") gallery.arrive();
  });

  /** Neuer Platz im selben Raum: Unter Schwarz, unter einer Einstellung und wenn eine andere Ansicht gilt, ist auch das ein Schnitt. Im hellen Bild mit derselben Ansicht gleitet sie, ein kurzer Sprung ruckte nur. Scheint sie durch eine Einstellung noch durch, läuft sie ebenso ruhig weiter. */
  const arrive = () => {
    if (!catchUp.back) return;
    const to = nearNow(true), seen = desk.owner === undefined;
    if (!dark() && !desk.covered && !(seen && to?.name !== follow.near.wanted)) return;
    follow.snap(to);
    desk.land();
    if (seen) camera.userData.cut = true; // auch ein kurzes Stück, sonst zöge die Kantenglättung Schlieren
  };

  /** Bild zwischen zwei Räumen: Die Kamera führt der Wechsel. */
  const between = (dt: number, due: boolean) => {
    if (arrival) { const { exposure } = view; show(arrival); view.exposure *= exposure; } // Die Blende läuft weiter.
    if (due) rise.end(); // Nach dem Überspringen ist der Raum sofort hell.
    if (!veiled) view.exposure = dip.apply(dt, rise.limit(dt) ?? 1, player.opens(), view.rideLeft ?? Infinity);
    settle(due); swing(dt);
  };

  return {
    room: (room) => enteringAll(room, [fade, shadow, ...scenes, gives, intro]),
    update(t) {
      grab.update(t.dt);
      for (const m of motions) m.update(t.dt);
      fade.update(t.dt, camera.position, lio.position);
      const due = catchUp.due(), stood = due && standAtHome(ctx, riding);
      if (riding) return between(t.dt, due);
      arrive();
      if (stood) follow.snap(nearNow(true));
      look.update(t.dt);
      // Läuft auch mit, wenn gerade eine Szene die Kamera führt, damit die Rückfahrt am richtigen Ort endet.
      followed = lifted(follow.update(t.dt, stage.active, lio.position, nearing()), camera.aspect);
      dialog.update(t.dt);
      for (const s of scenes) s.update(t.dt);
      gallery.update(t.dt);
      compare.update();
      opening?.update(t.dt);
      const shot = shown = desk.update(t.dt);
      show(shot);
      view.exposure = Math.min(view.exposure, rise.limit(t.dt) ?? Infinity);
      settle(due);
      swing(t.dt); // vor `opening.draw` und den Effekten, alle sehen dieselbe Kamera
      camera.userData.shot = shotName();
      opening?.draw?.();
    },
    warmed(room) { player.warmed(room); gives.warmed(room); return undefined; },
    quiet: () => opening?.moving ?? false,
    dispose() { off(); for (const s of scenes) s.dispose(); gives.dispose(); catchUp.dispose(); gallery.dispose(); look.dispose(); grab.dispose(); opening?.dispose(); },
  };
};
export default director;
