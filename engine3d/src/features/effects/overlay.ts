// Eigener Durchgang für leuchtende und halbdurchsichtige Teilchen. Er liegt über dem fertigen Bild statt im Hauptpass,
// weil dort jedes Material auch Normale und Bewegung schreibt: Rauch würde die Umgebungsverdeckung dahinter verfälschen,
// und die Kantenglättung zöge schnelle Funken als Geister nach. Gezeichnet wird erst nach dem Hauptpass, damit
// die Tiefe der Szene zum Bild passt (`addOverlay` in pipeline.ts).
import { Color, HalfFloatType, RenderTarget, Scene, Vector2, type Mesh, type Node, type Object3D, type PerspectiveCamera, type WebGPURenderer } from "three/webgpu";
import { screenUV, texture, uniform, vec4 } from "three/tsl";
import type { PipelineHooks } from "../../render/pipeline.ts";
import type { Portions } from "../../world/context.ts";
import { deeper } from "../../world/warmPass.ts";
import { only } from "../../world/warmup.ts";

export type GlowPass = {
  scene: Scene;
  /** Meldet das nächste Bild an. Gezeichnet wird, wenn `busy`, sonst bleibt es leer und kostet nur das Mischen. */
  prepare(busy: boolean, exposure: number): void;
  size: Vector2;
  /** Übersetzt im Hintergrund, womit ein Raum hier zeichnet, je `next` ein Netz. Beim ersten Zeichnen hielte jedes neue Programm das Bild an. */
  compile(root: Object3D): Portions;
  dispose(): void;
};

export function createGlowPass({ renderer, camera, pipeline, scale }: { renderer: WebGPURenderer; camera: PerspectiveCamera; pipeline: PipelineHooks; /** Innenauflösung im Verhältnis zur Ausgabe */ scale: () => number }): GlowPass {
  const target = new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, generateMipmaps: false });
  target.texture.name = "effekte";
  const exposure = uniform(1), image = texture(target.texture, screenUV);
  // Die Bildkette mischt mit Alpha. Reines Licht hat Alpha 0, der winzige Rest macht es trotzdem addierbar.
  const cover = image.a.max(0.001);
  const scene = new Scene();
  scene.name = "Effekte"; // eigene Zeile in der Messung
  const size = new Vector2(), old = new Color();
  let empty = false, busy = false;
  const draw = () => {
    renderer.getDrawingBufferSize(size).multiplyScalar(scale()).ceil();
    if (target.width !== size.x || target.height !== size.y) { target.setSize(size.x, size.y); empty = false; }
    if (!busy && empty) return;
    const before = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(old as never);
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    if (busy) renderer.render(scene, camera); else renderer.clear();
    renderer.setRenderTarget(before);
    renderer.setClearColor(old, alpha);
    empty = !busy;
  };
  const remove = pipeline.addOverlay(vec4(image.rgb.div(cover).mul(exposure), cover) as unknown as Node<"vec4">, { draw });
  pipeline.setFloorEffects(() => ({ scene, busy }));
  return {
    scene, size,
    prepare(now, amount) { busy = now; exposure.value = amount; },
    compile(root) {
      const left: Mesh[] = [];
      root.traverse((o) => { if ((o as Mesh).isMesh) left.push(o as Mesh); });
      return {
        next() {
          const mesh = left.shift(), before = renderer.getRenderTarget(), { depth } = renderer;
          if (!mesh) return false;
          renderer.setRenderTarget(target);
          // three nimmt beim Übersetzen die Tiefe des Bildschirms an, dieses Ziel hat keine. Mit ihr entstünde das falsche Programm.
          renderer.depth = target.depthBuffer;
          // Ziel und Sichtbarkeit liest three sofort. Auf das Ergebnis wartet niemand: `next` darf auch in einem Zug laufen, und bis es da ist, lässt three das Netz aus. Scheitert es, übersetzt das erste Bild.
          // Rück- und Vorderseite sind zwei Stücke, dazwischen macht three gern eine Pause. Die Angaben zum Ziel liest es für das zweite neu:
          // Nur auf der Ebene, auf der auch gezeichnet wird, stehen dort noch die der Effekte. Sonst entstünde ein Programm, das niemand benutzt.
          try { deeper(renderer, () => only(scene, [mesh], () => renderer.compileAsync(scene, camera))).catch(() => {}); } finally { renderer.setRenderTarget(before); renderer.depth = depth; }
          return left.length > 0;
        },
      };
    },
    dispose() { pipeline.setFloorEffects(undefined); remove(); target.dispose(); },
  };
}
