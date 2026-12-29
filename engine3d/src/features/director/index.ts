// Kamera und Inszenierung. Läuft nach der Folgekamera der Bühne und überschreibt ctx.camera und ctx.view. Wer
// die Kamera führt, regelt desk.ts, Anleitung für weitere Szenen: docs/kamera.md.
import extras from "@game";
import { Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { Feature } from "../../world/context.ts";
import type { Opening } from "../../world/gameExtras.ts";
import type { StageRoom } from "../../world/stage.ts";
import { calmMotion } from "../../app/motion.ts";
import { createCutWatch } from "../../render/cut.ts";
import { applySway, createSway } from "../../world/sway.ts";
import { applyFov, lifted, type CameraGoal } from "../../world/viewCamera.ts";
import { createBird } from "./bird.ts";
import { createBustCamera } from "./bust.ts";
import { createCatchUp, standAtHome } from "./catchUp.ts";
import { createCompareCamera } from "./compareCamera.ts";
import { createDesk, type Shot } from "./desk.ts";
import { createDialogCamera } from "./dialog.ts";
import { createFade } from "./fade.ts";
import { createFinaleCamera } from "./finale.ts";
import { createFollowCamera } from "./follow.ts";
import { createFreeLook } from "./freeLook.ts";
import { createGalleryCamera } from "./gallery.ts";
import { createGrab } from "./grab.ts";
import { createLens } from "./lens.ts";
import { createNeedle } from "./needle.ts";
import { createPaintShadow } from "./paintShadow.ts";
import { createPaintingCamera } from "./painting.ts";
import { createRepair } from "./repair.ts";
import { enteringAll } from "./roomHolders.ts";
import type { SceneCamera } from "./scene.ts";
import { createGives } from "./scenes/gives/index.ts";
import { createScenePlayer } from "./scenes/player.ts";
import { createStartup } from "./startup.ts";
import { createTheatreCamera } from "./theatre.ts";
import { startOpening } from "./opening.ts";

const director: Feature = (ctx) => {
  const { stage, camera, view, events } = ctx, lio = ctx.actor(PLAYER)!.root;
  const { state } = ctx.host.runtime;
  let riding = false, /** Bild, auf dem ein Wechsel ohne Tür endet, wenn es nicht die Ansicht des Raums ist */ arrival: Shot | undefined;
  const follow = createFollowCamera();
  /** Neu ansetzen, genau auf der Standardansicht. Hier zählt der Ort im Kern: Dort endet auch die Türfahrt, außer der Raum hat eine `einfahrt`. */
  const start = () => { follow.snap(); return lifted(follow.update(0, stage.active, stage.active.frame.toWorld([state.player.x, state.player.y])), camera.aspect); };
  let followed = start(), shown: CameraGoal = followed;
  const desk = createDesk(() => followed), dialog = createDialogCamera(ctx, desk), compare = createCompareCamera(ctx, desk);
  const player = createScenePlayer(ctx, desk, () => followed, extras.blocks), gives = createGives(ctx);
  const scenes: SceneCamera[] = [createTheatreCamera(ctx, desk), createFinaleCamera(ctx, desk), createRepair(ctx, desk), createStartup(ctx, desk), createBustCamera(ctx, desk), createPaintingCamera(ctx, desk, () => followed, () => shown), ...(extras.scenes ?? []).map((create) => create(ctx, desk)), player], gallery = createGalleryCamera(ctx, desk, () => followed);
  const catchUp = createCatchUp(ctx, (cutscene) => scenes.some((s) => s.cutscene === cutscene));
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
  const settle = (due: boolean) => { const jump = cut(); gives.update(catchUp.update(jump || due)); };
  const off = events.on("transit", ({ phase, passage }) => {
    if (phase === "threshold") { if (passage && calmMotion()) { followed = start(); arrival = player.arrival(); } return; }
    arrival = undefined;
    riding = phase !== "end";
    followed = start();
    desk.reset();
    dialog.reset();
    for (const s of scenes) s.reset();
    compare.reset();
    gallery.reset();
    if (phase === "end") gallery.arrive();
  });

  return {
    room: (room) => enteringAll(room, [fade, shadow, ...scenes, gives, intro]),
    update(t) {
      grab.update(t.dt);
      for (const m of motions) m.update(t.dt);
      fade.update(t.dt, camera.position, lio.position);
      const due = catchUp.due();
      if (due) standAtHome(ctx, !riding); // Durch eine Tür führt die Fahrt die Spielfigur.
      if (riding) {
        if (arrival) { const { exposure } = view; show(arrival); view.exposure *= exposure; } // Die Blende läuft weiter.
        settle(due); swing(t.dt); return;
      }
      if (due) follow.snap();
      look.update(t.dt);
      // Läuft auch mit, wenn gerade eine Szene die Kamera führt, damit die Rückfahrt am richtigen Ort endet.
      followed = lifted(follow.update(t.dt, stage.active, lio.position), camera.aspect);
      dialog.update(t.dt);
      for (const s of scenes) s.update(t.dt);
      gallery.update(t.dt);
      compare.update();
      opening?.update(t.dt);
      const shot = shown = desk.update(t.dt);
      show(shot);
      settle(due);
      swing(t.dt); // vor `opening.draw` und den Effekten, alle sehen dieselbe Kamera
      camera.userData.shot = desk.owner;
      opening?.draw?.();
    },
    warmed(room) { player.warmed(room); gives.warmed(room); return undefined; },
    quiet: () => opening?.moving ?? false,
    dispose() { off(); for (const s of scenes) s.dispose(); gives.dispose(); catchUp.dispose(); gallery.dispose(); look.dispose(); grab.dispose(); opening?.dispose(); },
  };
};
export default director;
