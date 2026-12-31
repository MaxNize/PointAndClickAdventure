// Überspringt ruhende Netze: three rechnet sonst in jedem Bild für jedes Netz alle Werte neu und vergleicht sie mit dem Puffer der
// Grafikkarte, denn sein eigener Wächter (NodeMaterialObserver.js) gibt bei Materialien aus Knoten und bei Bewegungsvektoren
// auf. Hier ersetzt ihn ein Vergleich dessen, wovon die Werte abhängen. Gezeichnet wird jedes Netz weiterhin, mit den Werten
// aus dem Puffer. Greift in Interna von three 0.188 ein: `_nodes.needsRefresh`. Im Zweifel rechnet ein Netz voll.
import { DynamicDrawUsage, type Camera, type InstancedMesh, type Material, type Mesh, type MeshStandardMaterial, type NodeMaterial, type Scene, type SkinnedMesh, type WebGPURenderer } from "three/webgpu";
import { checkDrift } from "./calmCheck.ts";
import { CalmProgram, type TextureStore } from "./calmProgram.ts";
import type { Build } from "./calmReads.ts";
import { CalmState, idOf } from "./calmState.ts";

export const CALM_MODES = ["an", "aus", "pruefen"] as const;
/** `pruefen`: rechnet auch Ruhendes und meldet jeden Wert, der dabei anders herauskommt */
export type CalmMode = (typeof CALM_MODES)[number];

type Attribute = { version?: number; data?: { version: number } };
/** `RenderObject` von three: ein Netz in einem Durchgang */
export type Drawn = {
  object: Mesh; material: Material; _sourceMaterial: Material | null; camera: Camera; scene: Scene; context: object | null; geometry: Mesh["geometry"];
  getNodeBuilderState(): Build; getAttributes(): readonly Attribute[]; getIndex(): Attribute | null; _geometries: { attributes: { disposeVersion: number } };
};
type Frame = { renderId: number; frameId: number };
type Nodes = { nodeFrame: Frame; needsRefresh(drawn: Drawn): number };
export type Inner = { _nodes?: Nodes; _textures?: TextureStore; _bindings?: { updateForRender(drawn: Drawn): void; getForRender(drawn: Drawn): Build["bindings"] } };

/** `RenderObjectRefreshType` von three. `NONE`: nichts fortschreiben, nur zeichnen. `FULL`: alles, auch die Werte je Netz */
const KEEP = 0, ALL = 2;

export type CalmCounter = { skipped: number; full: number; /** Warum Netze voll rechnen, nur in `pruefen` */ readonly why: Map<string, number>; /** Abweichungen, nur in `pruefen` */ readonly drift: Map<string, number> };
const counter: CalmCounter = { skipped: 0, full: 0, why: new Map(), drift: new Map() };
let mode: CalmMode = "an", epoch = 0;

export function setCalm(next: CalmMode): void { mode = next; epoch++; resetCalm(); }
export function resetCalm(): void { counter.skipped = counter.full = 0; counter.why.clear(); counter.drift.clear(); }
export const calmCounter = (): Readonly<CalmCounter> => counter;

/** Netze, deren Werte sich ohne Spuren ändern können */
function restless({ object, material }: Drawn): boolean {
  const { instanceMatrix, instanceColor } = object as unknown as Partial<InstancedMesh>;
  return Boolean((object as SkinnedMesh).isSkinnedMesh || object.morphTargetInfluences?.length || (object as { isQuadMesh?: boolean }).isQuadMesh || (object as { isBatchedMesh?: boolean }).isBatchedMesh
    || (material as NodeMaterial).positionNode || instanceMatrix?.usage === DynamicDrawUsage || instanceColor?.usage === DynamicDrawUsage);
}

type Known = { state: CalmState; program: CalmProgram; restless: boolean; /** Stand der gemeinsamen Werte und der des Materials, mit dem es zuletzt gerechnet hat */ shared: number; own: number };

/** Umgebung, wie sie `materialEnvIntensity` und `materialEnvRotation` von three lesen */
function noteEnvironment(n: CalmState["noted"], { scene, material }: Drawn): void {
  const { envMap, envMapIntensity, envMapRotation } = material as Partial<MeshStandardMaterial>;
  n.put(scene.environment); n.put(scene.environmentNode); n.put(scene.environmentIntensity); n.value(scene.environmentRotation);
  n.put(envMap); n.put(envMapIntensity); n.value(envMapRotation);
}

/** Hat sich an diesem Netz selbst etwas geändert? */
function changed({ state: { noted: n }, program }: Known, drawn: Drawn): boolean {
  const { object, material, geometry, camera, _sourceMaterial } = drawn, index = drawn.getIndex(), { instanceMatrix, count } = object as unknown as Partial<InstancedMesh>;
  n.start();
  n.put(epoch); n.put(camera); n.put(material); n.put(material.version); n.put(_sourceMaterial); n.put(_sourceMaterial?.version);
  n.value(object.matrixWorld);
  n.put(geometry); n.put(geometry.drawRange.start); n.put(geometry.drawRange.count); n.put(drawn._geometries.attributes.disposeVersion);
  n.put(index); n.put(index?.version); n.put(instanceMatrix?.version); n.put(count);
  for (const a of drawn.getAttributes()) { n.put(a); n.put(a.data?.version ?? a.version); }
  for (const key of program.keys) n.value(object.userData[key]);
  if (program.environment) noteEnvironment(n, drawn);
  return n.end();
}

/** Hat sich ein Wert geändert, den sich mehrere Netze teilen? Zählt auch, was geschah, während dieses Netz nicht im Bild war. */
function outdated(k: Known, { material }: Drawn, renderId: number, textures: TextureStore): boolean {
  const shared = k.program.sample(renderId, textures), own = k.program.sampleMaterial(material, renderId), other = k.shared !== shared || k.own !== own;
  k.shared = shared; k.own = own;
  return other;
}

const told = (why: string, { material }: Drawn) => {
  if (mode !== "pruefen") return;
  why = `${why} · ${material.name || material.type}`;
  counter.why.set(why, (counter.why.get(why) ?? 0) + 1);
};

/** Einmal nach `renderer.init()`. Kennt er die Interna nicht wieder, rechnet three alles wie bisher. */
export function skipCalm(renderer: WebGPURenderer): void {
  const { _nodes: nodes, _textures: textures, _bindings: bindings } = renderer as unknown as Inner;
  if (typeof nodes?.needsRefresh !== "function" || typeof textures?.has !== "function" || typeof bindings?.updateForRender !== "function") {
    console.error("render.calm-off: three hat sein Inneres geändert, ruhende Netze rechnen in jedem Bild voll (src/render/calmMeshes.ts)");
    return;
  }
  const plain = nodes.needsRefresh.bind(nodes), programs = new WeakMap<Build, CalmProgram>(), known = new WeakMap<Drawn, Known>(), check = checkDrift(bindings, counter.drift);

  const know = (drawn: Drawn): Known => {
    const build = drawn.getNodeBuilderState();
    let k = known.get(drawn), program = programs.get(build);
    if (!program) programs.set(build, (program = new CalmProgram(build, nodes.nodeFrame)));
    if (!k || k.program !== program) known.set(drawn, (k = { state: new CalmState(), program, restless: restless(drawn), shared: -1, own: -1 }));
    return k;
  };

  /** Warum rechnet das Netz voll? `undefined`: Es ruht. */
  const reason = (drawn: Drawn): string | undefined => {
    const k = know(drawn), { program, state } = k, { renderId, frameId } = nodes.nodeFrame;
    if (program.blocked) return program.blocked;
    if (k.restless || drawn.material.transparent) { state.forget(); return "bewegt"; }
    // Das erste Netz je Programm und Durchgang schreibt fort, was für alle gilt: Kamera, Lampen, Schatten, vorige Projektion.
    const calm = state.rest(changed(k, drawn), frameId);
    if (program.renderId !== renderId || program.context !== idOf(drawn.context)) {
      program.renderId = renderId; program.context = idOf(drawn.context);
      k.shared = -1; // Verglichen wird erst nach ihm, sein Stand ist also unbekannt.
      return "erstes";
    }
    if (outdated(k, drawn, renderId, textures)) return `gemeinsam: ${program.because}`;
    return calm ? undefined : "geändert";
  };

  const decide = (drawn: Drawn): number => {
    const full = plain(drawn);
    if (mode === "aus" || full === KEEP) return full;
    const why = reason(drawn);
    if (why !== undefined) { counter.full++; told(why, drawn); return full; }
    counter.skipped++;
    if (mode !== "pruefen") return KEEP;
    check.expectSame(drawn);
    return full;
  };

  // `compileAsync` schreibt die Werte eines Netzes, ohne vorher zu fragen. Danach steht im Puffer etwas anderes, als hier gemerkt ist.
  const asked = new WeakSet<Drawn>(), write = bindings.updateForRender.bind(bindings);
  bindings.updateForRender = (drawn) => { if (!asked.delete(drawn)) known.get(drawn)?.state.forget(); write(drawn); };
  nodes.needsRefresh = (drawn) => { const type = decide(drawn); if (type === ALL) asked.add(drawn); return type; };
}
