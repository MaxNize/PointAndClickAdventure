// Lädt GLB aus assets-out und findet Knoten über ihren vollen Namen. GLTFLoader entfernt `:` aus `Object3D.name`, der
// Voller Name (`part:rad`) steht in `userData.name`. Fehlt eine GLB, liefert der Aufrufer den Graukasten.
import type { AnimationClip, Group, Material, Mesh, Object3D, Skeleton, SkinnedMesh } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createFetchFile, type FetchFile } from "./fetchFile.ts";
import { paintedUnder, showVersions } from "./paintedVersions.ts";
import { timed } from "./steps.ts";

export type LoadedAsset = { root: Group; node(name: string): Object3D | undefined; clips: AnimationClip[] };

/** Woher ein Netz stammt: Nummer von Knoten und Teilnetz in der GLB. Daran erkennt es sein gebackenes Licht (render/baked). */
export type MeshSource = { node: number; prim: number };

/** Schreibt die Herkunft nach `userData.source`. Instanzen kennt der Lader nur über ihren Knoten, da zählt die Reihenfolge. */
export function markSources(root: Object3D, associations: ReadonlyMap<unknown, { nodes?: number; primitives?: number } | undefined>): void {
  root.traverse((o) => {
    const own = associations.get(o);
    if (own?.nodes === undefined) return;
    const node = own.nodes, mark = (mesh: Object3D, prim: number) => { if ((mesh as Mesh).isMesh) mesh.userData.source = { node, prim } satisfies MeshSource; };
    if ((o as Mesh).isMesh) return mark(o, own.primitives ?? 0);
    o.children.filter((c) => associations.get(c)?.nodes === undefined).forEach((c, i) => mark(c, associations.get(c)?.primitives ?? i));
  });
}

export const fullName = (o: Object3D): string => (o.userData.name as string | undefined) ?? o.name;

/** Suche nach vollem Namen. Kommt einer doppelt vor, gilt der erste. */
export function indexNodes(root: Object3D): (name: string) => Object3D | undefined {
  const index = new Map<string, Object3D>();
  root.traverse((o) => { const name = fullName(o); if (name && !index.has(name)) index.set(name, o); });
  return (name) => index.get(name);
}

/**
 * Der Exporter schreibt je Netz ein Skelett, und `clone` gibt jedem ein eigenes. Netze mit denselben Gelenken und derselben
 * Bindung teilen sich hier eins: Vita hat 17 Netze, ihre 87 Matrizen gehen so einmal je Bild zur Grafikkarte statt 17-mal.
 */
export function shareSkeletons(root: Object3D): void {
  const kept: Skeleton[] = [];
  root.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const { bones, boneInverses } = mesh.skeleton, same = kept.find((s) => s.bones.length === bones.length && s.bones.every((b, i) => b === bones[i] && s.boneInverses[i].equals(boneInverses[i])));
    if (same) mesh.skeleton = same; else kept.push(mesh.skeleton);
  });
}

/**
 * Zweites Exemplar für einen anderen Raum: eigene Knoten, eigenes Skelett, gemeinsame Netze. Materialien ohne `mat:` werden
 * kopiert, weil jeder Raum sein eigenes Licht hat. `mat:` ersetzt ohnehin die Bibliothek des Raums.
 */
export function copyAsset({ root, clips }: LoadedAsset): LoadedAsset {
  const copy = clone(root) as Group, own = new Map<Material, Material>();
  shareSkeletons(copy);
  const mine = (m: Material) => { if (m.name.startsWith("mat:")) return m; let c = own.get(m); if (!c) own.set(m, (c = m.clone())); return c; };
  copy.traverse((o) => { const mesh = o as Mesh; if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(mine) : mine(mesh.material); });
  return { root: copy, node: indexNodes(copy), clips };
}

/** `turn`: Das Lesen hält das Bild bis zu 40 ms an, im laufenden Spiel wartet es auf eine Gelegenheit. */
export async function loadGlb(url: string, { get = createFetchFile(), turn }: { get?: FetchFile; turn?: () => Promise<void> } = {}): Promise<LoadedAsset> {
  const bytes = await get(url);
  await turn?.();
  const { scene, animations, parser } = await timed(`Datei ${url}: lesen`, () => new GLTFLoader().parseAsync(bytes, ""));
  markSources(scene, parser.associations as ReadonlyMap<unknown, { nodes?: number; primitives?: number }>);
  shareSkeletons(scene);
  showVersions(paintedUnder(scene)); // Bis der Raum die geltende Farbwelt nennt, und überall, wo es keine gibt (Betrachter)
  scene.userData.asset = url.slice(url.lastIndexOf("/") + 1).replace(/\.glb$/, ""); // für die Zählung der Dreiecke (render/countTriangles.ts), geht mit in jede Kopie
  return { root: scene, node: indexNodes(scene), clips: animations };
}

/**
 * Lädt jedes gebaute Asset aus `ids`. Was nicht gebaut ist oder nicht lädt, fehlt im Ergebnis, dann springt der
 * Graukasten ein, je Asset einzeln. Ein kaputtes Asset steht als Fehler in der Konsole, damit Bilder und Tests rot werden.
 */
export async function loadBuilt(ids: Iterable<string>, built: readonly string[], load = loadGlb): Promise<Map<string, LoadedAsset>> {
  const out = new Map<string, LoadedAsset>();
  await Promise.all([...new Set(ids)].filter((id) => built.includes(id)).map(async (id) => {
    try { out.set(id, await load(`/${id}.glb`)); } catch (e) { console.error(`asset.load-failed: ${id}.glb lädt nicht, der Graukasten bleibt stehen: ${String(e)}`); }
  }));
  return out;
}
