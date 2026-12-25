// Hält fertige Programme fest, auch wenn gerade kein Raum sie benutzt: three wirft sonst jedes weg, sobald das letzte Netz
// damit verschwindet, und der nächste Raum auf demselben Platz (src/world/seats.ts) übersetzte alles neu. Greift in Interna
// von three 0.188 ein: `usedTimes` zählt die Nutzer, der Halter zählt als einer mit.
//
// Programme hält er alle. Sie hängen nur am Text des Shaders, davon gibt es begrenzt viele. Den Aufbau davor (Knoten,
// Bindungen) hält er nur für Materialien der Plätze: Ein Aufbau hält seine Texturen fest, bei allem anderen wäre das ein Leck.
import type { Material, WebGPURenderer } from "three/webgpu";
import { isKept } from "../materials/kept.ts";

type Counted = { usedTimes: number };
type Pipeline = Counted & { vertexProgram?: Counted; fragmentProgram?: Counted };
/** Ein Netz in einem Durchgang. Im Schattendurchgang trägt es das Material der Lampe, sein eigenes steht dann in `_sourceMaterial`. */
type Drawn = { material: Material; _sourceMaterial: Material | null; pipeline?: Pipeline | null };
type Nodes = {
  has(drawn: Drawn): boolean; get(drawn: Drawn): { nodeBuilderState?: Counted };
  nodeBuilderCache: Map<unknown, Counted>; getForRenderCacheKey(drawn: Drawn): unknown; getCustomProgramCacheKey(material: Material, scene: object): string;
};
type Inner = { _pipelines?: { caches?: Map<unknown, Pipeline> }; _objects?: { _renderObjects?: Set<Drawn> }; _nodes?: Partial<Nodes> };
/** `look`: Schlüssel des Materials beim Merken. Bekommt der Platz andere Lampen, ändert er sich und der Aufbau ist wertlos. */
type Build = { key: unknown; material: Material; look: string };

export type ProgramKeeper = {
  /** Hält alles, was jetzt fertig ist. Aufrufen, bevor ein Raum geht (src/world/roomExit.ts). Gibt zurück, wie viele Programme neu dazukamen. */
  keep(): number;
  /**
   * Gibt alle gehaltenen Aufbauten her, die Programme bleiben. Nach einem Grafikwechsel mit neuem Durchgang aufrufen, sobald der alte
   * freigegeben ist: Die Materialien sind dann dieselben, `keep` erkennt die alten Aufbauten also nicht als wertlos.
   */
  clear(): void;
  /** Gehaltene Programme */
  readonly count: number;
  /** Gehaltene Aufbauten */
  readonly builds: number;
};

/** Zählt three die Nutzer noch so? Sonst rechnete der Halter mit `NaN` und three gäbe nie wieder etwas frei. */
const counts = (all: readonly Counted[]) => all.every((c) => typeof c.usedTimes === "number");

function innerOf(renderer: WebGPURenderer): { pipelines: Map<unknown, Pipeline>; drawn: Set<Drawn>; nodes: Nodes } | undefined {
  const { _pipelines, _objects, _nodes } = renderer as unknown as Inner, pipelines = _pipelines?.caches, drawn = _objects?._renderObjects;
  const known = pipelines instanceof Map && drawn instanceof Set && _nodes?.nodeBuilderCache instanceof Map && typeof _nodes.getForRenderCacheKey === "function" && typeof _nodes.getCustomProgramCacheKey === "function";
  return known ? { pipelines, drawn, nodes: _nodes as Nodes } : undefined;
}

/** Erst nach `renderer.init()` anlegen. Kennt der Halter die Interna nicht wieder, hält er nichts: Räume stocken dann beim Wiederkommen, sonst geht alles. `only`: hält nur, was mit diesem Material gezeichnet ist, und auch dessen Aufbauten. */
export function createProgramKeeper(renderer: WebGPURenderer, only?: Material): ProgramKeeper {
  const programs = new Set<Pipeline>(), builds = new Map<Counted, Build>();
  let told = false;
  const changed = () => { if (!told) console.error("render.keep-off: three hat sein Inneres geändert, Programme freigegebener Räume bleiben nicht stehen (src/render/keepPrograms.ts)"); told = true; };
  if (!innerOf(renderer)) changed();
  const holdPrograms = (pipelines: Iterable<Pipeline>) => {
    const before = programs.size;
    for (const p of pipelines) {
      // Rechenprogramme hängen an ihrem Knoten, nicht am Text: Ein neuer Raum bräuchte trotzdem neue.
      if (programs.has(p) || !p.vertexProgram || !p.fragmentProgram) continue;
      const users = [p, p.vertexProgram, p.fragmentProgram];
      if (!counts(users)) { changed(); continue; }
      for (const counted of users) counted.usedTimes++;
      programs.add(p);
    }
    return programs.size - before;
  };
  const dropBuilds = (nodes: Nodes, worthless: (build: Build) => boolean) => {
    for (const [state, build] of builds) {
      if (!worthless(build)) continue;
      builds.delete(state);
      if (--state.usedTimes === 0) nodes.nodeBuilderCache.delete(build.key);
    }
  };
  const holdBuilds = (drawn: Set<Drawn>, nodes: Nodes) => {
    for (const d of drawn) {
      const material = d._sourceMaterial ?? d.material, state = (only ? material === only : isKept(material)) && nodes.has(d) ? nodes.get(d).nodeBuilderState : undefined;
      if (!state || builds.has(state)) continue;
      const key = nodes.getForRenderCacheKey(d);
      // Manche Aufbauten gelten nur für ein Netz, die legt three gar nicht erst ab.
      if (nodes.nodeBuilderCache.get(key) !== state) continue;
      if (!counts([state])) { changed(); continue; }
      state.usedTimes++;
      builds.set(state, { key, material, look: nodes.getCustomProgramCacheKey(material, {}) });
    }
  };
  return {
    keep() {
      const inner = innerOf(renderer);
      if (!inner) return 0;
      dropBuilds(inner.nodes, ({ material, look }) => inner.nodes.getCustomProgramCacheKey(material, {}) !== look);
      holdBuilds(inner.drawn, inner.nodes);
      return holdPrograms(only ? [...inner.drawn].flatMap((d) => (d.material === only && d.pipeline ? [d.pipeline] : [])) : inner.pipelines.values());
    },
    clear() {
      const inner = innerOf(renderer);
      if (inner) dropBuilds(inner.nodes, () => true);
    },
    get count() { return programs.size; },
    get builds() { return builds.size; },
  };
}
