// Prüfseite für tools/check/steps/schattenkarte.mjs: Steht in der Karte aus Ruhekarte und Bewegtem (src/render/shadowCache.ts)
// dieselbe Tiefe wie nach einem vollen Durchgang? Kleine Szene ohne Lampen, die Tiefe wird Punkt für Punkt zurückgelesen.
import { BoxGeometry, DepthTexture, DoubleSide, FloatType, LessEqualCompare, LinearFilter, Matrix4, Mesh, MeshBasicNodeMaterial, NearestFilter, OrthographicCamera, PlaneGeometry, QuadMesh, RenderTarget, Scene, SphereGeometry, Vector3, WebGPURenderer } from "three/webgpu";
import { texture, uv, vec4 } from "three/tsl";
import { createShadowCache, withoutShadowCache, type ShadowJob, type ShadowStep } from "../src/render/shadowCache.ts";

const SIZE = 512;
/** `apart`: größter Abstand der Tiefe (0 bis 1), `stale`: Gegenprobe, Abstand zum Bild davor */
export type CacheCheck = { what: string; step: ShadowStep; apart: number; stale: number };

const depthMap = (size: number) => { const map = new RenderTarget(size, size, { count: 0 }), depth = new DepthTexture(size, size); depth.compareFunction = LessEqualCompare; depth.minFilter = depth.magFilter = LinearFilter; map.depthTexture = depth; return map; };

const readers = new WeakMap<WebGPURenderer, Map<string, { plain: DepthTexture; target: RenderTarget; quad: QuadMesh }>>();
/**
 * Liest die Tiefe einer Schattenkarte als Zahlen zurück. Karten mit Vergleich lassen sich so nicht lesen, eine Kopie ohne ihn
 * schon. Ziel und Kopie bleiben bestehen: Gibt man sie frei, bindet three mit WebGL2 bei der nächsten Kopie ein gelöschtes Ziel.
 */
export async function readDepth(renderer: WebGPURenderer, map: RenderTarget): Promise<Float32Array> {
  const { width, height } = map, before = renderer.getRenderTarget(), own = readers.get(renderer) ?? new Map<string, { plain: DepthTexture; target: RenderTarget; quad: QuadMesh }>(), key = `${width}x${height}`;
  readers.set(renderer, own);
  let r = own.get(key);
  if (!r) {
    const plain = new DepthTexture(width, height, map.depthTexture!.type), material = new MeshBasicNodeMaterial();
    plain.minFilter = plain.magFilter = NearestFilter;
    material.fragmentNode = vec4(texture(plain, uv()).r, 0, 0, 1);
    own.set(key, (r = { plain, target: new RenderTarget(width, height, { type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter }), quad: new QuadMesh(material) }));
  }
  renderer.copyTextureToTexture(map.depthTexture!, r.plain);
  renderer.setRenderTarget(r.target); r.quad.render(renderer); renderer.setRenderTarget(before);
  const all = await renderer.readRenderTargetPixelsAsync(r.target, 0, 0, width, height) as Float32Array, depth = new Float32Array(width * height);
  for (let i = 0; i < depth.length; i++) depth[i] = all[i * 4]!;
  return depth;
}
/** Größter Abstand und Anteil der Punkte, die überhaupt anders sind */
export function depthApart(a: Float32Array, b: Float32Array): { most: number; share: number } {
  let most = 0, other = 0;
  for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i]! - b[i]!); if (d > 0) other++; most = Math.max(most, d); }
  return { most, share: other / a.length };
}

async function start(forceWebGL: boolean) {
  const renderer = new WebGPURenderer({ forceWebGL });
  await renderer.init();
  const scene = new Scene(), material = new MeshBasicNodeMaterial({ side: DoubleSide }), eye = new OrthographicCamera(-4, 4, 4, -4, 0.5, 20);
  const put = (mesh: Mesh, ...at: [number, number, number]) => { mesh.position.set(...at); mesh.castShadow = true; scene.add(mesh); return mesh; };
  put(new Mesh(new PlaneGeometry(9, 9), material), 0, 0, 0).rotation.x = -Math.PI / 2;
  const table = put(new Mesh(new BoxGeometry(1.4, 1, 1), material), -1.5, 0.5, 0), ball = put(new Mesh(new SphereGeometry(0.6, 32, 24), material), 1.2, 0.8, 0.4);
  eye.coordinateSystem = renderer.coordinateSystem; eye.position.set(3, 7, 4); eye.lookAt(new Vector3());
  let frameId = 0;
  const job = (map: RenderTarget): ShadowJob => {
    scene.updateMatrixWorld(); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
    return { renderer, scene, eye, map, matrix: new Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse), frameId: ++frameId };
  };
  const draw = (map: RenderTarget, run: (j: ShadowJob) => ShadowStep | void) => { renderer.setRenderTarget(map); const step = run(job(map)); renderer.setRenderTarget(null); return step as ShadowStep; };
  return { renderer, scene, eye, table, ball, draw };
}

export async function compareShadowCache(forceWebGL: boolean): Promise<CacheCheck[]> {
  const { renderer, scene, eye, table, ball, draw } = await start(forceWebGL), cached = depthMap(SIZE), full = depthMap(SIZE), cache = createShadowCache(), out: CacheCheck[] = [];
  let before: Float32Array | undefined;
  const check = async (what: string) => {
    const step = draw(cached, cache.draw), got = await readDepth(renderer, cached);
    draw(full, ({ scene: s, eye: e }) => { renderer.render(s, e); });
    const wanted = await readDepth(renderer, full);
    out.push({ what, step, apart: depthApart(got, wanted).most, stale: before ? depthApart(before, wanted).most : 1 });
    before = wanted;
  };
  await check("erstes Bild");
  ball.position.x += 0.3; await check("Kugel rollt los");
  ball.position.x += 0.3; await check("Kugel rollt");
  await check("alles steht");
  table.visible = false; await check("Tisch weg");
  eye.position.x -= 2; await check("Lampe woanders");
  eye.position.x -= 2; await check("Lampe dreht weiter");
  await check("Lampe steht");
  ball.visible = false;
  draw(cached, (j) => withoutShadowCache(() => cache.draw(j)));
  ball.visible = true; await check("nach dem Aufwärmen");
  renderer.dispose(); scene.clear();
  return out;
}

/** Zeit je Kopie in ms: `copies` Kopien hin und her zwischen zwei Karten gegen dasselbe Bild ohne. Kleinster Wert und Median aus `rounds` Runden: Fremde Last macht Runden nur länger. */
export async function timeCopies(size: number, copies = 20, rounds = 30): Promise<{ least: number; median: number }> {
  const { renderer, draw } = await start(false), a = depthMap(size), b = depthMap(size), { device } = renderer.backend as unknown as { device: GPUDevice };
  const round = async (count: number) => {
    const at = performance.now();
    draw(a, ({ scene, eye }) => { renderer.render(scene, eye); });
    for (let i = 0; i < count; i++) renderer.copyTextureToTexture(i % 2 ? b.depthTexture! : a.depthTexture!, i % 2 ? a.depthTexture! : b.depthTexture!);
    await device.queue.onSubmittedWorkDone();
    return performance.now() - at;
  };
  await round(copies);
  const none: number[] = [], some: number[] = [];
  for (let i = 0; i < rounds; i++) { none.push(await round(0)); some.push(await round(copies)); }
  for (const v of [none, some]) v.sort((x, y) => x - y);
  renderer.dispose();
  return { least: (some[0]! - none[0]!) / copies, median: (some[rounds >> 1]! - none[rounds >> 1]!) / copies };
}
