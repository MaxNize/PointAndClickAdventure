// Übersetzen und Zeichnen im Hauptpass der Bildkette, ohne dass ein Bild erscheint (warmup.ts). Greift in Interna von three
// 0.188 ein: Der Hauptpass läuft im Spiel eine Ebene tiefer (in `pipeline.render`), und three trennt danach seine Schlüssel.
import { RendererUtils, Vector2, type Camera, type Mesh, type PassNode, type Scene, type WebGPURenderer } from "three/webgpu";
import { whileHeld } from "../render/holdTargets.ts";
import { withoutShadowCache } from "../render/shadowCache.ts";

type Inner = PassNode & {
  scene: Scene; camera: Camera; contextNode: object | null; _mrt: Parameters<WebGPURenderer["setMRT"]>[0];
  _setupRenderTarget(r: WebGPURenderer): void; _getContextNode(r: WebGPURenderer): WebGPURenderer["contextNode"];
  _previousTextures: object; updateBefore(frame: { renderer: WebGPURenderer }): void;
};
/** Die Typen kennen die Fassungen mit Szene nicht. */
const { saveRendererAndSceneState: save, restoreRendererAndSceneState: restore } = RendererUtils as unknown as { saveRendererAndSceneState(r: object, s: Scene): object; restoreRendererAndSceneState(r: object, s: Scene, state: object): void };
/** Womit three gerade zeichnet (Renderer.js, `_renderScene`) */
const RUNNING = ["_callDepth", "_currentRenderContext", "_currentRenderObjectFunction", "_handleObjectFunction", "_currentRenderBundle"] as const;

/**
 * Merkt sich, was three beim Zeichnen umstellt, und gibt den Rückweg. Wirft ein Netz oder ein Schatten, räumt three nicht auf: Das
 * Spiel zeichnete danach in das Ziel des Aufwärmens, mit dem Schattenmaterial und eine Ebene zu tief, also mit lauter neuen Programmen.
 */
function remember(renderer: WebGPURenderer, scene: Scene): () => void {
  const inner = renderer as unknown as Record<(typeof RUNNING)[number], unknown> & { _nodes: { nodeFrame: { renderId: number } } }, { nodeFrame } = inner._nodes;
  const state = save(renderer, scene), { name, matrixWorldAutoUpdate } = scene, { renderId } = nodeFrame, running = Object.fromEntries(RUNNING.map((k) => [k, inner[k]]));
  return () => {
    restore(renderer, scene, state);
    Object.assign(scene, { name, matrixWorldAutoUpdate });
    Object.assign(inner, running);
    nodeFrame.renderId = renderId;
  };
}

/**
 * Führt `run` eine Ebene tiefer aus, als zeichnete gerade die Bildkette. Ziele mit gleichem Format teilen sich in three je Ebene ihre
 * Angaben (`RenderContexts`). Wer eine Ebene zu hoch übersetzt, teilt sie mit der Spiegelaufnahme und nicht mit seinem eigenen Zeichnen.
 */
export function deeper<T>(renderer: WebGPURenderer, run: () => T): T {
  const inner = renderer as unknown as { _callDepth: number };
  inner._callDepth++;
  try { return run(); } finally { inner._callDepth--; }
}

const size = new Vector2();
/**
 * `PassNode.compileAsync` für ein einziges Netz: dasselbe Ziel, aber three geht nicht durch die ganze Szene. Lampen, Hintergrund
 * und Schlüssel kommen weiter aus ihr. Matrizen rechnet es nur ab dem Netz abwärts, die der Eltern müssen also stimmen.
 */
async function compileMesh(pass: Inner, renderer: WebGPURenderer, mesh: Mesh): Promise<void> {
  const target = renderer.getRenderTarget(), mrt = renderer.getMRT(), { contextNode } = renderer;
  let running: Promise<unknown>;
  try {
    pass._setupRenderTarget(renderer);
    renderer.getDrawingBufferSize(size);
    pass.setSize(size.width, size.height);
    renderer.setRenderTarget(pass.renderTarget);
    renderer.setMRT(pass._mrt);
    if (pass.contextNode !== null) renderer.contextNode = pass._getContextNode(renderer);
    running = renderer.compileAsync(mesh, pass.camera, pass.scene);
  } finally {
    renderer.setRenderTarget(target);
    renderer.setMRT(mrt);
    renderer.contextNode = contextNode;
  }
  await running;
}

/** `scenePass`: der Hauptpass (`pipeline.scenePass`), jedes Mal neu gefragt, weil er beim Umbau der Bildkette wechseln kann */
export function warmPass(renderer: WebGPURenderer, scenePass: () => PassNode) {
  const pass = () => scenePass() as Inner, gl = (renderer.backend as { isWebGLBackend?: boolean }).isWebGLBackend ? renderer.getContext() as unknown as WebGL2RenderingContext : undefined;
  const settle = gl && (async () => { gl.getError(); await new Promise(requestAnimationFrame); });
  return {
    /**
     * Nur in WebGL2: wartet, bis alles Gezeichnete fertig ist, und dann ein Bild. ANGLE (Chromium unter Windows) übersetzt vorab nur für
     * ein einzelnes Ziel. Der Hauptpass schreibt in zwei, also übersetzt es beim ersten Zeichnen noch einmal, im Hauptfaden der Grafik.
     * `compileAsync` und `KHR_parallel_shader_compile` merken davon nichts. `finish()` wartet in Chromium nicht, `getError()` schon.
     */
    ...(settle && { settle }),
    /** Vor der Freigabe des Startraums: In WebGL2 wie `settle`, in WebGPU gibt es nichts abzuwarten. */
    async calm() { await settle?.(); },
    /** Übersetzt im Hintergrund, was jetzt sichtbar ist, oder nur `mesh`. Später Ausgeblendetes gehört noch dazu. */
    compile: (mesh?: Mesh) => deeper(renderer, () => { const p = pass(); return mesh ? whileHeld(p, () => compileMesh(p, renderer, mesh)) : p.compileAsync(renderer); }),
    /** Zeichnet in das Ziel des Hauptpasses, samt Schatten. Das nächste Bild überschreibt es. */
    draw() {
      const p = pass(), before = p._previousTextures, back = remember(renderer, p.scene);
      // Sonst hielte die Kantenglättung dieses Bild für das vorige.
      p._previousTextures = {};
      // Schatten zeichnet three je Kamera nur einmal pro Bild (ShadowBaseNode.js, `needsRefresh`). Hier war das Spielbild schon
      // dran, ohne neue Bildnummer fehlten also die Schattenprogramme und das Bild stockte beim ersten Auftritt.
      (renderer as unknown as { _nodes: { nodeFrame: { frameId: number } } })._nodes.nodeFrame.frameId++;
      // Im Bild liegt nur eine Portion der Netze. Was hier in einer Schattenkarte steht, darf niemand für den ganzen Raum halten.
      try { withoutShadowCache(() => deeper(renderer, () => p.updateBefore({ renderer }))); } finally { p._previousTextures = before; back(); }
    },
  };
}
