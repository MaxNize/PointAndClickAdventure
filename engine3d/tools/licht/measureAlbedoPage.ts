// Läuft im Browser: zeichnet Farbe und Metall jedes Rezepts ohne Licht auf eine 2 m große Wand und mittelt.
import { BufferAttribute, HalfFloatType, Mesh, MeshBasicNodeMaterial, OrthographicCamera, PlaneGeometry, RenderTarget, Scene, WebGPURenderer, type MeshStandardNodeMaterial } from "three/webgpu";
import { vec3 } from "three/tsl";
import { createLibrary } from "../../src/materials/library.ts";
import { MATERIAL_NAMES } from "../../src/materials/names.ts";
import { prepareNoise } from "../../src/materials/noise.ts";
import { PASSES } from "./albedo.ts";

const METERS = 2;
export type Measured = Record<string, { color: number[]; metal: number }>;

/** `SIZE`: Bildpunkte je Kante. Der Mittelwert darf nicht davon abhängen, das prüft tools/check/steps/farbtabelle.mjs. */
export async function measureAlbedo(SIZE = 128): Promise<Measured> {
  const renderer = new WebGPURenderer(), library = createLibrary(), scene = new Scene(), target = new RenderTarget(SIZE, SIZE, { type: HalfFloatType });
  await renderer.init();
  prepareNoise(renderer); // sonst sind die Verkleinerungsstufen des Rauschens leer und lesen sich als 0, Holz wird bis 43 % zu dunkel
  const plane = new PlaneGeometry(METERS, METERS), uv = plane.getAttribute("uv") as BufferAttribute, paint = new Uint8Array(uv.count * 4);
  for (let i = 0; i < uv.count; i++) { uv.setXY(i, uv.getX(i) * METERS, uv.getY(i) * METERS); paint.set([240, 20, 30, 128], i * 4); } // frei, wenig abgenutzt, wenig schmutzig, neutral
  plane.setAttribute("color", new BufferAttribute(paint, 4, true));
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10), mesh = new Mesh(plane);
  camera.position.z = 2;
  scene.add(mesh);
  renderer.setRenderTarget(target);
  const mean = async (node: MeshBasicNodeMaterial["colorNode"]) => {
    const flat = new MeshBasicNodeMaterial();
    flat.colorNode = node;
    mesh.material = flat;
    renderer.render(scene, camera);
    const data = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE) as Uint16Array, sum = [0, 0, 0], row = Math.round(data.length / SIZE);
    const half = (h: number) => { const e = (h >> 10) & 31, m = h & 1023; return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : (2 ** -14 * m) / 1024); };
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) for (let c = 0; c < 3; c++) sum[c]! += half(data[y * row + x * 4 + c]!);
    return sum.map((v) => +(v / SIZE ** 2).toFixed(4));
  };
  const out: Measured = {};
  for (const name of MATERIAL_NAMES) {
    if (PASSES.test(name)) continue;
    const m = library.get(name) as MeshStandardNodeMaterial;
    out[name] = { color: await mean(m.colorNode as MeshBasicNodeMaterial["colorNode"]), metal: m.metalnessNode ? (await mean(vec3(m.metalnessNode as never) as never))[0]! : 0 };
  }
  renderer.dispose();
  return out;
}
