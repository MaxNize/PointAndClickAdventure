// Was mehreren Räumen gehört, vor allem Türen. Es steht, solange einer seiner Räume steht, und geht mit dem letzten.
import { Group, type Object3D } from "three/webgpu";
import type { ContentIndex } from "@engine/core/content/load.ts";
import { copyAsset, type LoadedAsset } from "./assets.ts";
import { doorBetween } from "./doors.ts";
import { freeTree } from "./freeRoom.ts";
import { furnish, noFurnishings, pour, type Furnishings } from "./furnish.ts";
import { buildGreyDoor, DOOR_LEAF, DOOR_VEIL } from "./greyAsset.ts";
import { buildSharedGrey } from "./greyRoom.ts";
import { assetPose, sharedAssets } from "./roomFrame.ts";
import type { DoorDef, Room3D } from "./schema.ts";
import type { Seat } from "./seats.ts";

type Standing = Furnishings & { asset: LoadedAsset; rooms: Set<string>; door?: { node: Object3D | undefined; def: DoorDef; rest: number } };
export type Between = {
  readonly root: Group;
  has(asset: string): boolean;
  /** Stellt ein gemeinsames Asset für `world` hin, falls es noch nicht steht. */
  enter(world: Room3D, asset: string, assets: ReadonlyMap<string, LoadedAsset>): LoadedAsset | undefined;
  leave(room: string): void;
  /** Platz des gemeinsamen Assets, zu dem ein Netz gehört */
  seatOf(mesh: Object3D): Seat | undefined;
  /** Türen in der Wand eines Raums, der nicht zu sehen ist, verschwinden mit ihm. */
  show(rooms: readonly string[]): void;
  setDoor(asset: string, open: number): void;
  all(): Iterable<Furnishings>;
};

export function createBetween(content: ContentIndex, worlds: ReadonlyMap<string, Room3D>, seats: { shared: Seat; doors: Seat }): Between {
  const shared = new Set(sharedAssets(worlds.values())), standing = new Map<string, Standing>(), root = new Group();
  const doors = new Map<string, DoorDef>([...worlds.values()].flatMap((w) => Object.values(w.doors).map((d) => [d.asset, d] as const)));
  const seatFor = (id: string) => (doors.has(id) ? seats.doors : seats.shared), uses = (room: string, id: string) => worlds.get(room)!.assets.some((a) => a.id === id);
  /** Graukasten einer Tür. Ihre Klickkörper heißen wie die Ausgänge der beiden Räume, die Schrift nennt das Ziel hinter ihr. */
  const greyDoor = (id: string, def: DoorDef) => {
    const hotspotOf = (room: string) => Object.entries(worlds.get(room)!.doors).find(([, d]) => d.asset === id)![0], [a, b] = [...worlds.keys()].filter((w) => uses(w, id));
    const { front, back } = doorBetween(worlds, a!, b!)!;
    return buildGreyDoor(seats.doors.kit, { front: hotspotOf(front), back: hotspotOf(back), leaf: def.leaf, open: def.open ?? false, label: content.rooms.get(front)!.def.hotspots![hotspotOf(front)]!.name });
  };
  const leafOf = (id: string, asset: LoadedAsset, def: DoorDef) => {
    const name = def.open ? DOOR_VEIL : DOOR_LEAF, node = asset.node(name);
    if (!node) console.error(`stage.door-missing: „${name}“ fehlt im Asset „${id}“, die Tür öffnet sich nicht`);
    return { node, def, rest: node?.rotation.y ?? 0 };
  };
  /** Meldet sich an, bevor es einrichtet: Scheitert das, räumt `leave` auch das halb Fertige weg. Hingestellt wird eine Kopie: Kommt der zweite Raum erst, wenn der erste schon wieder ging, braucht er das Asset, wie es geladen wurde. */
  const build = (world: Room3D, id: string, loaded: LoadedAsset | undefined): Standing | undefined => {
    const def = doors.get(id), built = loaded && copyAsset(loaded), asset = built ?? (def ? greyDoor(id, def) : buildSharedGrey(seats.shared.kit, worlds.values(), id));
    if (!asset) return undefined;
    const { position, rotationY } = assetPose(world.frame, world.assets.find((a) => a.id === id)!), made: Standing = { ...noFurnishings(), asset, rooms: new Set([world.id]), ...(def && { door: leafOf(id, asset, def) }) };
    asset.root.position.copy(position); asset.root.rotation.y = rotationY;
    asset.root.visible = false; // bis `show`
    root.add(asset.root);
    standing.set(id, made);
    if (built) pour(asset, worlds.values(), made);
    furnish(asset, seatFor(id), made);
    return made;
  };
  return {
    root, has: (id) => shared.has(id), all: () => standing.values(),
    enter(world, id, assets) {
      const s = standing.get(id) ?? build(world, id, assets.get(id));
      if (!s) return undefined;
      s.rooms.add(world.id);
      return s.asset;
    },
    leave(room) {
      for (const [id, s] of standing) {
        if (!s.rooms.delete(room) || s.rooms.size) continue;
        standing.delete(id);
        seatFor(id).forget(s.asset.root);
        freeTree(s.asset.root, s.held);
      }
    },
    seatOf(mesh) {
      for (const [id, { asset }] of standing) for (let o: Object3D | null = mesh; o; o = o.parent) if (o === asset.root) return seatFor(id);
      return undefined;
    },
    show(rooms) { for (const [id, { asset }] of standing) asset.root.visible = rooms.some((r) => uses(r, id)); },
    setDoor(id, open) {
      const door = standing.get(id)?.door;
      if (!door?.node) return;
      if (door.def.open) door.node.visible = open < 0.5;
      else door.node.rotation.y = door.rest + ((door.def.leaf * Math.PI) / 180) * open;
    },
  };
}
