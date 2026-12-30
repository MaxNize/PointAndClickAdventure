// Ein Raum des Spiels samt fertigem Licht. Nichts ist nachgestellt: Bühne, Lampen, gebackenes Licht, Effekte, Bildstimmung und
// Bildkette sind dieselben Bausteine wie in app/startGame.ts, in derselben Reihenfolge. Es fehlen nur Regie, Klang und Physik.
import { Color, Group, Scene } from "three/webgpu";
import built, { lights } from "virtual:built-assets";
import { createEventBus } from "@engine/core/runtime/events.ts";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import type { GameContent } from "../app/content.ts";
import { createContactLight } from "../app/contactLight.ts";
import { qualityOf } from "../app/graphics.ts";
import { createLightShafts } from "../app/lightShafts.ts";
import { prepareLight } from "../app/roomLight.ts";
import { createRuntimeHost } from "../app/runtimeHost.ts";
import { setViewControls } from "../app/viewControls.ts";
import effects from "../features/effects/index.ts";
import light from "../features/light/index.ts";
import mood from "../features/mood/index.ts";
import { NEUTRAL } from "../render/grade.ts";
import { createPipeline } from "../render/pipeline.ts";
import { setOutputSize } from "../render/renderer.ts";
import { withoutShadowCache } from "../render/shadowCache.ts";
import { loadBuilt, loadGlb } from "../world/assets.ts";
import type { SceneEvents, ViewState, WorldContext } from "../world/context.ts";
import { runFeatures } from "../world/runFeatures.ts";
import { createStage } from "../world/stage.ts";
import { warmPass } from "../world/warmPass.ts";
import { createBody } from "./body.ts";
import { onlyRoom, SPOTS } from "./onlyRoom.ts";
import type { Place, PlaceInput, Report } from "./place.ts";
import { createHeldPlaces } from "../world/held.ts";

const nextFrame = () => new Promise(requestAnimationFrame);

async function loadStage(all: GameContent, id: string, scene: Scene, report: Report) {
  const { content, worlds, lit } = onlyRoom(all, id), world = worlds.get(id)!;
  const ids = [...world.assets.map((a) => a.id), `${id}-huelle`], total = ids.filter((a) => built.includes(a)).length;
  let done = 0;
  const [baked, assets] = await Promise.all([prepareLight(lit, lights), loadBuilt(ids, built, async (url) => { const asset = await loadGlb(url); report(0.3 + (0.3 * ++done) / total, "Der Raum wird eingerichtet"); return asset; })]);
  return { content, baked, stage: createStage({ scene, content, worlds, assets, looks: all.looks, stuffs: all.stuffs, bakedRoom: (room) => baked.has(room), onHit() {} }) };
}

export async function createRoomPlace(all: GameContent, id: string, { renderer, camera, settings, night, figures, report }: PlaceInput): Promise<Place> {
  const scene = new Scene(), carrier = new Group();
  scene.background = new Color(0x120b10);
  const { content, baked, stage } = await loadStage(all, id, scene, report), room = stage.room(id);
  const host = createRuntimeHost(createRuntime(content, { room: id, spawn: Object.keys(room.def.spawns)[0]! })), { state } = host.runtime;
  scene.add(carrier);
  // Vor dem Licht: Es richtet sich beim Start auf alle Figuren ein, die in der Szene stehen (features/light/index.ts).
  const bodies = new Map(figures.map(({ entry, asset }) => {
    const body = createBody(entry, asset, { library: stage.library("shared"), night, prepare: (root) => stage.prepare(root, "shared") });
    carrier.add(body.root);
    return [entry.key, body] as const;
  }));
  const view: ViewState = { focusDistance: 5, blur: 0, exposure: 1, light: 1, letterbox: 0, sway: NEUTRAL.sway };
  const pipeline = createPipeline({ renderer, scene, camera, quality: qualityOf(settings.graphics.values) });
  const shafts = createLightShafts(stage, pipeline), contact = createContactLight(stage, pipeline);
  const ctx: WorldContext = { host, stage, held: createHeldPlaces(), scene, camera, renderer, pipeline, settings, events: createEventBus<SceneEvents>(), floors: { set() {} }, view, actor: () => undefined, baked };
  stage.setActive(id);
  stage.show([id]);
  stage.sync(state, { snap: true });
  report(0.65, "Das Licht wird eingestellt");
  await nextFrame();
  // Über runFeatures wie im Spiel: Es meldet den Raum bei jedem Paket an, erst dabei entstehen Lampen, gebackenes Licht und Effekte.
  const features = runFeatures(ctx, { effects, light, mood });
  // Alle Figuren sind noch sichtbar: Ihre Programme entstehen hier im Hintergrund, danach stockt kein Wechsel.
  features.update({ dt: 0, time: 0 });
  await warmPass(renderer, () => pipeline.scenePass).compile();
  for (const { root } of bodies.values()) root.visible = false;
  report(0.85, "Das Licht wird eingestellt");
  for (const portion of features.warmed(id)) while (portion.next()) await nextFrame();
  let first = true;
  const { frame: plan } = room;
  return {
    scene, bodies, front: plan.yawOf("front"),
    spot: (at) => plan.toWorld([...(at ?? SPOTS[id] ?? [900, 900])]),
    planOf: (at) => plan.toPlan(at),
    path(from, to) {
      const found = findPath(room.def.walkable, plan.toPlan(from), plan.toPlan(to));
      return found.ok ? found.path.map((p) => plan.toWorld(p)) : undefined;
    },
    frame(dt, time, distance) {
      stage.update(dt, time);
      view.focusDistance = distance;
      features.update({ dt, time });
      camera.updateMatrixWorld();
      shafts(dt); contact(dt);
      setViewControls(pipeline.controls, view, dt);
      if (first) withoutShadowCache(() => pipeline.render()); else pipeline.render();
      first = false;
    },
    refine() { void pipeline.apply(qualityOf(settings.graphics.values)); },
    resize: (width, height) => setOutputSize(renderer, width, height),
    dispose() { features.dispose(); pipeline.dispose(); },
  };
}
