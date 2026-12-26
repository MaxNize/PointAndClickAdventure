// Schnittstelle des Kits. Beschreibung: docs/assets-bauen.md
import type { AnimationClip, BufferGeometry, Group, InstancedMesh, Mesh, Object3D } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { AoOptions } from "./ao.ts";
import type * as geom from "./geom.ts";
import type * as hardware from "./hardware.ts";
import type { csg } from "./manifold.ts";
import type * as outline from "./outline.ts";
import type * as paint from "./paint.ts";
import type { refine } from "./refine.ts";
import type { Axis, merge, place, Placement, V2, V3 } from "./solid.ts";
import type { text7 } from "./text7.ts";

export type AssetDef = {
  /** Gleich dem Ordnernamen. */
  id: string;
  /** Größe in Metern [x, y, z], Vorgabe der Toleranz 0,05. */
  budget: { triangles: number; size: [number, number, number]; tolerance?: number };
  build(kit: Kit): Object3D | Promise<Object3D>;
  clips?(root: Object3D, kit: Kit): AnimationClip[];
};

export type MeshOptions = { fade?: boolean; castShadow?: boolean };
export type MarkerKind = "emit" | "light" | "anchor";
export type GearSpec = { teeth: number; module: number; width: number; bore: number; spokes?: number; helix?: number };

/** Andockpunkt für Figuren und große Assets, siehe `extend` in index.ts. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- wird von den Erweiterungen gefüllt
export interface KitExtensions {}

export interface KitBase {
  // Aufbau
  rng(seed: string): () => number;
  part(name: string, ...children: Object3D[]): Group;
  /** Fassung eines Teils für eine Farbwelt (docs/vertrag/farbwelten.md). Steht direkt in `part`, je Farbwelt eine. */
  palette(name: string, ...children: Object3D[]): Group;
  pivot(name: string, position: V3, ...children: Object3D[]): Group;
  hotspot(id: string, geometry: BufferGeometry): Mesh;
  marker(kind: MarkerKind, name: string, position: V3, direction?: V3): Object3D;
  mesh(geometry: BufferGeometry, material: MaterialName, options?: MeshOptions): Mesh;
  group(...children: Object3D[]): Group;
  instances(geometry: BufferGeometry, material: MaterialName, places: readonly Placement[], options?: MeshOptions): InstancedMesh;
  // Formen
  gear(spec: GearSpec): BufferGeometry;
  bevelBox: typeof geom.bevelBox; lathe: typeof geom.lathe; extrude: typeof geom.extrude; tube: typeof geom.tube; deform: typeof geom.deform;
  text7: typeof text7; csg: typeof csg;
  rivets: typeof hardware.rivets; head: typeof hardware.head; chain: typeof hardware.chain; chainLinks: typeof hardware.chainLinks; spring: typeof hardware.spring;
  /** Brett: Kasten mit eigener Maserung und leicht eigener Helligkeit. Faser entlang der längsten Seite. */
  board(w: number, h: number, d: number, options?: geom.BoxOptions & { tone?: number }): BufferGeometry;
  // Plätze und Umrisse
  row: typeof hardware.row; ring: typeof hardware.ring; rect: typeof outline.rect; circle: typeof outline.circle; curve: typeof outline.curve; roundCorners: typeof outline.roundCorners;
  // Verarbeiten
  place: typeof place; merge: typeof merge; refine: typeof refine;
  uv(geometry: BufferGeometry, kind: "grain" | "wall", options?: { along?: Axis; offset?: V2 }): BufferGeometry;
  // Malen
  paintWear: typeof paint.paintWear; paint: typeof paint.paint; paintColor: typeof paint.paintColor; noise: typeof paint.noise;
  paintAO(geometry: BufferGeometry, options?: AoOptions): BufferGeometry;
  /** Einstellungen der Verdeckung, die beim Export für das ganze Asset gerechnet wird. `false` schaltet sie ab. */
  ambient(options: AoOptions | false): void;
}

export type Kit = KitBase & KitExtensions;
export type KitExtension = (kit: Kit) => Partial<Kit>;
