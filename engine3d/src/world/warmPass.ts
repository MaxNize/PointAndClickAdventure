// Übersetzen und Zeichnen im Hauptpass der Bildkette, ohne dass ein Bild erscheint (warmup.ts). Greift in Interna von three
// 0.188 ein: Der Hauptpass läuft im Spiel eine Ebene tiefer (in `pipeline.render`), und three trennt danach seine Schlüssel.
import type { PassNode, WebGPURenderer } from "three/webgpu";
import { withoutShadowCache } from "../render/shadowCache.ts";

type Inner = PassNode & { _previousTextures: object; updateBefore(frame: { renderer: WebGPURenderer }): void };

/** `scenePass`: der Hauptpass (`pipeline.scenePass`), jedes Mal neu gefragt, weil er beim Umbau der Bildkette wechseln kann */
export function warmPass(renderer: WebGPURenderer, scenePass: () => PassNode) {
  const pass = () => scenePass() as Inner;
  const deeper = <T>(run: () => T): T => {
    const inner = renderer as unknown as { _callDepth: number };
    inner._callDepth++;
    try { return run(); } finally { inner._callDepth--; }
  };
  return {
    /** Übersetzt im Hintergrund, was jetzt sichtbar ist. Später Ausgeblendetes gehört noch dazu. */
    compile: () => deeper(() => pass().compileAsync(renderer)),
    /** Zeichnet in das Ziel des Hauptpasses, samt Schatten. Das nächste Bild überschreibt es. */
    draw() {
      const p = pass(), before = p._previousTextures;
      // Sonst hielte die Kantenglättung dieses Bild für das vorige.
      p._previousTextures = {};
      // Schatten zeichnet three je Kamera nur einmal pro Bild (ShadowBaseNode.js, `needsRefresh`). Hier war das Spielbild schon
      // dran, ohne neue Bildnummer fehlten also die Schattenprogramme und das Bild stockte beim ersten Auftritt.
      (renderer as unknown as { _nodes: { nodeFrame: { frameId: number } } })._nodes.nodeFrame.frameId++;
      // Im Bild liegt nur eine Portion der Netze. Was hier in einer Schattenkarte steht, darf niemand für den ganzen Raum halten.
      try { withoutShadowCache(() => deeper(() => p.updateBefore({ renderer }))); } finally { p._previousTextures = before; }
    },
  };
}
