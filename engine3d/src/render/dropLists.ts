// three merkt sich je Kamera, was es zuletzt gezeichnet hat, auch für die Schattenkameras der Lampen. Die Liste einer Lampe,
// deren Raum gegangen ist, wird nie wieder gefüllt und hielte ihn samt Geometrie fest. Ebenso merkt sich jeder gehaltene Aufbau
// (keepPrograms.ts) das Netz, für das er zuletzt Werte geholt hat: Eine Figur, die ihr Material als letzte trug, bliebe samt
// Skelett liegen. Greift in Interna von three 0.188 ein.
import type { WebGPURenderer } from "three/webgpu";

const changed = (what: string) => console.error(`render.drop-off: three hat sein Inneres geändert (${what}), gegangene Räume bleiben im Speicher (src/render/dropLists.ts)`);

/** Nach `stage.remove` aufrufen, außerhalb eines Bildes. Das nächste Bild legt die Listen neu an. */
export function dropRenderLists(renderer: WebGPURenderer): void {
  const lists = (renderer as unknown as { _renderLists?: { dispose?(): void } })._renderLists;
  if (typeof lists?.dispose === "function") lists.dispose(); else changed("_renderLists");
}

/** `object`: fest angegebenes Ziel. Ohne eines gilt `reference`, three setzt es vor jedem Lesen neu. */
type Reader = { object?: unknown; reference?: unknown };
type Build = { [list in (typeof LISTS)[number]]?: Reader[] };
const LISTS = ["updateNodes", "updateBeforeNodes", "updateAfterNodes"] as const;

/** Nach `stage.remove` aufrufen, außerhalb eines Bildes: Kein Aufbau hält noch das Netz fest, das er zuletzt gelesen hat. */
export function dropLastRead(renderer: WebGPURenderer): void {
  const builds = (renderer as unknown as { _nodes?: { nodeBuilderCache?: Map<unknown, Build> } })._nodes?.nodeBuilderCache;
  if (!(builds instanceof Map)) { changed("nodeBuilderCache"); return; }
  const lists = [...builds.values()].flatMap((b) => LISTS.map((name) => b[name]));
  if (!lists.every(Array.isArray)) changed(LISTS.join(", "));
  for (const node of lists.flatMap((list) => list ?? [])) if (node.reference && node.object === null) node.reference = null;
}
