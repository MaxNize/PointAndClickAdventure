// Was ein Programm von three liest, einmal je Aufbau festgestellt: Welche Werte hängen am Netz, welche am Material, welche gelten für
// alle? Steht ein Wert darunter, dessen Herkunft wir nicht kennen, ruhen seine Netze nie. Liest Interna von three 0.188:
// nodes/core/NodeFrame.js (`updateNode`) und renderers/common/Bindings.js (`_update`).
import type { Material, Texture } from "three/webgpu";
import { materialEnvIntensity, materialEnvRotation, modelNormalMatrix, modelWorldMatrixInverse, velocity } from "three/tsl";
import { meshKeys } from "../materials/meshValue.ts";

export type AnyNode = object & {
  type?: string; name?: string; scope?: string; property?: string; isMaterialReferenceNode?: boolean; isUniformGroup?: boolean; material?: Material | null; object?: object | null; node?: AnyNode | null; uniformNode?: AnyNode; value?: unknown;
  getUpdateType(): string; getUpdateBeforeType(): string; updateReference(frame: unknown): unknown; update(frame: unknown): void;
};
export type Binding = {
  name?: string; groupNode: { shared: boolean }; isNodeUniformsGroup?: boolean; isUniformsGroup?: boolean; isSampler?: boolean; textureNode?: AnyNode; texture?: Texture; version?: number; generation?: unknown;
  buffer?: Float32Array; uniforms: readonly { nodeUniform: { name: string; node: AnyNode } }[];
};
export type BindGroup = { bindings: readonly Binding[] };
/** `NodeBuilderState` von three */
export type Build = { bindings: readonly BindGroup[]; updateNodes: readonly AnyNode[]; updateBeforeNodes: readonly AnyNode[]; updateAfterNodes: readonly AnyNode[] };

const OBJECT = "object", NONE = "none";
/** Folgen allein aus der Weltmatrix, und die vergleicht calmMeshes.ts. `viewPosition` und `radius` gehören nicht dazu. */
const FROM_MATRIX = new Set(["worldMatrix", "position", "scale", "direction"]);

export type Reads = { /** Gehören je Netz, der Vergleich für alle lässt sie aus */ own: Set<AnyNode>; keys: Set<string>; properties: Set<string>; /** Liest Stärke und Drehung der Umgebung von Szene und Material */ environment: boolean; blocked?: string };

/**
 * Liest dieses Uniform etwas vom Netz, das gerade gezeichnet wird? three schreibt auch Werte je Netz fort, die nur an einer Textur
 * hängen (`textureMatrix`, `_flipYUniform`). Ein Probelauf mit einem Stand, der jeden Zugriff meldet, zeigt es.
 */
function readsFrame(node: AnyNode): boolean {
  let read = false;
  try { node.update(new Proxy({}, { get() { read = true; return undefined; } })); } catch { return true; }
  return read;
}

type Sort = (node: AnyNode, reads: Reads) => boolean;
const isOne = (node: AnyNode, ...known: unknown[]) => known.includes(node);
/** Was three je Netz fortschreibt, nach Herkunft. Jeder Eintrag sagt, ob er den Knoten kennt, und trägt ein, was er liest. */
const SORTS: readonly Sort[] = [
  (node, reads) => { const keys = meshKeys(node); if (keys) { reads.own.add(node); for (const k of keys) reads.keys.add(k); } return keys !== undefined; },
  // Gruppen tragen selbst keinen Wert.
  (node) => node.isUniformGroup === true,
  // Bezug auf ein festes Objekt, etwa den Schatten einer Lampe: für alle Netze derselbe Wert.
  (node) => node.type === "ReferenceNode" && Boolean(node.object),
  (node, reads) => isOne(node, modelNormalMatrix, modelWorldMatrixInverse) && Boolean(reads.own.add(node)),
  (node, reads) => isOne(node, materialEnvIntensity, materialEnvRotation) && Boolean(reads.own.add(node)) && (reads.environment = true),
  (node, reads) => isOne(node, velocity) && Boolean(reads.own.add((velocity as unknown as { previousModelWorldMatrix: AnyNode }).previousModelWorldMatrix)),
  (node, reads) => node.type === "ModelNode" && FROM_MATRIX.has(node.scope ?? "") && Boolean(reads.own.add(node.uniformNode!)),
  (node, reads) => Boolean(node.isMaterialReferenceNode && !node.material && node.node && reads.own.add(node.node) && reads.properties.add(node.property!)),
  (node) => node.type === "UniformNode" && !readsFrame(node),
];

/** Name eines Knotens für Meldungen */
export const nameOf = (n: AnyNode) => `${n.type ?? "?"} ${n.name || n.property || n.scope || ""}`.trim();

/** Bindungen, die je Netz eine eigene Fassung haben */
export const ownBindings = (build: Build): Binding[] => build.bindings.flatMap((g) => g.bindings).filter((b) => !b.groupNode.shared);

/** Warum dürfen Netze mit diesem Knoten nie ruhen? `undefined`: Sie dürfen. */
function objection(node: AnyNode, reads: Reads, frame: unknown): string | undefined {
  const type = node.getUpdateType();
  if (type === OBJECT) return SORTS.some((sort) => sort(node, reads)) ? undefined : `je Netz: ${nameOf(node)}`;
  // Hängt der Wert an einem Bezug (Material, Netz), rechnet ihn three je Bezug, nicht je Bild.
  return type !== NONE && node.type !== "TextureNode" && node.updateReference(frame) !== node ? `mit Bezug: ${nameOf(node)}` : undefined;
}

const isKnownBinding = (b: Binding) => Boolean(b.isNodeUniformsGroup || b.isUniformsGroup || (b.isSampler && b.textureNode));

export function readBuild(build: Build, frame: unknown): Reads {
  const reads: Reads = { own: new Set(), keys: new Set(), properties: new Set(), environment: false }, before = build.updateBeforeNodes.find((n) => n.getUpdateBeforeType() === OBJECT), strange = ownBindings(build).find((b) => !isKnownBinding(b));
  const why = [...build.updateNodes.map((n) => objection(n, reads, frame)), before && `vorher je Netz: ${nameOf(before)}`, build.updateAfterNodes.length ? "danach" : undefined, strange && `Puffer: ${strange.name ?? "?"}`].find((w) => w !== undefined);
  return why === undefined ? reads : { ...reads, blocked: why };
}
