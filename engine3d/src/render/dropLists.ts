// three merkt sich je Kamera, was es zuletzt gezeichnet hat, auch für die Schattenkameras der Lampen. Die Liste einer Lampe,
// deren Raum gegangen ist, wird nie wieder gefüllt und hielte ihn samt Geometrie fest. Ebenso merkt sich jeder gehaltene Aufbau
// (keepPrograms.ts) das Netz, für das er zuletzt Werte geholt hat: Eine Figur, die ihr Material als letzte trug, bliebe samt
// Skelett liegen. Greift in Interna von three 0.188 ein.
import type { WebGPURenderer } from "three/webgpu";

/** Nach `stage.remove` aufrufen, außerhalb eines Bildes. Das nächste Bild legt die Listen neu an. */
export function dropRenderLists(renderer: WebGPURenderer): void {
  (renderer as unknown as { _renderLists?: { dispose(): void } })._renderLists?.dispose();
}

/** `object`: fest angegebenes Ziel. Ohne eines gilt `reference`, three setzt es vor jedem Lesen neu. */
type Reader = { object?: unknown; reference?: unknown };
type Build = { updateNodes?: Reader[]; updateBeforeNodes?: Reader[]; updateAfterNodes?: Reader[] };

/** Nach `stage.remove` aufrufen, außerhalb eines Bildes: Kein Aufbau hält noch das Netz fest, das er zuletzt gelesen hat. */
export function dropLastRead(renderer: WebGPURenderer): void {
  const builds = (renderer as unknown as { _nodes?: { nodeBuilderCache?: Map<unknown, Build> } })._nodes?.nodeBuilderCache;
  const readers = [...(builds?.values() ?? [])].flatMap((b) => [b.updateNodes, b.updateBeforeNodes, b.updateAfterNodes].flatMap((list) => list ?? []));
  for (const node of readers) if (node.reference && node.object === null) node.reference = null;
}
