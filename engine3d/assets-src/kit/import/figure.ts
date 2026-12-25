// Eine gelieferte Figur als Asset. `assets-src/<id>/index.ts` besteht nur aus dieser Zeile:
//   export default await importedFigure("<id>");
// Eigene Clips und Teile kommen über `extend` dazu.
// Anleitung: docs/figuren-import.md.
import { defineAsset, type AssetDef } from "../index.ts";
import { assemble } from "./assemble.ts";
import { addAnchors, bindFigure, type OwnAnchor } from "./bind.ts";
import { readAdopted, type Changes, type Delivery } from "./delivery.ts";
import { extended, type Extend } from "./extend.ts";
import { searchGait, type Gait } from "./gaitSearch.ts";
import { occlusion } from "./occlusion.ts";
import { liftProps, type Lift } from "./props.ts";
import { fail, readFigure, type Source, type SourcePart } from "./read.ts";
import { netsOf, roleOf, type ImportedNet, type Role } from "./roles.ts";
import { withUv } from "./uv.ts";

/** Ohne diese Gelenke kann das Spiel eine Figur nicht führen. Augen und Mittelfinger tragen die Anker (bind.ts). Vertrag: docs/vertrag/figur.md. */
export const NEEDED = ["root", "hips", "head", "eye_l", "eye_r", "jaw", ...["shoulder", "upperarm", "forearm", "hand", "middle_%_0", "thigh", "shin", "foot", "toe"].flatMap((n) => ["l", "r"].map((s) => (n.includes("%") ? n.replace("%", s) : `${n}_${s}`)))];

function checkSkeleton({ bones, inverses, root }: Source, { figure }: Delivery): void {
  const names = new Set(bones.map((b) => b.name)), chains = (figure.chains as { name: string }[] | undefined) ?? [];
  const lost = [...NEEDED.filter((n) => !names.has(n)), ...chains.map((c) => `${c.name}_0_0`).filter((n) => !names.has(n))];
  if (lost.length) fail("figure.skin-mismatch", `es fehlen die Gelenke ${lost.join(", ")}`);
  root.updateWorldMatrix(true, true);
  // Anker und UV rechnen in der Ruhehaltung. Sie muss deshalb die Bindehaltung sein, in Metern.
  bones.forEach((b, i) => {
    const off = Math.max(...b.matrixWorld.clone().multiply(inverses[i]).elements.map((v, k) => Math.abs(v - (k % 5 ? 0 : 1))));
    if (off > 1e-4) fail("figure.skin-mismatch", `Gelenk ${b.name} steht in Ruhe nicht in der Bindehaltung`);
  });
}

export function rolesOf(source: Pick<Source, "parts">, { materials }: Pick<Delivery, "materials">, { parts }: Changes): Map<string, Role> {
  const unused = Object.keys(parts).filter((name) => !source.parts.has(name)), extra = Object.keys(materials).filter((name) => !source.parts.has(name));
  if (unused.length) fail("figure.override-unused", `anpassung.json nennt ${unused.join(", ")}, das gibt es in der Quelle nicht`);
  if (extra.length) fail("figure.role-unknown", `materialien.json nennt ${extra.join(", ")}, das gibt es in der GLB nicht`);
  return new Map([...source.parts.keys()].map((name) => [name, roleOf(name, materials[name], parts[name])]));
}

const isHair = (r: Role | undefined) => r?.material === "figur-haar";
const whole = (part: SourcePart) => ({ part, keep: Uint32Array.from({ length: part.position.length / 3 }, (_, i) => i), index: part.index });

function sizeOf(source: Source): [number, number, number] {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const { position } of source.parts.values()) position.forEach((v, i) => { low[i % 3] = Math.min(low[i % 3], v); high[i % 3] = Math.max(high[i % 3], v); });
  return high.map((v, k) => v - low[k]) as [number, number, number];
}

export type Imported = { source: Source; /** Dieselbe Figur ohne die eigenen Clips und Teile aus `extend` */ delivered: Source; nets: ImportedNet[]; delivery: Delivery; changes: Changes; /** Fehlt, wenn die Figur nicht geht */ gait?: Gait; /** Angehobene Requisiten */ lifts: Lift[]; /** Eigene Anker aus `extend` */ anchors: readonly OwnAnchor[] };

/** Gang mit stehenden Füßen, alle anderen Clips bleiben die der Lieferung. */
function plantFeet(source: Source, { gait }: Changes): { source: Source; gait?: Gait } {
  if (!source.clips.some((c) => c.name === "walk")) return { source };
  const found = searchGait(source, gait?.timing);
  return { source: { ...source, clips: source.clips.map((c) => (c.name === "walk" ? found.clip : c)) }, gait: found };
}

/** Lesen, prüfen, Rollen verteilen, Füße setzen. Baut noch nichts. */
export async function planFigure(delivery: Delivery, changes: Changes, extend?: Extend): Promise<Imported> {
  const read = await readFigure(delivery.glb);
  checkSkeleton(read, delivery);
  const { source: planted, gait } = plantFeet(read, changes), { source: lifted, lifts } = liftProps(planted, changes), { source, materials, anchors } = extended(lifted, extend, delivery.materials);
  const nets = netsOf(rolesOf(source, { materials: { ...delivery.materials, ...materials } }, changes));
  return { source, delivered: lifted, gait, lifts, nets, delivery, changes, anchors };
}

/** Die Figur, wie sie ohne `extend` wäre: Daraus kommen die Kerndaten und der Vergleich mit der alten Lieferung. */
export const asDelivered = (plan: Imported): Imported => ({ ...plan, source: plan.delivered });

export function defineFigure({ source, nets, delivery, anchors }: Imported): AssetDef {
  const roles = new Map(nets.flatMap((net) => net.parts.map((name) => [name, net as Role]))), height = delivery.figure.height as number;
  return defineAsset({
    id: delivery.id,
    // Maß und Dreiecke der Quelle: Kommt beim Bau etwas anderes heraus, ist unterwegs etwas verloren gegangen
    budget: { triangles: [...source.parts.values()].reduce((s, p) => s + p.index.length / 3, 0), size: sizeOf(source), tolerance: 0.002 },
    build(kit) {
      kit.ambient(false); // steht schon in A
      const parts = new Map([...source.parts].map(([name, part]) => [name, withUv(part, isHair(roles.get(name)) ? "hair" : "cloth")]));
      const shade = occlusion({ parts }, new Set([...roles].filter(([, r]) => r.unshaded).map(([name]) => name)));
      const figure = bindFigure(kit, source, nets.map((net) => ({ net: { ...net, ...(net.unshaded ? { castShadow: false } : {}) }, geometry: assemble(net, net.parts.map((name) => whole(parts.get(name)!)), shade) })));
      addAnchors(kit, source.bones, height + 0.08, anchors);
      return figure;
    },
    clips: () => source.clips,
  });
}

export async function importedFigure(id: string, { extend }: { extend?: Extend } = {}): Promise<AssetDef> {
  const { delivery, changes } = readAdopted(id, new URL(`../../${id}/`, import.meta.url));
  return defineFigure(await planFigure(delivery, changes, extend));
}
