// Kulisse des Vorplatzes in Grau: Gelände, Himmel, Incendium, Akademie, Gras und das Licht dazu. Sie gehört zum Raum
// `vorplatz` und ist mit ihm zu sehen. Entwurf für das Urteil über die Eröffnung: Sobald Räume Himmel, Weite und Gras als
// Daten kennen, entfällt dieser Ordner.
import { Color, DirectionalLight, HemisphereLight, Mesh, PointLight, Vector3, type Material } from "three/webgpu";
import { anisotropy } from "../../materials/filter.ts";
import { inRoom, type SceneCamera } from "../../features/director/scene.ts";
import type { StageRoom } from "../../world/stageTypes.ts";
import type { WorldContext } from "../../world/context.ts";
import { courseMap } from "./academy/courses.ts";
import { createWall } from "./academy/wall.ts";
import { createAir } from "./air.ts";
import { coarseShadow } from "./cart.ts";
import { createBelly } from "./belly.ts";
import { createCraft } from "./craft.ts";
import { duskOn } from "./figures.ts";
import { createGrass } from "./grass.ts";
import { bounceOn } from "./hands.ts";
import { landMaterial } from "./land.ts";
import { cloudMap, groundMap } from "./maps.ts";
import { FAR, PATH_Z, SUN } from "./plan.ts";
import { createShade, type Shade } from "./shade.ts";
import { faceMap } from "./incendium.ts";
import { createSpires } from "./spires.ts";
import { createPieces } from "./pieces.ts";
import { scenery as cuts } from "./scenery.ts";
import { dome } from "./shapes.ts";
import { crumbMap } from "./soil/crumb.ts";
import { createSoil } from "./soil/node.ts";
import { printMap, stepsOf } from "./soil/prints.ts";
import { yardMap } from "./soil/yard.ts";
import { GROUND, HEAVEN, LAMPS as TONES } from "./tones.ts";
import { tiles } from "./turf.ts";
import { LAMPS } from "./wayside.ts";

export const ROOM = "vorplatz", CART = "gefaehrt";
const NEAR_FAR = 60;

export type Forecourt = SceneCamera & {
  /** 0: Nacht unter dem Zitat, 1: voller Abend */ open: number;
  /** Glimmen der Risse im Incendium */ ember: number;
  /** Für Gegenstände im selben Licht, ohne neues Programm (Angaben je Ecke: shapes.ts, `dress`) */ readonly material: Material;
  /** Nach der fertigen Kamera: Himmel, Dunst und Gras auf sie einstellen */ look(): void;
};
/** Die Eröffnung stellt Licht und Kamera derselben Kulisse, deshalb kennt sie der Raum hier. */
let current: Forecourt | undefined;
export const forecourt = () => current;

/** Ersatz für das Licht des Graukastens: tiefe Sonne von hinten, violetter Himmel, Schein vom Boden, die Laterne. Die Sonne leiht sich die Schattenkarte der Kulisse, sonst schiene sie durch den Rumpf auf alles, was darunter hängt. */
function lamps(ctx: WorldContext, shade: Shade) {
  const sun = new DirectionalLight(...TONES.sun), sky = new HemisphereLight(TONES.sky[0], GROUND, TONES.sky[1]), fill = new DirectionalLight(...TONES.fill), lantern = new PointLight(...TONES.lantern, 6, 2), belly = createBelly();
  sun.position.set(SUN[0] * 40, SUN[1] * 40, SUN[2] * 40);
  sun.castShadow = true;
  (sun.shadow as unknown as { shadowNode: unknown }).shadowNode = shade.node;
  fill.position.set(-14, 12, 20);
  ctx.stage.setLights(ROOM, [sky, sun, fill, lantern, belly.light]);
  return { belly, sun, sky, fill, lantern, full: [sun, sky, fill, lantern].map((l) => l.intensity) };
}

/** Der graue Boden und die Schilder des Graukastens stünden mitten in der Landschaft. */
function tidy({ group, targets }: StageRoom) {
  group.children[0]!.visible = false;
  for (const body of targets) for (const o of body.parent!.children) if (o !== body) o.visible = false;
  group.traverse((o) => { if (o.name === "beschriftung") o.visible = false; });
}

/** Karten und Netze rechnen zusammen über eine Sekunde, deshalb in Schritten. Erst danach kommt etwas in die Bühne, alles in einem Zug: Wer vorher abbricht, hinterlässt nichts. */
function* build(ctx: WorldContext, room: StageRoom): Generator<string, Forecourt> {
  const cart = room.walkers.all.get(CART), clouds = yield* cloudMap(), ground = yield* groundMap(), steps = cart ? stepsOf(cart) : [];
  yield "Spuren";
  const maps = { crumb: yield* crumbMap(), yard: yield* yardMap(LAMPS.slice(0, 2)), prints: yield* printMap(steps, cart?.arrival ?? 1), ground, face: yield* faceMap(), courses: yield* courseMap() }, cut = yield* cuts(), turf = tiles(ground);
  yield "Gras";
  const { camera, stage } = ctx, air = createAir(clouds), shade = createShade((ctx.renderer as { backend?: { isWebGLBackend?: boolean } }).backend?.isWebGLBackend === true);
  const soil = createSoil(air, maps), material = landMaterial(air, shade, soil, createWall(air, maps.courses, maps), createCraft(air, soil, maps.courses), maps.face), grass = createGrass(air, shade, ground, turf), scenery = createPieces(cut, material), sky = new Mesh(dome(), material), spires = createSpires(material), meshes = [...scenery.meshes, sky, spires.mesh];
  const light = lamps(ctx, shade), focus = new Vector3(), glow = room.node("light:gefaehrt-laterne"), lantern = room.node("pivot:gefaehrt-laterne"), dusk = new Color(), hull = room.node("pivot:gefaehrt-rumpf"), box = room.given.get("box");
  let time = 0, far = NEAR_FAR;
  sky.frustumCulled = false;
  if (hull) coarseShadow(hull, hull.name);
  tidy(room); // kann werfen, also bevor die Szene unten den Haken bekommt
  // Erst kurz vor dem Zeichnen, denn Bildstimmung und Figurenlicht schreiben ihre Werte in jedem Bild nach dieser Szene.
  const { controls } = ctx.pipeline, before = ctx.scene.onBeforeRender;
  let undo: (() => void) | undefined;
  ctx.scene.onBeforeRender = (...args) => {
    undo?.();
    undo = undefined;
    if (stage.active.id === ROOM) {
      const day = duskOn(stage.lights("shared"), scene.open), near = bounceOn(camera, box, stage.lights("shared"), light.fill);
      undo = () => { near?.(); day(); };
    }
    // Verdeckung rechnet auch den Himmel als Fläche und nähme ihm das Licht.
    if (undo) { controls.aoStrength.value = 0; controls.vignette.value = 0.3; }
    if (args[2] === camera) scenery.look(camera);
    before(...args);
  };
  room.group.add(...meshes, grass.group);
  lantern?.traverse((o) => { o.userData.glow = 1.6; });
  ctx.scene.background = dusk.set(HEAVEN.behind);

  // Die Karten folgen der Einstellung „Anisotrope Filterung“. three liest sie erst mit einer neuen Fassung der Karte wieder, ohne neues Programm.
  const filtered = [clouds, maps.crumb, maps.yard, maps.prints, maps.courses, maps.face];
  const sharpen = () => { for (const map of filtered) if (map.anisotropy !== anisotropy.value) { map.anisotropy = anisotropy.value; map.needsUpdate = true; } };
  const reach = () => { const want = stage.active.id === ROOM ? FAR : NEAR_FAR; if (want === far) return; far = camera.far = want; camera.updateProjectionMatrix(); };
  const scene: Forecourt = {
    open: 1, ember: 1, material,
    update(dt) {
      reach();
      sharpen();
      if (stage.active.id !== ROOM) return;
      air.before.value = time;
      air.time.value = time += dt;
      air.open.value = scene.open;
      air.ember.value = scene.ember;
      const evening = 0.03 + 0.97 * scene.open ** 1.5;
      [light.sun, light.sky, light.fill, light.lantern].forEach((l, i) => { l.intensity = light.full[i]! * (i === 3 ? 0.35 + 0.65 * scene.open : evening); });
      if (cart) light.belly.follow(cart, evening);
      if (cart) focus.set(cart.body.x, 0, cart.body.z); else focus.set(0, 0, PATH_Z);
      if (glow) { glow.getWorldPosition(light.lantern.position); room.group.worldToLocal(light.lantern.position); glow.getWorldPosition(soil.lantern.value); }
      soil.lamp.value = 0.25 + 0.75 * scene.open;
      soil.clock.value = cart ? cart.time / cart.arrival : 1;
      shade.follow(focus);
      scene.look();
    },
    look() {
      camera.updateMatrixWorld();
      air.eye.value.copy(camera.position);
      sky.position.copy(camera.position);
      grass.update(camera);
      spires.look(camera, scene.ember);
    },
    reset() { reach(); },
    dispose() {
      current = undefined;
      undo?.();
      ctx.scene.onBeforeRender = before;
      grass.dispose(); shade.dispose(); material.dispose(); clouds.dispose(); for (const map of Object.values(maps)) map.dispose();
      for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); }
      grass.group.removeFromParent();
    },
  };
  current = scene;
  reach();
  try { scene.update(0); } catch (e) { scene.dispose(); throw e; }
  return scene;
}

export const createForecourt = (ctx: WorldContext): SceneCamera => inRoom(ROOM, (room) => build(ctx, room));
