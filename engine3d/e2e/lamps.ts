// Prüfseite für tools/check/steps/hauptpass.mjs: Ergibt `skipLamps` dasselbe Bild wie das Lichtmodell von three? Fünf Lampen,
// jede aus einem anderen Grund teils oder ganz ohne Wirkung, auf Raummaterial, Vitas Material und Samt. Dahinter dunkle Figuren
// in allen drei Stufen mit einer Lampe im Rücken: Ihre Lichtkante lebt von Lampen, denen die Fläche abgewandt ist.
import { Color, DirectionalLight, HalfFloatType, HemisphereLight, Mesh, MeshPhysicalNodeMaterial, PerspectiveCamera, PlaneGeometry, PointLight, RenderTarget, Scene, SphereGeometry, SpotLight, Vector3, WebGPURenderer, type NodeMaterial } from "three/webgpu";
import { If, float, mrt, normalView, output, vec3, vec4 } from "three/tsl";
import { FigureMaterial } from "../src/materials/figureMaterial.ts";
import { NIGHT_ON, setNightLook } from "../src/materials/night.ts";
import { RoomMaterial, withBakedLight } from "../src/materials/roomMaterial.ts";
import { skipLamps } from "../src/materials/skipLamps.ts";
import looks from "../world3d/figurenlook/stufen.json";
import { nextFrame } from "./frames.ts";

const SIZE = 192;
type Lighting = ReturnType<NodeMaterial["setupLightingModel"]>;
/** aus: wie three. an: `skipLamps`. Gegenproben, an denen der Vergleich anschlagen muss: falsch überspringt zu viel, bei naiv
 *  entstehen die Summen erst im Zweig (die Falle in skipLamps.ts), bei zugewandt verlieren dunkle Figuren die Lampen im Rücken. */
type Way = "aus" | "an" | "falsch" | "naiv" | "zugewandt";
const WAYS: Record<Way, (model: Lighting) => void> = {
  aus: () => undefined,
  an: skipLamps,
  naiv(lighting) { const model = lighting as { start?: unknown }, { start } = model; skipLamps(lighting); model.start = start; },
  zugewandt(lighting) { (lighting as { litFromBehind?: unknown }).litFromBehind = undefined; skipLamps(lighting); },
  falsch(lighting) {
    const model = lighting as unknown as { direct(input: { lightDirection: ReturnType<typeof vec3> }, builder: unknown): void }, direct = model.direct.bind(model);
    model.direct = (input, builder) => { If(normalView.dot(input.lightDirection).greaterThan(0.3), () => { direct(input, builder); }); };
    skipLamps(lighting);
  },
};
class Velvet extends withBakedLight(MeshPhysicalNodeMaterial) { static get type() { return "ProbeVelvet"; } }

/** Vorn Kugeln aus Raummaterial, Vitas Material und Samt, dann mit Blitz, zuletzt die dunklen Figuren. `shadowReads`: Griffe in Schattenkarten im Shader einer Figur */
type Shot = { dark: Uint16Array; flash: Uint16Array; figures: Uint16Array; shadowReads: number };
async function shoot(forceWebGL: boolean, way: Way): Promise<Shot> {
  const renderer = new WebGPURenderer({ forceWebGL }), target = new RenderTarget(SIZE, SIZE, { type: HalfFloatType, count: 2 });
  target.textures[0]!.name = "output"; target.textures[1]!.name = "normal";
  await renderer.init();
  renderer.shadowMap.enabled = true;
  renderer.setMRT(mrt({ output, normal: vec4(normalView, 1) })); // mehrere Ziele wie im Spiel
  const scene = new Scene(), camera = new PerspectiveCamera(45, 1, 0.1, 50);
  camera.position.set(0, 2.4, 5); camera.lookAt(0, 0.4, 0);
  const dress = <M extends NodeMaterial & { limitLamps(m: Lighting): void }>(m: M, metal: number): M => {
    Object.assign(m, { colorNode: vec3(0.7, 0.5, 0.3), roughnessNode: float(0.45), metalnessNode: float(metal), limitLamps: WAYS[way] });
    return m;
  };
  const velvet = dress(new Velvet(), 0); velvet.sheen = 1; velvet.sheenColor = new Color(0.8, 0.2, 0.3); velvet.sheenRoughness = 0.4;
  const floor = new Mesh(new PlaneGeometry(7, 7), dress(new RoomMaterial(), 0)), ball = new SphereGeometry(0.6, 48, 32);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);
  const balls = [dress(new RoomMaterial(), 0.6), dress(new FigureMaterial(), 0), velvet].map((m, i) => {
    const o = new Mesh(ball, m);
    o.position.set((i - 1) * 1.5, 0.75, 0); o.castShadow = o.receiveShadow = true;
    scene.add(o);
    return o;
  });
  // 1 normal mit Schatten, 2 abgewandt: von unten, trifft nur die Bäuche der Kugeln, 3 Reichweite endet mitten im Bild,
  // 4 schmaler Kegel, 5 ein Blitz mit Stärke 0.
  const main = new SpotLight(0xffd0a0, 60, 0, 0.7, 0.4), below = new DirectionalLight(0x6080ff, 1.5), near = new PointLight(0x80ff90, 6, 1.6), cone = new SpotLight(0xff70c0, 30, 9, 0.2, 0.3), flash = new PointLight(0xffb765, 0, 5, 2);
  main.position.set(2.5, 4.5, 2); main.castShadow = true; main.shadow.mapSize.set(512, 512);
  below.position.set(0.5, -3, 1); near.position.set(-1.6, 1.4, 1); cone.position.set(0, 4, 2.5); cone.target.position.set(1.2, 0, 0.8); flash.position.set(0, 2, 1.5);
  scene.add(main, main.target, below, near, cone, cone.target, flash, new HemisphereLight(0x404060, 0x201008, 1));
  const read = async () => {
    for (let i = 0; i < 2; i++) { nextFrame(renderer); renderer.setRenderTarget(target); renderer.render(scene, camera); }
    return await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE) as Uint16Array;
  };
  const dark = (await read()).slice();
  flash.intensity = 16; // wie im Spiel: Die Lampe ist schon da, nur ihre Stärke steigt
  const lit = (await read()).slice();
  // Dunkle Figuren: eine Kugel je Stufe, die Kamera auf ihrer Höhe. `rear` strahlt von hinten auf sie, mit Schatten wie die
  // Lampen im Spiel: Den rechnet der Shader erst im Zweig, ein Wert daraus wäre außerhalb falsch.
  flash.intensity = 0; below.intensity = 0.2; main.intensity = 20; balls.forEach((o) => { o.visible = false; });
  NIGHT_ON.value = 1; setNightLook(looks.stages, looks.wave);
  const rear = new SpotLight(0xffa060, 90, 0, 0.6, 0.4);
  rear.position.set(0, 3, -5); rear.castShadow = true; rear.shadow.mapSize.set(512, 512);
  scene.add(rear, rear.target);
  for (const known of [0, 1, 2]) {
    const o = new Mesh(ball, dress(Object.assign(new RoomMaterial(), { nightAo: float(1) }), 0));
    o.position.set((known - 1) * 1.5, 0.75, 0); o.castShadow = o.receiveShadow = true;
    o.userData.figure = { known, soul: new Color(0xffb040), eyes: [0.1, -0.1].map((x) => new Vector3(o.position.x + x, 1, 0.6)), height: 1.2 };
    scene.add(o);
  }
  camera.position.set(0, 0.9, 5); camera.lookAt(0, 0.75, 0);
  const figures = (await read()).slice();
  // Fragt jemand außerhalb des Zweigs nach der Lichtfarbe, rechnet three den Schatten dort noch einmal. Das Bild bliebe gleich.
  const { fragmentShader } = await renderer.debug.getShaderAsync(scene, camera, scene.children.at(-1) as Mesh);
  const shadowReads = (fragmentShader as string).match(/textureSampleCompare\w*\(|texture\( \w+, vec3\(/g)?.length ?? 0;
  NIGHT_ON.value = 0;
  renderer.dispose();
  return { dark, flash: lit, figures, shadowReads };
}

/** `share`: Anteil der Farbwerte, die sich unterscheiden. `steps`: um wie viele Stufen der halben Genauigkeit höchstens. */
type Apart = { count: number; share: number; steps: number };
const compare = (a: Uint16Array, b: Uint16Array): Apart => {
  let count = 0, steps = 0;
  a.forEach((v, i) => { const d = Math.abs(v - b[i]!); if (d) count++; steps = Math.max(steps, d); });
  return { count, share: count / a.length, steps };
};

export async function compareLamps(forceWebGL: boolean): Promise<Record<"dark" | "flash" | "figures" | "lightens" | "wrong" | "naive" | "facing", Apart> & { shadowReads: number[] }> {
  const plain = await shoot(forceWebGL, "aus"), skipped = await shoot(forceWebGL, "an"), wrong = await shoot(forceWebGL, "falsch"), naive = await shoot(forceWebGL, "naiv"), facing = await shoot(forceWebGL, "zugewandt");
  return { dark: compare(plain.dark, skipped.dark), flash: compare(plain.flash, skipped.flash), figures: compare(plain.figures, skipped.figures), lightens: compare(skipped.dark, skipped.flash), wrong: compare(plain.dark, wrong.dark), naive: compare(plain.dark, naive.dark), facing: compare(plain.figures, facing.figures), shadowReads: [plain.shadowReads, skipped.shadowReads] };
}
