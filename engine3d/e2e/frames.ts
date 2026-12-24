// Gemeinsames der Prüfseiten für den Hauptpass (velocity.ts, lamps.ts).
import type { WebGPURenderer } from "three/webgpu";

/** three schreibt Matrizen und Schatten höchstens einmal je Bildnummer fort, und die zählt sonst nur requestAnimationFrame hoch. */
export const nextFrame = (renderer: WebGPURenderer): void => (renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update();
