// Bühne für Figuren im Betrachter: das Licht der Werkstatt, die Hülle der Stilprobe und ein fester Standplatz.
// Benutzt von scenes/{figur,bogen,gang,aufloesung}.ts.
import { Color, PMREMGenerator, PerspectiveCamera, Scene, Vector3, type DirectionalLight, type LightsNode, type WebGPURenderer } from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { WERKSTATT } from "./workshopLight.ts";
import { createRoomRig } from "../features/light/rig.ts";
import { createLibrary, type Library } from "../materials/library.ts";
import { applyFabricLook } from "../world/fabricLook.ts";
import { setNightLook } from "../materials/night.ts";
import { createPipeline, type Pipeline } from "../render/pipeline.ts";
import { QUALITY, type QualityName } from "../render/quality.ts";
import { createRenderer, setOutputSize } from "../render/renderer.ts";
import { nightLookSchema, type NightLook } from "../world/nightLook.ts";
import { readNightLook } from "../world/worldFiles.ts";
import { loadAsset } from "./asset.ts";

/** Standplatz der Figur und Höhe des Bildes */
export const PLACE = new Vector3(5.82, 0, 1.35), TOP = 1.98;

export type FigureStage = {
  scene: Scene; camera: PerspectiveCamera; library: Library; night: NightLook; /** Lampen, die auf Figuren scheinen */ figureLights: LightsNode; renderer: WebGPURenderer; info: Awaited<ReturnType<typeof createRenderer>>["info"]; output: [number, number];
  /** Erst aufrufen, wenn alle Figuren in der Szene stehen. */ openPipeline(): Pipeline;
};

function pictureOf({ controls }: Pipeline): void {
  const p = WERKSTATT.picture;
  controls.exposure.value = p.exposure; controls.bloomStrength.value = p.bloom; controls.godrayStrength.value = p.godrays; controls.godrayColor.value.set(p.haze); controls.vignette.value = p.vignette; controls.aoStrength.value = p.occlusion;
}

export async function createFigureStage({ quality = "hoch", webgl = false }: { quality?: QualityName; webgl?: boolean } = {}): Promise<FigureStage> {
  const night = nightLookSchema.parse(readNightLook()), { renderer, info } = await createRenderer({ canvas: document.getElementById("view") as HTMLCanvasElement, forceWebGL: webgl });
  const scene = new Scene(), rig = createRoomRig(WERKSTATT, QUALITY[quality].sunShadow.size), figureLights = lightsNode(rig.figures) as unknown as LightsNode;
  scene.background = new Color(0x120b10);
  for (const l of new Set([...rig.room, ...rig.figures])) scene.add(l, ...("target" in l ? [l.target as never] : []));
  applyFabricLook(); setNightLook(night.stages, night.wave);
  const hull = await loadAsset("stilprobe", createLibrary({ lights: lightsNode([...rig.room]) }));
  scene.add(hull.root);
  scene.updateMatrixWorld(true);
  scene.environment = new PMREMGenerator(renderer).fromScene(scene, 0, 0.05, 40, { size: 256, position: new Vector3(...WERKSTATT.environment.from) }).texture;
  scene.environmentIntensity = WERKSTATT.environment.intensity;
  const camera = new PerspectiveCamera(22, 1, 0.05, 60), canvas = renderer.domElement, output: [number, number] = [canvas.clientWidth, canvas.clientHeight];
  setOutputSize(renderer, ...output); camera.aspect = output[0] / output[1]; camera.updateProjectionMatrix();
  camera.position.set(PLACE.x + 0.5, 1.45, PLACE.z + 5.2); camera.lookAt(PLACE.x, TOP / 2 - 0.02, PLACE.z);
  return {
    scene, camera, library: createLibrary({ lights: figureLights }), night, figureLights, renderer, info, output,
    openPipeline() { const pipeline = createPipeline({ renderer, scene, camera, quality: QUALITY[quality], sun: rig.sun as DirectionalLight }); pictureOf(pipeline); return pipeline; },
  };
}
