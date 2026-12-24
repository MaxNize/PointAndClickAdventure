// Bühne des Betrachters: Raumlicht mit den Werten der Stilprobe (world3d/werkstatt/lights.json), auf die Größe des Assets
// umgerechnet, und neutrales Studio. Im echten Raum prüfen: scene=stilprobe&with=<asset>.
import type { Box3, PerspectiveCamera} from "three/webgpu";
import { BackSide, BoxGeometry, CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PMREMGenerator, Scene, Vector3, type Texture, type WebGPURenderer } from "three/webgpu";
import { color, float, fract, max, mix, positionWorld, screenUV, smoothstep, vec2, fwidth } from "three/tsl";
import { WERKSTATT } from "../features/light/rooms.ts";
import type { LightSpec } from "../features/light/values.ts";
import type { ViewerOptions, ViewName } from "./options.ts";

function environment(renderer: WebGPURenderer, room: boolean): Texture {
  const scene = new Scene();
  const panel = (size: [number, number, number], at: [number, number, number], tint: number, power: number, inside = false) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicNodeMaterial({ color: new Color(tint).multiplyScalar(power), ...(inside ? { side: BackSide } : {}) }));
    mesh.position.set(...at);
    scene.add(mesh);
  };
  if (room) {
    panel([10, 5, 8], [0, 0, 0], 0x5a3a40, 0.5, true);
    panel([3.4, 2.2, 0.1], [-0.9, -0.6, -3.7], 0xc8704e, 0.75);
    panel([2.6, 1.4, 0.1], [-0.6, 0.9, -3.6], 0xffce86, 1.15);
    panel([2.2, 0.1, 1.2], [1.2, -2.3, 1.2], 0xff9a5a, 1.1);
    panel([10, 0.1, 8], [0, -2.4, 0], 0x4a2c30, 0.5);
  } else {
    panel([10, 6, 10], [0, 0, 0], 0x9a9a9a, 0.42, true);
    panel([4, 0.1, 3], [0, 2.8, 1], 0xffffff, 5);
    panel([0.1, 3, 3], [-4.8, 0.6, 1.5], 0xffffff, 3);
    panel([0.1, 2.4, 0.7], [4.8, 0.6, -1], 0xffffff, 5);
    panel([3, 1.6, 0.1], [0.5, 0.8, -4.8], 0xffffff, 1.6);
  }
  const generator = new PMREMGenerator(renderer), texture = generator.fromScene(scene, 0.02).texture;
  generator.dispose();
  return texture;
}

export type Stage = { scene: Scene; setLight(name: ViewerOptions["light"], floor: boolean): void };

/** `box` ist das Asset: Lichter und Schatten passen sich seiner Größe an. Figuren bekommen ihre Säume und die Aufhellung dazu. */
export function createStage(renderer: WebGPURenderer, box: Box3, figure = false): Stage {
  const scene = new Scene(), center = box.getCenter(new Vector3()), size = Math.max(0.3, box.getSize(new Vector3()).length() / 2);
  const rig = (list: { at: [number, number, number]; tint: number; power: number; shadow?: boolean }[]) => {
    const group = new Group();
    for (const { at, tint, power, shadow } of list) {
      const light = new DirectionalLight(tint, power);
      light.position.set(...at).normalize().multiplyScalar(size * 4).add(center);
      light.target.position.copy(center);
      if (shadow) {
        light.castShadow = true;
        light.shadow.mapSize.set(2048, 2048);
        Object.assign(light.shadow.camera, { left: -size * 1.5, right: size * 1.5, top: size * 1.5, bottom: -size * 1.5, near: size * 0.5, far: size * 9 });
        light.shadow.bias = -0.0004; light.shadow.normalBias = size * 0.004; light.shadow.radius = 3;
      }
      group.add(light, light.target);
    }
    return group;
  };
  const from = ({ position: p, target: t = [0, 0, 0], color: tint, intensity: power }: LightSpec) => ({ at: [p[0] - t[0], p[1] - t[1], p[2] - t[2]] as [number, number, number], tint, power });
  const named = (name: string) => { const l = WERKSTATT.lights.find((r) => r.name === name); if (!l) throw new Error(`Licht „${name}“ fehlt in world3d/werkstatt/lights.json`); return l; };
  // Die meisten Möbel stehen nicht in der Sonnenbahn, deshalb hier nur ein Drittel. Fenster- und Bodenschein sind im Raum
  // Punktlichter, auf ein einzelnes Asset wirken sie wie Richtungslichter.
  const sun = from(named("sonne")), room = rig([
    { ...sun, power: sun.power / 3, shadow: true }, from(named("raumschein")),
    { at: [-1, 0.45, -0.55], tint: named("fensterschein").color, power: 2.6 }, { at: [-0.7, 0.3, -0.2], tint: named("abendrot").color, power: 1.6 }, { at: [0.2, -0.5, 1], tint: named("bodenschein").color, power: 0.45 },
    ...(figure ? WERKSTATT.figures.map(from) : []),
  ]);
  room.add(new HemisphereLight(WERKSTATT.ambient.sky, WERKSTATT.ambient.ground, WERKSTATT.ambient.intensity));
  const studio = rig([{ at: [-0.8, 1.3, 1], tint: 0xffffff, power: 3.2, shadow: true }, { at: [1, 0.5, -0.8], tint: 0xffffff, power: 1.4 }]);
  studio.add(new HemisphereLight(0xffffff, 0x8a8a8a, 0.25));

  const wood = new MeshStandardNodeMaterial({ roughness: 0.85, envMapIntensity: 0.35 }), away = positionWorld.xz.sub(vec2(center.x, center.z)).length(), fade = smoothstep(size * 5, size * 1.6, away);
  const plank = fract(positionWorld.z.div(0.14)), seam = smoothstep(0, 0.03, plank).mul(smoothstep(1, 0.97, plank));
  wood.colorNode = mix(color(0x2a1a20), color(0x5e353a), seam.mul(0.7).add(0.3)).mul(0.7);
  wood.transparent = true; wood.opacityNode = fade;
  const grid = new MeshStandardNodeMaterial({ roughness: 0.9 });
  const line = (step: number, width: number) => { const g = positionWorld.xz.div(step), w = fwidth(g).mul(width), d = fract(g.add(0.5)).sub(0.5).abs(); return max(smoothstep(w.x, 0, d.x), smoothstep(w.y, 0, d.y)); };
  grid.colorNode = mix(color(0x8c8c8c), color(0x4a4a4a), max(line(0.1, 1.2).mul(0.5), line(1, 2.2)));
  grid.transparent = true; grid.opacityNode = fade;
  const ground = new Mesh(new CircleGeometry(size * 6, 64).rotateX(-Math.PI / 2), wood);
  ground.position.set(center.x, Math.min(0, box.min.y) - 0.001, center.z);
  ground.receiveShadow = true;
  scene.add(room, studio, ground);

  // Wandverlauf aus dem Artstyle, heller Kern zur Lichtquelle
  const far = screenUV.sub(vec2(0.4, 0.42)).length();
  const wall = mix(mix(color(0xe8a16a), color(0x9a4e44), smoothstep(0, 0.3, far)), color(0x42243a), smoothstep(0.25, 0.8, far)).mul(0.62);
  const plainWall = mix(color(0xb4b4b4), color(0x707070), smoothstep(0.1, 0.9, far)).mul(float(0.7));
  const maps = new Map<string, Texture>();
  return {
    scene,
    setLight(name, floor) {
      const inRoom = name === "raum";
      room.visible = inRoom; studio.visible = !inRoom; ground.visible = floor;
      ground.material = inRoom ? wood : grid;
      if (!maps.has(name)) maps.set(name, environment(renderer, inRoom));
      scene.environment = maps.get(name)!;
      scene.environmentIntensity = inRoom ? WERKSTATT.environment.intensity : 0.75;
      scene.backgroundNode = inRoom ? wall : plainWall;
    },
  };
}

const ANGLES: Record<ViewName, [number, number]> = {
  vorn: [0, 8], rechts: [90, 8], hinten: [180, 10], links: [-90, 8], schraeg: [34, 20], "schraeg-links": [-38, 24], "schraeg-hinten": [148, 26], oben: [0, 89], unten: [20, -55],
};

/** Stellt die Kamera so, dass alle Ecken von `box` ins Bild passen. */
export function aim(camera: PerspectiveCamera, box: Box3, o: Pick<ViewerOptions, "view" | "angle" | "zoom" | "from" | "to" | "fov">, turn = 0): Vector3 {
  const target = o.to ? new Vector3(...o.to) : box.getCenter(new Vector3()), [yaw, pitch] = (o.angle ?? ANGLES[o.view]).map((d) => (d * Math.PI) / 180);
  const back = new Vector3(Math.sin(yaw + turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw + turn) * Math.cos(pitch));
  camera.fov = o.fov;
  if (o.from) camera.position.set(...o.from);
  else {
    const right = new Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right), tan = Math.tan((o.fov * Math.PI) / 360), p = new Vector3();
    let distance = 0;
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(target);
      distance = Math.max(distance, p.dot(back) + Math.max(Math.abs(p.dot(up)) / tan, Math.abs(p.dot(right)) / (tan * camera.aspect)) * 1.12);
    }
    camera.position.copy(target).addScaledVector(back, distance * o.zoom);
  }
  camera.near = Math.max(0.003, camera.position.distanceTo(target) * 0.02);
  camera.far = 80;
  camera.updateProjectionMatrix();
  camera.lookAt(target);
  return target;
}
