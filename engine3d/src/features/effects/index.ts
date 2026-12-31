// Partikel und Lichtblitze. Was es gibt, steht in world3d/<raum>/emitters.json, wie es aussieht, in den
// Dateien der registry.ts. `?effects=0` schaltet alles aus, `?effects=steam,dust` zeigt nur diese (Messen, Prüfen). Der Staub beim Auflösen heißt dort `dissolve`, die Splitter der Tusche `shade`.
import { calmMotion } from "../../app/motion.ts";
import { heat } from "../../materials/switches.ts";
import { usableScale } from "../../render/antialias.ts";
import { QUALITY, UPSCALE } from "../../render/quality.ts";
import type { Feature } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import { finish, undoing } from "../../world/steps.ts";
import { undoableSteps } from "../../world/undoable.ts";
import { createFlashes } from "./flashes.ts";
import { createGlowPass } from "./overlay.ts";
import { creatingRoomDust, type RoomDust } from "./roomDust.ts";
import { startingRoomEffects, type RoomEffects } from "./roomEffects.ts";
import { advance, createShading, pixelAt } from "./shading.ts";
import { createRoomShards, type RoomShards } from "./shards.ts";

const effects: Feature = ({ stage, camera, renderer, pipeline, settings, view, events, actor }) => {
  const only = new URLSearchParams(location.search).get("effects")?.split(",");
  if (only?.[0] === "0") return { dispose() {} };
  const { graphics } = settings, renderScale = () => UPSCALE[usableScale(renderer, graphics.values.upscale)];
  const shading = createShading(pipeline.sceneDepth), flashes = createFlashes(stage);
  const pass = createGlowPass({ renderer, camera, pipeline, scale: renderScale });
  const flickers = () => graphics.values.heat && !calmMotion();
  // Wie viele Teilchen es gibt, steckt in den Netzen. Mit der Voreinstellung wechselt es, dann entstehen sie neu.
  let built = graphics.values.base;
  const rooms = new Map<StageRoom, RoomEffects>(), dusts = new Map<StageRoom, RoomDust>(), shards = new Map<StageRoom, RoomShards>();
  /** Zwischen den Schritten laufen Bilder. Die Listen kennen deshalb nur Fertiges, bei einem Abbruch räumt jedes Stück sich selbst weg, den Rest `drop`. */
  const building = function* (room: StageRoom): Generator<string, void> {
    const made = yield* startingRoomEffects({ stage, room, shading, flashes, amount: QUALITY[built].particles, wanted: (e) => !only || only.includes(e), allowed: (e) => e !== "heat" || flickers() });
    const dust = !only || only.includes("dissolve") ? yield* undoing(creatingRoomDust({ stage, room, shading, amount: QUALITY[built].particles }), () => made.dispose()) : undefined;
    rooms.set(room, made);
    pass.scene.add(made.root);
    if (dust) { dusts.set(room, dust); made.root.add(dust.root); }
    const ink = !only || only.includes("shade") ? createRoomShards({ stage, actor, room, shading, amount: QUALITY[built].particles }) : undefined;
    if (ink) shards.set(room, ink);
    flashes.ensure();
  };
  const drop = (room: StageRoom) => {
    const made = rooms.get(room);
    made?.dispose(); made?.root.removeFromParent();
    dusts.get(room)?.dispose(); shards.get(room)?.dispose();
    rooms.delete(room); dusts.delete(room); shards.delete(room);
    flashes.drop(room.id);
  };
  const off = graphics.subscribe(() => {
    if (graphics.values.base === built) return;
    built = graphics.values.base;
    for (const room of [...rooms.keys()]) { drop(room); finish(building(room)); }
  });
  const leapt = events.on("caughtUp", () => { for (const s of shards.values()) s.clear(); });
  return {
    // Auch nach einem Fehler: Ein Blitz ohne Raum hielte jedes Bild an (flashes.ts, `ensure`).
    room: (room) => undoableSteps(function* (later) {
      later(() => drop(room));
      // Wechselt dabei die Grafikstufe, steht schon die alte Zahl an Teilchen darin: noch einmal.
      for (let from: typeof built | undefined; from !== built;) { if (from !== undefined) drop(room); from = built; yield* building(room); }
      return {};
    }),
    // Den Startraum zeichnet gleich das erste Bild hinter dem Ladebalken, dort stört kein Halt.
    warmed(id) { const made = [...rooms].find(([room]) => room.id === id)?.[1]; return made && stage.active.id !== id ? pass.compile(made.root) : undefined; },
    update({ time }) {
      advance(shading, time, calmMotion());
      shading.blur.value = pipeline.controls.blur.value;
      camera.updateMatrixWorld();
      let busy = false;
      for (const r of rooms.values()) busy = r.update(time) || busy;
      for (const d of dusts.values()) busy = d.update(time) || busy;
      for (const s of shards.values()) s.update(time, calmMotion());
      heat.shown = [...rooms.values()].some((r) => r.heat);
      flashes.update();
      renderer.getDrawingBufferSize(pass.size).multiplyScalar(renderScale());
      shading.pixel.value = pixelAt(camera.fov, pass.size);
      pass.prepare(busy, view.exposure * view.light);
    },
    dispose() {
      off(); leapt();
      flashes.dispose();
      pass.dispose();
    },
  };
};
export default effects;
