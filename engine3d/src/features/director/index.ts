// Kamera und Inszenierung. Läuft nach der Folgekamera der Bühne und überschreibt ctx.camera und ctx.view. Wer
// die Kamera führt, regelt desk.ts, Anleitung für weitere Szenen: docs/kamera.md.
import extras from "@game";
import { Vector3 } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { Feature } from "../../world/context.ts";
import { calmMotion } from "../../app/motion.ts";
import { applySway, createSway } from "../../world/sway.ts";
import { applyFov, lifted, type CameraGoal } from "../../world/viewCamera.ts";
import { createBird } from "./bird.ts";
import { createBustCamera } from "./bust.ts";
import { createCompareCamera } from "./compareCamera.ts";
import { createDesk } from "./desk.ts";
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
import { createStartup } from "./startup.ts";
import { createTheatreCamera } from "./theatre.ts";
import { startOpening } from "./opening.ts";

const director: Feature = (ctx) => {
  const { stage, camera, view, events } = ctx, lio = ctx.actor(PLAYER)!.root;
  const { state } = ctx.host.runtime;
  let riding = false;
  const follow = createFollowCamera();
  /** Neu ansetzen, genau auf der Standardansicht. Hier zählt der Ort im Kern: Dort endet auch die Türfahrt, außer der Raum hat eine `einfahrt`. */
  const start = () => { follow.snap(); return lifted(follow.update(0, stage.active, stage.active.frame.toWorld([state.player.x, state.player.y])), camera.aspect); };
  let followed = start(), shown: CameraGoal = followed;
  const desk = createDesk(() => followed), dialog = createDialogCamera(ctx, desk), compare = createCompareCamera(ctx, desk);
  const scenes = [createTheatreCamera(ctx, desk), createFinaleCamera(ctx, desk), createRepair(ctx, desk), createStartup(ctx, desk), createBustCamera(ctx, desk), createPaintingCamera(ctx, desk, () => followed, () => shown)], gallery = createGalleryCamera(ctx, desk, () => followed);
  const look = createFreeLook(ctx.renderer.domElement, follow, () => !riding && desk.owner === undefined);
  const fade = createFade(stage), grab = createGrab(ctx), motions = [createNeedle(ctx), createBird(ctx), createLens(ctx)];
  const shadow = createPaintShadow(ctx, lio);
  const opening = startOpening(extras.opening, ctx, desk, () => followed);
  /** Vergleich und Auffaltung legen etwas Gezeichnetes auf das Bild, dafür muss die Kamera stillstehen. */
  const sway = createSway(calmMotion), steady = () => desk.owner === "vergleich" || desk.owner === "auffaltung";
  const swing = (dt: number) => { const pose = sway.update(dt, view.sway, riding ? "fahrt" : steady() ? "still" : "frei"); if (pose) applySway(camera, pose); };
  const ahead = new Vector3(), forward = new Vector3();
  const off = events.on("transit", ({ phase }) => {
    if (phase === "threshold") return;
    riding = phase === "start";
    followed = start();
    desk.reset();
    dialog.reset();
    for (const s of scenes) s.reset();
    compare.reset();
    gallery.reset();
    if (phase === "end") gallery.arrive();
  });

  return {
    update(t) {
      grab.update(t.dt);
      shadow.update();
      for (const m of motions) m.update(t.dt);
      fade.update(t.dt, camera.position, lio.position);
      if (riding) { swing(t.dt); return; }
      look.update(t.dt);
      // Läuft auch mit, wenn gerade eine Szene die Kamera führt, damit die Rückfahrt am richtigen Ort endet.
      followed = lifted(follow.update(t.dt, stage.active, lio.position), camera.aspect);
      dialog.update(t.dt);
      for (const s of scenes) s.update(t.dt);
      gallery.update(t.dt);
      compare.update();
      opening.update(t.dt);
      const shot = shown = desk.update(t.dt);
      camera.position.copy(shot.position);
      camera.lookAt(shot.target);
      applyFov(camera, shot.fov);
      swing(t.dt); // vor opening.draw() und den Effekten, alle sehen dieselbe Kamera
      camera.userData.shot = desk.owner;
      view.blur = shot.blur;
      view.exposure = shot.exposure;
      view.letterbox = shot.letterbox;
      if (shot.focus) view.focusDistance = Math.max(0.3, ahead.copy(shot.focus).sub(shot.position).dot(camera.getWorldDirection(forward)));
      opening.draw?.();
    },
    quiet: () => opening.moving ?? false,
    dispose() { off(); shadow.dispose(); for (const s of scenes) s.dispose(); gallery.dispose(); look.dispose(); grab.dispose(); opening.dispose(); },
  };
};
export default director;
