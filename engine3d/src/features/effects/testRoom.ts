// Hilfe für Tests: ein Raum mit einem Effekt, ohne Grafik.
import { DepthTexture, Group, type InstancedBufferGeometry, type Light, type Mesh, type PointLight } from "three/webgpu";
import { texture } from "three/tsl";
import { createRoomDrives, type PhaseHit } from "../../world/drives.ts";
import type { LightGroup, Stage, StageRoom } from "../../world/stage.ts";
import { content, worlds } from "../../world/testWorld.ts";
import { finish } from "../../world/steps.ts";
import { createFlashes } from "./flashes.ts";
import { startingRoomEffects } from "./roomEffects.ts";
import { createShading } from "./shading.ts";

/** Bühne ohne Grafik: ein Raum, Lichter als Listen */
export function setup(id: string, only: string, flags: string[], build: (group: Group) => void = () => {}) {
  const world = worlds.get(id)!, def = content.rooms.get(id)!.def, group = new Group(), hits: PhaseHit[] = [];
  build(group);
  const drives = createRoomDrives(world, def, (h) => hits.push(h));
  const lights = new Map<LightGroup, readonly Light[]>();
  const room = { id, def, world, group, drives, node: () => undefined, asset: () => undefined } as unknown as StageRoom;
  const stage = { lights: (g: LightGroup) => lights.get(g) ?? [], setLights: (g: LightGroup, l: readonly Light[]) => void lights.set(g, l), prepare() {} } as unknown as Stage;
  const flashes = createFlashes(stage), shading = createShading(texture(new DepthTexture(4, 4)));
  const again = () => startingRoomEffects({ stage, room, shading, flashes, amount: 1, wanted: (e) => e === only }), effects = finish(again());
  flashes.ensure();
  const set = (names: string[], snap = false) => drives.sync({ flags: new Set(names), inventory: new Map() } as never, { snap });
  set(flags, true);
  let time = 0;
  /** Teilchen, die gerade leben */
  const alive = () => {
    let n = 0;
    effects.root.traverse((o) => {
      const g = (o as Mesh).geometry as InstancedBufferGeometry | undefined, life = g?.getAttribute("aLife");
      if (life && o.visible) for (let i = 0; i < g!.instanceCount; i++) if (life.getX(i) <= time && time < life.getX(i) + life.getY(i)) n++;
    });
    return n;
  };
  return {
    /** Noch einmal, in Schritten */ again, hits, set, group, room, alive, stage, effects, get time() { return time; },
    flash: () => (lights.get(id as LightGroup) ?? []).find((l) => l.name === "blitz") as PointLight | undefined,
    step(dt: number) { time += dt; drives.update(dt); const busy = effects.update(time); flashes.update(); return busy; },
  };
}
