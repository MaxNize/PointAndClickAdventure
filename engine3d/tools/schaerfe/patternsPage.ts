// Läuft im Browser: zeichnet Farbe und Relief jedes Rezepts auf eine Wand, von nah bis fern (FOOTPRINTS), und
// misst je Richtung, wie stark sich Nachbarn in jeder Größe unterscheiden (pattern.ts).
import { BufferAttribute, HalfFloatType, Mesh, MeshBasicNodeMaterial, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, WebGPURenderer, type MeshStandardNodeMaterial } from "three/webgpu";
import { normalView, vec3, vec4 } from "three/tsl";
import { createLibrary } from "../../src/materials/library.ts";
import { prepareNoise } from "../../src/materials/noise.ts";
import type { V3 } from "../../src/materials/surface.ts";
import { MATERIAL_NAMES } from "../../src/materials/names.ts";
import { contrasts, FOOTPRINTS, SKIP } from "./pattern.ts";

const SIZE = 512;
/** Streiflicht von schräg oben, damit auch das Relief zählt. */
const LIGHT = [0.45, 0.55, 0.7];

export async function measurePatterns(): Promise<Record<string, { x: number[]; y: number[] }[]>> {
  const renderer = new WebGPURenderer(), library = createLibrary(), scene = new Scene(), target = new RenderTarget(SIZE, SIZE, { type: HalfFloatType });
  await renderer.init();
  prepareNoise(renderer);
  const walls = FOOTPRINTS.map((mm) => {
    const meters = (SIZE * mm) / 1000, plane = new PlaneGeometry(meters, meters), uv = plane.getAttribute("uv") as BufferAttribute, paint = new Uint8Array(uv.count * 4), half = meters / 2, camera = new OrthographicCamera(-half, half, half, -half, 0.1, 10);
    for (let i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * meters + 0.03, uv.getY(i) * meters + 0.03); paint.set([240, 20, 30, 128], i * 4); } // frei, wenig abgenutzt, wenig schmutzig, neutral
    plane.setAttribute("color", new BufferAttribute(paint, 4, true));
    camera.position.z = 2;
    return { plane, camera };
  }), mesh = new Mesh(walls[0]!.plane);
  scene.add(mesh);
  renderer.setRenderTarget(target);
  const out: Record<string, { x: number[]; y: number[] }[]> = {};
  for (const name of MATERIAL_NAMES) {
    if (SKIP.test(name)) continue;
    const m = library.get(name) as MeshStandardNodeMaterial, flat = new MeshBasicNodeMaterial();
    const light = (m.colorNode as unknown as V3).dot(vec3(0.2126, 0.7152, 0.0722)).mul(((m.normalNode ?? normalView) as unknown as V3).dot(vec3(...(LIGHT as [number, number, number]))).max(0));
    flat.colorNode = vec4(vec3(light), 1);
    mesh.material = flat;
    out[name] = [];
    for (const { plane, camera } of walls) {
      mesh.geometry = plane;
      renderer.render(scene, camera);
      const data = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE) as Uint16Array, row = Math.round(data.length / SIZE), values = new Float32Array(SIZE * SIZE);
      const decode = (h: number) => { const e = (h >> 10) & 31, f = h & 1023; return e ? 2 ** (e - 15) * (1 + f / 1024) : (2 ** -14 * f) / 1024; };
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) values[y * SIZE + x] = decode(data[y * row + x * 4]!);
      out[name].push({ x: contrasts(values, SIZE, "x"), y: contrasts(values, SIZE, "y") });
    }
  }
  renderer.dispose();
  return out;
}
