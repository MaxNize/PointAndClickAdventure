// Partikel und Lichtblitze. Was es gibt, steht in world3d/<raum>/emitters.json, wie es aussieht, in den
// Dateien der registry.ts. `?effects=0` schaltet alles aus, `?effects=steam,dust` zeigt nur diese (Messen, Prüfen).
import { calmMotion } from "../../app/motion.ts";
import { heat } from "../../materials/switches.ts";
import { usableScale } from "../../render/antialias.ts";
import { QUALITY, UPSCALE } from "../../render/quality.ts";
import type { Feature } from "../../world/context.ts";
import { createFlashes } from "./flashes.ts";
import { createGlowPass } from "./overlay.ts";
import { createRoomEffects } from "./roomEffects.ts";
import { createShading, pixelAt } from "./shading.ts";

const effects: Feature = ({ stage, camera, renderer, pipeline, settings, view }) => {
  const only = new URLSearchParams(location.search).get("effects")?.split(",");
  if (only?.[0] === "0") return { dispose() {} };
  const { graphics } = settings, renderScale = () => UPSCALE[usableScale(renderer, graphics.values.upscale)];
  const shading = createShading(pipeline.sceneDepth), flashes = createFlashes(stage);
  const pass = createGlowPass({ renderer, camera, pipeline, scale: renderScale });
  const flickers = () => graphics.values.heat && !calmMotion();
  // Wie viele Teilchen es gibt, steckt in den Netzen. Mit der Voreinstellung wechselt es, dann entstehen sie neu.
  let built = graphics.values.base;
  const build = () => [...stage.rooms.values()].map((room) => createRoomEffects({ stage, room, shading, flashes, amount: QUALITY[built].particles, wanted: (e) => !only || only.includes(e), allowed: (e) => e !== "heat" || flickers() }));
  let rooms = build();
  pass.scene.add(...rooms.map((r) => r.root));
  const off = graphics.subscribe(() => {
    if (graphics.values.base === built) return;
    built = graphics.values.base;
    for (const r of rooms) { r.dispose(); r.root.removeFromParent(); }
    flashes.reuse();
    rooms = build();
    pass.scene.add(...rooms.map((r) => r.root));
  });
  flashes.ensure();
  return {
    update({ time }) {
      // Springt die Zeit (Pause, Test), hat sich nichts bewegt.
      shading.before.value = Math.abs(time - shading.time.value) < 0.2 ? shading.time.value : time;
      shading.time.value = time;
      camera.updateMatrixWorld();
      let busy = false;
      for (const r of rooms) busy = r.update(time) || busy;
      heat.shown = rooms.some((r) => r.heat);
      flashes.update();
      renderer.getDrawingBufferSize(pass.size).multiplyScalar(renderScale());
      shading.pixel.value = pixelAt(camera.fov, pass.size);
      pass.prepare(busy, view.exposure * view.light);
    },
    dispose() {
      off();
      for (const r of rooms) r.dispose();
      flashes.dispose();
      pass.dispose();
    },
  };
};
export default effects;
