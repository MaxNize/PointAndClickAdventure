// Licht der Lastszene: Sonne durchs Fenster, Spots, Lampen, Streiflicht für die
// Figuren und ein Sondengitter für das indirekte Licht. Acht Lichter je Material, mehr soll kein Raum haben.
import { BoxGeometry, Color, DirectionalLight, Group, Mesh, MeshBasicNodeMaterial, BackSide, PMREMGenerator, PointLight, Scene, SpotLight, type Light, type Texture, type WebGPURenderer } from "three/webgpu";
import { LightProbeGrid } from "three/addons/lighting/LightProbeGrid.js";
import type { Quality } from "../render/quality.ts";

export type ProbeLights = { root: Group; all: Light[]; sun: DirectionalLight; grid: LightProbeGrid | null; updateShadows(seconds: number): void };

export function createLights(quality: Quality, withGrid: boolean): ProbeLights {
  const root = new Group();
  const sun = new DirectionalLight(0xffb774, 5.5);
  sun.name = "Sonne";
  sun.position.set(2.9, 6.6, -6.2);
  sun.target.position.set(5.3, 0.4, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(quality.sunShadow.size, quality.sunShadow.size);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 1, far: 18 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const spots = [[7.0, 2.9, 2.6, 0xffc98a], [3.2, 3.0, 2.2, 0xff8a4a]].map(([x, y, z, c], i) => {
    const spot = new SpotLight(c, 34, 8, 0.95, 0.6, 2);
    spot.name = `Spot ${i + 1}`;
    spot.position.set(x, y, z);
    spot.target.position.set(x, 0, z + 0.2);
    spot.castShadow = i < quality.shadowSpots;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0008;
    return spot;
  });
  const points = [[8.5, 0.8, 1.9, 0xff6a2a, 5], [0.9, 2.6, 0.9, 0x5ad0c8, 1.6], [4.0, 1.5, 1.6, 0xffb35a, 2.2]].map(([x, y, z, c, power]) => {
    const point = new PointLight(c, power, 5, 2);
    point.position.set(x, y, z);
    return point;
  });
  const rim = new DirectionalLight(0xffc58c, 0.9);
  rim.position.set(3, 4, -4);
  rim.target.position.set(4.8, 1, 3);
  const all: Light[] = [sun, ...spots, ...points, rim];
  for (const light of all) root.add(light, ...("target" in light ? [(light as SpotLight).target] : []));
  let grid: LightProbeGrid | null = null;
  if (withGrid) {
    // Etwas größer als der Raum, damit die Wandflächen im Gitter liegen. Sonden stehen in der Mitte ihrer Zelle.
    grid = new LightProbeGrid(9.8, 4.4, 5.6, 10, 4, 6);
    grid.position.set(4.8, 2.1, 2.7);
    all.push(grid);
    root.add(grid);
  }
  let last = -1;
  const every = quality.sunShadow.hz ? 1 / quality.sunShadow.hz : 0;
  sun.shadow.autoUpdate = every === 0;
  return {
    root, all, sun, grid,
    updateShadows(seconds) {
      if (every && (last < 0 || Math.abs(seconds - last) >= every * 0.99)) { sun.shadow.needsUpdate = true; last = seconds; }
    },
  };
}

/** Umgebungskarte für Metall: dunkler warmer Raum mit hellem Fenster und zwei Lampen. */
export function createEnvironment(renderer: WebGPURenderer): Texture {
  const scene = new Scene();
  const panel = (w: number, h: number, d: number, at: [number, number, number], color: number, power: number, side?: typeof BackSide) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshBasicNodeMaterial({ color: new Color(color).multiplyScalar(power), ...(side === undefined ? {} : { side }) }));
    mesh.position.set(...at);
    scene.add(mesh);
  };
  panel(10, 5, 8, [0, 0, 0], 0x4a2a26, 0.5, BackSide);
  panel(2.4, 2.4, 0.1, [0, 0.4, -3.6], 0xffc88a, 9);
  panel(0.6, 0.2, 0.6, [2.4, 2.2, 0.5], 0xffb060, 12);
  panel(0.6, 0.2, 0.6, [-2.4, 2.2, 0.5], 0xff8a4a, 8);
  panel(10, 0.1, 8, [0, -2.4, 0], 0x3a2024, 0.6);
  const generator = new PMREMGenerator(renderer);
  const texture = generator.fromScene(scene, 0.03).texture;
  generator.dispose();
  return texture;
}
