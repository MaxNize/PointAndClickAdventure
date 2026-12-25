// Warmer Saum um ein Ziel. Nur wenn etwas hervorgehoben ist, entstehen nach dem Hauptpass die Teile des Ziels als flache Maske in
// halber Auflösung (R: sichtbar, G: ganzer Umriss, auch hinter anderem). Die Ausgabe der Bildkette tastet die Maske nur
// im Rechteck des Ziels ab. Es gibt also keinen eigenen Durchgang über das ganze Bild, und ohne Ziel kostet es nichts.
// Das Licht liegt wie die Lichtkante im Artstyle vor allem auf der Oberseite.
import {
  Box3, Color, CustomBlending, DoubleSide, InstancedMesh, LinearFilter, Matrix4, MaxEquation, Mesh, MeshBasicNodeMaterial, NoColorSpace, OneFactor, RenderTarget, RGFormat, Scene, SkinnedMesh,
  UnsignedByteType, Vector2, Vector3, Vector4, type Node, type Object3D, type PerspectiveCamera, type WebGPURenderer,
} from "three/webgpu";
import { cameraFar, cameraNear, color, float, Fn, If, perspectiveDepthToViewZ, positionView, positionWorld, screenUV, step, texture, uniform, vec2, vec3, vec4 } from "three/tsl";
import { createProgramKeeper } from "./keepPrograms.ts";
import type { Pipeline } from "./pipeline.ts";

/** `clip`: Klickkörper. Was außerhalb seines Kastens liegt, gehört nicht zum Ziel, auch wenn es im selben Mesh steckt. */
export type HighlightTarget = { meshes: readonly Mesh[]; clip?: Mesh | undefined };
export type Highlight = {
  /** Ohne Angabe klingt der Saum ab. */
  set(target: HighlightTarget | undefined): void;
  /** Vor der Bildkette aufrufen. Gezeichnet wird die Maske erst in ihr, mit der Tiefe des laufenden Bildes. */
  update(dtSec: number): void;
  /** Stärke 0 bis 1, zum Prüfen */
  readonly strength: number;
  dispose(): void;
};

/** Halbmesser des Saums in Punkten bei 1080 Zeilen */
const RADIUS = 7, FADE_SEC = 0.09, TAPS = 10;
/** Spiel am Klickkörper (m). Liegt eine Fläche genau auf seinem Rand (Tür in der Galerie), entschiede sonst der Rundungsfehler je Bildpunkt. */
const CLIP_SLACK = 0.005;

export function createHighlight({ renderer, camera, pipeline }: { renderer: WebGPURenderer; camera: PerspectiveCamera; pipeline: Pipeline }): Highlight {
  const mask = new RenderTarget(4, 4, { format: RGFormat, type: UnsignedByteType, colorSpace: NoColorSpace, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  const strength = uniform(0), area = uniform(new Vector4()), reach = uniform(new Vector2());
  const clipMatrix = uniform(new Matrix4()), clipMin = uniform(new Vector3()), clipMax = uniform(new Vector3());

  const material = new MeshBasicNodeMaterial({ side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor });
  material.name = "hervorhebung";
  material.outputNode = Fn(() => {
    const p = clipMatrix.mul(vec4(positionWorld, 1)).xyz, inside = step(clipMin, p).mul(step(p, clipMax));
    inside.x.mul(inside.y).mul(inside.z).lessThan(0.5).discard();
    const sceneZ = perspectiveDepthToViewZ(pipeline.sceneDepth.sample(screenUV).r, cameraNear, cameraFar);
    return vec4(step(sceneZ.sub(positionView.z.negate().mul(0.004).add(0.03)), positionView.z), 1, 0, 1);
  })() as unknown as Node<"vec4">;

  const image = texture(mask.texture), read = (uv: Node<"vec2">) => (image.sample(uv) as unknown as { level(l: number): Node<"vec4"> }).level(0).rg;
  const layer = Fn(() => {
    const out = vec4(0).toVar(), uv = screenUV;
    If(strength.greaterThan(0.002).and(uv.x.greaterThan(area.x)).and(uv.y.greaterThan(area.y)).and(uv.x.lessThan(area.z)).and(uv.y.lessThan(area.w)), () => {
      const here = read(uv as Node<"vec2">), outer = float(0).toVar(), inner = float(0).toVar();
      for (const [scale, share] of [[0.45, 0.6], [1, 0.4]] as const) for (let i = 0; i < TAPS; i++) {
        const a = ((i + (scale === 1 ? 0.5 : 0)) / TAPS) * 2 * Math.PI, down = Math.sin(a); // uv.y wächst nach unten
        const there = read(uv.add(reach.mul(vec2(Math.cos(a), down)).mul(scale)) as Node<"vec2">);
        // Liegt das Ziel unter diesem Punkt, ist er ein Stück Oberkante: volles Licht, unten nur ein Rest.
        outer.addAssign(there.x.mul((share / TAPS) * (0.52 + 0.48 * down)));
        inner.addAssign(there.y.oneMinus().mul((share / TAPS) * (0.5 - 0.5 * down)));
      }
      const rim = outer.mul(2.7).clamp(0, 1).pow(1.35).mul(here.y.oneMinus()), lit = inner.mul(2.4).clamp(0, 1).mul(here.x);
      out.assign(vec4(color(0xff9d33).mul(1.35).mul(rim).add(color(0xff9248).mul(1.1).mul(lit)).add(vec3(1, 0.3, 0.1).mul(here.x).mul(0.08)).div(rim.add(lit).add(here.x.mul(0.08)).max(0.001)), rim.mul(0.92).add(lit.mul(0.42)).add(here.x.mul(0.012)).clamp(0, 1).mul(strength)));
    });
    return out;
  })() as unknown as Node<"vec4">;

  const scene = new Scene(), pairs: { from: Mesh; to: Mesh }[] = [];
  let current: HighlightTarget | undefined, clip: Mesh | undefined, wanted = false, due = false;
  const copyOf = (from: Mesh): Mesh => {
    const skinned = from as SkinnedMesh, many = from as InstancedMesh;
    let to: Mesh;
    if (skinned.isSkinnedMesh) { const s = new SkinnedMesh(from.geometry, material); s.bindMode = skinned.bindMode; s.bind(skinned.skeleton, skinned.bindMatrix); to = s; }
    else if (many.isInstancedMesh) { const m = new InstancedMesh(from.geometry, material, many.count); m.instanceMatrix = many.instanceMatrix; to = m; }
    else to = new Mesh(from.geometry, material);
    to.matrixAutoUpdate = to.matrixWorldAutoUpdate = to.frustumCulled = false;
    return to;
  };
  /** Geometrie und Skelett gehören dem Ziel, die Kopie nur dem Saum. Ohne die Meldung behielte three jede Kopie samt Ziel, solange es das Material gibt. Der Halter merkt sich vorher das Programm, sonst stockte das nächste Hervorheben. */
  const keeper = createProgramKeeper(renderer, material);
  const empty = () => { if (pairs.length) keeper.keep(); for (const { to } of pairs) (to as unknown as { dispatchEvent(e: { type: string }): void }).dispatchEvent({ type: "dispose" }); scene.clear(); pairs.length = 0; };
  const same = (a: HighlightTarget, b: HighlightTarget) => a.clip === b.clip && a.meshes.length === b.meshes.length && a.meshes.every((m, i) => m === b.meshes[i]);
  const shown = (o: Object3D | null): boolean => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const box = new Box3(), meshBox = new Box3(), corner = new Vector3(), size = new Vector2(), old = new Color();

  /**
   * Kasten eines Skelettnetzes aus seinen Gelenken. Der Kasten von three gilt für die Haltung beim ersten Mal, erhobene Arme
   * lägen außerhalb. Der Zuschlag deckt Kopf, Haar und Mantel um die Gelenke.
   */
  const bonesBox = ({ skeleton }: SkinnedMesh, out: Box3) => { out.makeEmpty(); for (const b of skeleton.bones) out.expandByPoint(corner.setFromMatrixPosition(b.matrixWorld)); return out.expandByScalar(0.32); };

  /** Rechteck des Ziels im Bild, mit Platz für den Saum. Ragt es hinter die Kamera, gilt das ganze Bild. */
  const frame = () => {
    area.value.set(1, 1, 0, 0);
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(camera.matrixWorldInverse);
      if (corner.z > -camera.near) { area.value.set(0, 0, 1, 1); return; }
      corner.applyMatrix4(camera.projectionMatrix);
      const x = corner.x / 2 + 0.5, y = 0.5 - corner.y / 2, a = area.value;
      a.set(Math.min(a.x, x - reach.value.x), Math.min(a.y, y - reach.value.y), Math.max(a.z, x + reach.value.x), Math.max(a.w, y + reach.value.y));
    }
  };

  const removeOverlay = pipeline.addOverlay(layer, { graded: false, draw() {
    if (!due) return;
    const target = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(old as never);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(mask);
    renderer.render(scene, camera);
    renderer.setRenderTarget(target);
    renderer.setClearColor(old, alpha);
  } });

  return {
    get strength() { return strength.value; },
    set(target) {
      wanted = target !== undefined;
      if (!target || (current && same(current, target))) return;
      current = target;
      clip = target.clip;
      empty();
      for (const from of target.meshes) { const to = copyOf(from); pairs.push({ from, to }); scene.add(to); }
      strength.value = Math.min(strength.value, 0.3); // das alte Ziel verschwindet, das neue wächst heran
    },
    update(dt) {
      due = false;
      if (!wanted && strength.value === 0) return;
      strength.value += ((wanted ? 1 : 0) - strength.value) * (1 - Math.exp(-dt / FADE_SEC));
      if (!wanted && strength.value < 0.01) { strength.value = 0; current = clip = undefined; empty(); return; }
      box.makeEmpty();
      for (const { from, to } of pairs) {
        to.visible = shown(from);
        to.matrixWorld.copy(from.matrixWorld);
        if ((from as SkinnedMesh).isSkinnedMesh) (to as SkinnedMesh).bindMatrixInverse.copy((from as SkinnedMesh).bindMatrixInverse);
        if (to.visible) box.union((from as SkinnedMesh).isSkinnedMesh ? bonesBox(from as SkinnedMesh, meshBox) : meshBox.setFromObject(from));
      }
      if (clip) {
        if (!clip.geometry.boundingBox) clip.geometry.computeBoundingBox();
        const own = clip.geometry.boundingBox!;
        clipMatrix.value.copy(clip.matrixWorld).invert();
        clipMin.value.copy(own.min).subScalar(CLIP_SLACK);
        clipMax.value.copy(own.max).addScalar(CLIP_SLACK);
        box.intersect(meshBox.copy(own).applyMatrix4(clip.matrixWorld));
      } else { clipMatrix.value.identity(); clipMin.value.setScalar(-1e6); clipMax.value.setScalar(1e6); }
      renderer.getDrawingBufferSize(size);
      mask.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2));
      const r = (RADIUS * size.y) / 1080;
      reach.value.set(r / size.x, r / size.y);
      if (box.isEmpty()) { area.value.set(1, 1, 0, 0); return; }
      frame();
      due = true;
    },
    dispose() { removeOverlay(); current = clip = undefined; empty(); keeper.clear(); material.dispose(); mask.dispose(); },
  };
}
