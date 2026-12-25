// Prüfseite für tools/check/steps/szenengrenze.mjs: Das laufende Spiel stellt sich auf einen Spielstand, blickt durch jede Kamera und
// zählt die Dreiecke im Blickfeld. Dazu nennt der Renderer, was er wirklich gezeichnet hat: im Hauptpass, als Probe der Zählung, und in die Schattenkarten.
import type { Mesh, Object3D } from "three/webgpu";
import { countVisible, type SceneCount } from "../src/render/countTriangles.ts";
import { METERS_PER_UNIT } from "../src/world/roomFrame.ts";
import type { Vec3 } from "../src/world/schema.ts";
import { nextFrame } from "./frames.ts";

export type View = { name: string; position: Vec3; target: Vec3; fov: number };
export type State = { flags: string[]; items: string[] };
export type Seen = SceneCount & { view: string; /** wirklich im Hauptpass gezeichnet */ drawn: number; shadows: number };

/** Schritt je Bild (s). Nach einem neuen Stand laufen so viele Bilder, dass auch die längste Überblendung fertig ist (Sonne im Saal, 4 s). */
const STEP = 0.1, SETTLE = 50;

export function createSceneCount() {
  const { game } = window.__spiel!, { ctx } = game, { renderer, camera, scene, stage, pipeline } = ctx, { runtime } = ctx.host, passes = { main: 0, shadows: 0 };
  // Die Schleife des Spiels steht still, sonst liefen zwei nebeneinander.
  const raf = window.requestAnimationFrame.bind(window), tick = () => new Promise((next) => { raf(next); });
  window.requestAnimationFrame = () => 0;
  const info = renderer.info as unknown as { update(o: Object3D, count: number, instances: number): void }, update = info.update.bind(info);
  info.update = (o, count, instances) => {
    update(o, count, instances);
    if (!(o as Mesh).isMesh) return;
    const target = renderer.getRenderTarget(), n = (instances * count) / 3;
    if (target === pipeline.scenePass.renderTarget) passes.main += n;
    else if (target?.depthTexture?.name.startsWith("Shadow")) passes.shadows += n;
  };
  const frame = async (dt: number) => { await tick(); nextFrame(renderer); passes.main = passes.shadows = 0; game.step(dt); };
  const see = (view: string): Seen => ({ view, ...countVisible(scene, camera), drawn: passes.main, shadows: passes.shadows });

  const enter = async ({ flags, items }: State) => {
    const { state } = runtime;
    for (const flag of [...state.flags]) if (!flags.includes(flag)) runtime.setFlag(flag, false);
    for (const flag of flags) runtime.setFlag(flag);
    runtime.runEffects([...[...state.inventory.keys()].filter((i) => !items.includes(i)).map((item) => ({ type: "removeItem" as const, item })), ...items.filter((i) => !state.inventory.has(i)).map((item) => ({ type: "addItem" as const, item }))]);
    stage.sync(state, { snap: true });
    game.actors.reset(stage.active.id, { player: true });
    game.actors.refresh();
    game.setShot(undefined);
    for (let i = 0; i < SETTLE; i++) await frame(STEP);
  };
  const aim = ({ position, target, fov }: View) => {
    const { frame: room } = stage.active, at = ([x, y, z]: Vec3) => room.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
    game.setShot(() => {
      camera.position.copy(at(position)); camera.lookAt(at(target)); camera.fov = fov;
      camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    });
  };
  return {
    async count(state: State, views: readonly View[]): Promise<Seen[]> {
      await enter(state);
      const seen: Seen[] = [];
      for (const view of views) { aim(view); await frame(0); seen.push(see(view.name)); }
      return seen;
    },
    /** Lässt das Spiel laufen und zählt alle `every` Sekunden, ohne die Kamera zu stellen: für die Eröffnung */
    async film(seconds: number, every: number): Promise<Seen[]> {
      const seen: Seen[] = [];
      for (let i = 0; i <= Math.round(seconds / STEP); i++) { await frame(i ? STEP : 0); if (i % Math.round(every / STEP) === 0) seen.push(see(`${(i * STEP).toFixed(0)} s`)); }
      return seen;
    },
  };
}

export type SceneCounter = ReturnType<typeof createSceneCount>;
declare global { interface Window { __zaehler?: SceneCounter } }
