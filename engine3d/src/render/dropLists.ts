// three merkt sich je Kamera, was es zuletzt gezeichnet hat, auch für die Schattenkameras der Lampen. Die Liste einer Lampe,
// deren Raum gegangen ist, wird nie wieder gefüllt und hielte ihn samt Geometrie fest. Greift in Interna von three 0.188 ein.
import type { WebGPURenderer } from "three/webgpu";

/** Nach `stage.remove` aufrufen, außerhalb eines Bildes. Das nächste Bild legt die Listen neu an. */
export function dropRenderLists(renderer: WebGPURenderer): void {
  (renderer as unknown as { _renderLists?: { dispose(): void } })._renderLists?.dispose();
}
