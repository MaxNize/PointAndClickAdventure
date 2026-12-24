// Neutrales Studio: weiches weißes Licht von vorn links, Streiflicht von hinten, ruhiger grauer Hintergrund. Dieselbe
// Bildkette und dieselben Oberflächen wie im Spiel, nur das Licht gehört zu keinem Raum.
import { BackSide, BoxGeometry, CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PMREMGenerator, Scene, SpotLight, Vector3, type LightsNode, type Object3D, type WebGPURenderer } from "three/webgpu";
import { color, lights as lightsNode, mix, positionWorld, screenUV, smoothstep, vec2 } from "three/tsl";
import { qualityOf } from "../app/graphics.ts";
import { createLibrary } from "../materials/library.ts";
import { createPipeline } from "../render/pipeline.ts";
import { setOutputSize } from "../render/renderer.ts";
import { createBody } from "./body.ts";
import type { Place, PlaceInput } from "./place.ts";

const UNIT = 0.005, RADIUS = 4;

/** Lichtflächen für die Spiegelungen: großes Dach, Fenster links, schmale Kante rechts hinten */
function reflections(renderer: WebGPURenderer) {
  const scene = new Scene();
  const panel = (size: [number, number, number], at: [number, number, number], power: number, inside = false) => {
    const mesh = new Mesh(new BoxGeometry(...size), new MeshBasicNodeMaterial({ color: new Color(1, 1, 1).multiplyScalar(power), ...(inside ? { side: BackSide } : {}) }));
    mesh.position.set(...at);
    scene.add(mesh);
  };
  panel([10, 6, 10], [0, 0, 0], 0.2, true);
  panel([4, 0.1, 3], [0, 2.8, 1], 2.6);
  panel([0.1, 3, 3], [-4.8, 0.6, 1.5], 2.2);
  panel([0.1, 2.4, 0.7], [4.8, 0.6, -1], 3);
  const generator = new PMREMGenerator(renderer), target = generator.fromScene(scene, 0.02);
  generator.dispose();
  return target;
}

function lamps() {
  const key = new SpotLight(0xfff4e6, 95, 0, 0.42, 0.8, 2), left = new DirectionalLight(0xffe2c0, 1.5), right = new DirectionalLight(0xd5e4ff, 1.9), sky = new HemisphereLight(0xe6e8f0, 0x6b6058, 0.85);
  key.position.set(-2.6, 4.4, 4.2); key.target.position.set(0, 0.8, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.015; key.shadow.radius = 4; key.shadow.camera.near = 1;
  left.position.set(-3, 2.4, -3.4); right.position.set(3.2, 2.8, -3); sky.position.set(0, 1000, 0);
  return { key, all: [key, left, right, sky] };
}

export function createStudioPlace({ renderer, camera, settings, night, figures, report }: PlaceInput): Place {
  report(0.6, "Das Studio wird aufgebaut");
  const scene = new Scene(), carrier = new Group(), { key, all } = lamps(), node = lightsNode(all) as unknown as LightsNode, library = createLibrary({ lights: node });
  for (const l of all) scene.add(l, ...("target" in l ? [l.target as Object3D] : []));
  const mirror = reflections(renderer);
  scene.environment = mirror.texture;
  scene.environmentIntensity = 0.55;
  const far = screenUV.sub(vec2(0.5, 0.42)).length();
  scene.backgroundNode = mix(color(0x77706d), color(0x2b2627), smoothstep(0.05, 0.85, far));
  const floor = new MeshStandardNodeMaterial({ roughness: 0.95 });
  floor.lightsNode = node;
  floor.colorNode = mix(color(0x5d5754), color(0x2e2927), smoothstep(RADIUS * 0.4, RADIUS * 2, positionWorld.xz.length()));
  const ground = new Mesh(new CircleGeometry(RADIUS * 4, 64).rotateX(-Math.PI / 2), floor);
  ground.receiveShadow = true;
  scene.add(ground, carrier);
  const bodies = new Map(figures.map(({ entry, asset }) => {
    const body = createBody(entry, asset, { library, night, prepare: (root) => library.apply(root) });
    body.root.visible = false;
    carrier.add(body.root);
    return [entry.key, body] as const;
  }));
  const pipeline = createPipeline({ renderer, scene, camera, quality: qualityOf(settings.graphics.values) }), { controls } = pipeline;
  controls.exposure.value = 1; controls.vignette.value = 0.2; controls.bloomStrength.value = 0.16;
  pipeline.setContact({ lamp: key, glow: key, toWorld: scene.matrixWorld, min: new Vector3(-RADIUS, -0.1, -RADIUS), max: new Vector3(RADIUS, 4, RADIUS) });
  const inside = (p: Vector3) => Math.hypot(p.x, p.z) < RADIUS * 0.7;
  return {
    scene, bodies, front: 0,
    spot: (at) => new Vector3((at?.[0] ?? 0) * UNIT, 0, (at?.[1] ?? 0) * UNIT),
    planOf: (p) => [p.x / UNIT, p.z / UNIT],
    path: (_, to) => (inside(to) ? [to] : undefined),
    frame(_dt, _time, distance) { controls.focusDistance.value = distance; pipeline.render(); },
    refine() { void pipeline.apply(qualityOf(settings.graphics.values)); },
    resize: (width, height) => setOutputSize(renderer, width, height),
    dispose() { pipeline.dispose(); mirror.dispose(); },
  };
}
