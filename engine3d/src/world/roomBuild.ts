// Baut einen Raum auf seinem Platz auf und nimmt ihn wieder weg. Die Bühne (stage.ts) hält fest, welche gerade stehen.
import { Group, type Material, type Mesh } from "three/webgpu";
import { calmMotion } from "../app/motion.ts";
import { polishShell } from "../materials/floorPolish.ts";
import type { MaterialName } from "../materials/names.ts";
import { createDriveTarget } from "./applyDrives.ts";
import { copyAsset, type LoadedAsset } from "./assets.ts";
import type { Between } from "./betweenRooms.ts";
import { createChanges } from "./changes.ts";
import { createClipPlayer } from "./clipPlayer.ts";
import type { DissolveStuff } from "./dissolveSchema.ts";
import { createDissolves, type Dissolves } from "./dissolves.ts";
import { createRoomDrives, type PhaseHit } from "./drives.ts";
import type { ChangeLook } from "./effects.ts";
import { freeTree } from "./freeRoom.ts";
import { furnish, noFurnishings, pour, type Furnishings } from "./furnish.ts";
import type { ReadGauge } from "./gauge.ts";
import { createGreyLights } from "./greyLight.ts";
import { buildGreyOutline } from "./greyOutline.ts";
import { buildGrey, standAt } from "./greyRoom.ts";
import { buildGreyShell } from "./greyShell.ts";
import type { Room3D } from "./schema.ts";
import type { Seat } from "./seats.ts";
import { undoing } from "./steps.ts";
import type { RoomPlan, StageRoom } from "./stageTypes.ts";
import { createWalkers } from "./walkers.ts";

/** Räume mit eigener rechteckiger Schale (Fenster, Schnittkanten), alle anderen folgen ihrem Umriss */
const PLAIN = ["werkstatt", "maschinenraum"];

export type BuiltRoom = Furnishings & { room: StageRoom; seat: Seat; /** Überträgt die Antriebe auf die Szene */ apply(dtSec: number): void; /** Gibt alles frei. Danach steht der Platz leer. */ free(): void };
export type RoomBuildDeps = { between: Between; looks: ReadonlyMap<string, ChangeLook>; /** Stoffe zum Auflösen */ stuffs: ReadonlyMap<string, DissolveStuff>; onHit(hit: PhaseHit): void; /** Wert des Kerns für ein `gauge` */ read: ReadGauge; /** Wie oft ein Asset gebraucht wird: in Räumen, als Übergabe, als liegender Gegenstand */ usesOf(asset: string): number };

/** Lampen für den Graukasten. Auf einem Platz für gebackene Räume bleiben die Lampen stehen, das Licht schreibt Werte hinein. */
function light(seat: Seat, world: Room3D): void {
  if (seat.kind === "free" || !seat.lights.length) seat.setLights(createGreyLights([world]).get(world.id)!);
}

function groupOf({ frame }: Room3D): Group {
  const group = new Group();
  group.position.set(...frame.position);
  group.rotation.y = (frame.rotationY * Math.PI) / 180;
  return group;
}

/** Was der Aufbau hinstellt und `free` wieder wegnimmt, auch wenn er mittendrin scheitert */
type Site = { group: Group; things: Furnishings; /** Türflügel, die sich mit diesem Raum verwandeln */ borrowed: { mesh: Mesh; material: Mesh["material"] }[]; dissolves?: Dissolves };

/** In Schritten, einer je Asset. Wirft der Aufbau oder bricht ihn jemand ab, ist danach alles wieder weg. Den Platz gibt die Bühne zurück. */
export function* buildRoom(plan: RoomPlan, assets: ReadonlyMap<string, LoadedAsset>, seat: Seat, deps: RoomBuildDeps): Generator<string, BuiltRoom> {
  const site: Site = { group: groupOf(plan.world), things: noFurnishings(), borrowed: [] };
  const free = () => {
    site.dissolves?.dispose(); // zuerst: Danach tragen die Netze wieder, was sie vorher hatten
    // Eine Tür kann stehen bleiben, die Verwandlung gehört aber diesem Raum.
    for (const { mesh, material: before } of site.borrowed) { mesh.material = before; delete mesh.userData.change; }
    deps.between.leave(plan.id);
    freeTree(site.group, site.things.held);
    // Feste Lampen gehören dem Platz. Ohne Lichtdatei bringt jeder Raum eigene mit, und mit ihnen blieben ihre Schattenkarten liegen.
    if (seat.kind === "free") for (const lamp of seat.lights) lamp.dispose();
  };
  return { ...site.things, seat, ...(yield* undoing(assemble(plan, assets, seat, deps, site), free)), free };
}

function* assemble({ id, def, world, frame, view }: RoomPlan, assets: ReadonlyMap<string, LoadedAsset>, seat: Seat, { between, looks, stuffs, onHit, read, usesOf }: RoomBuildDeps, site: Site): Generator<string, Pick<BuiltRoom, "room" | "apply">> {
  const { group, things, borrowed } = site, placed = new Map<string, LoadedAsset>();
  light(seat, world);
  seat.root.position.copy(group.position); seat.root.rotation.copy(group.rotation);
  if (!assets.has(`${id}-huelle`)) { const shell = PLAIN.includes(id) ? buildGreyShell(seat.kit, id, world.frame.height) : buildGreyOutline(world); seat.prepare(shell); group.add(shell); }
  const own = (a: Room3D["assets"][number]): LoadedAsset => {
    // Steht ein Asset mehrfach (Uhrwerkvogel in zwei Räumen, Box im Zimmer und in Curas Händen), bekommt jeder Raum ein eigenes. Das geladene bleibt unberührt.
    const loaded = assets.get(a.id), built = loaded && usesOf(a.id) > 1 ? copyAsset(loaded) : loaded, asset = built ?? buildGrey(seat.kit, world, def, a);
    if (built) standAt(built.root, a);
    group.add(asset.root);
    if (built) pour(asset, [world], things);
    furnish(asset, seat, things);
    polishShell(world, a.id, asset.root);
    return asset;
  };
  // Übergaben stehen nicht unter `assets`: Sie wandern von Hand zu Hand und zählen nicht zum gebackenen Licht (features/director/scenes/gives).
  const given = new Map(Object.entries(world.gives).map(([name, { asset }]) => {
    const loaded = assets.get(asset), made = loaded ? copyAsset(loaded).root : new Group().add(seat.kit.box([0.2, 0.12, 0.15], [0, 0.06, 0], "gold"));
    made.name = `uebergabe:${name}`;
    group.add(made);
    furnish({ root: made, node: () => undefined, clips: [] }, seat, things);
    return [name, made] as const;
  }));
  // Ein Brett bekommt eigene Materialien und Lampen und kommt erst mit seinem Tisch in den Raum (features/director/boards).
  const boards = new Map(Object.entries(world.boards).flatMap(([name, { asset }]) => { const loaded = assets.get(asset); return loaded ? [[name, copyAsset(loaded).root] as const] : []; }));
  for (const a of world.assets) { const asset = between.has(a.id) ? between.enter(world, a.id, assets) : own(a); if (asset) placed.set(a.id, asset); yield `Asset ${a.id}`; }
  const node = (name: string) => { for (const asset of placed.values()) { const o = asset.node(name); if (o) return o; } return undefined; };
  const targets = Object.keys(def.hotspots ?? {}).flatMap((h) => {
    const o = node(world.hotspots[h]?.node ?? `hotspot:${h}`);
    if (!o) console.error(`stage.hotspot-missing: Klickkörper für „${h}“ fehlt in „${id}“`);
    return o ? [o] : [];
  });
  const drives = createRoomDrives(world, def, onHit, (asset, clip) => placed.get(asset)?.clips.find((c) => c.name === clip)?.duration, calmMotion, read);
  const move = createDriveTarget(drives, node, world.covers), play = createClipPlayer(drives.clips, (a) => placed.get(a));
  const material = (name: MaterialName, mesh: Mesh): Material => {
    const foreign = between.seatOf(mesh);
    if (foreign) borrowed.push({ mesh, material: mesh.material });
    return (foreign ?? seat).library.changing(name);
  };
  // Zuletzt, wenn alles in Ruhe an seinem Platz steht: Ausgangspunkte dürfen in jedem Asset des Raums liegen.
  const changes = createChanges(world.changes, looks, { calm: calmMotion, base: group, node, asset: (a) => placed.get(a)?.root, material, changed: (mesh) => (between.seatOf(mesh) ?? seat).prepare(mesh) });
  const dissolves = (site.dissolves = createDissolves(world, stuffs, {
    calm: calmMotion, base: group, node, asset: (a) => placed.get(a)?.root, material: (name, mesh, changed) => (between.seatOf(mesh) ?? seat).library.dissolving(name, changed), changed: (mesh) => (between.seatOf(mesh) ?? seat).prepare(mesh),
  }));
  const walkers = createWalkers(world, frame, (a) => placed.get(a));
  return {
    room: { id, def, world, frame, view, group, drives, changes, dissolves, walkers, node, asset: (a) => placed.get(a), given, boards, ownTimings: new Set(), targets },
    apply(dtSec) { move(); play(); walkers.update(dtSec); walkers.apply(); changes.update(drives.changed); dissolves.apply(dtSec); }, // zuletzt: `move` schaltet, was sich noch auflöst
  };
}
