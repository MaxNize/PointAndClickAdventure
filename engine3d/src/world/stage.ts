// Bühne: alle Räume in einer Welt, gemeinsame Türen, Lichter je Raum. Für jedes Asset aus base.json steht entweder die GLB
// oder ihr Graukasten da, der Rest des Codes merkt den Unterschied nicht.
import { Group, type Light, type LightsNode, type Material, type Mesh, type Object3D } from "three/webgpu";
import { lights as lightsNode } from "three/tsl";
import { createLibrary } from "../materials/library.ts";
import { createDriveTarget } from "./applyDrives.ts";
import { createChanges } from "./changes.ts";
import { createClipPlayer } from "./clipPlayer.ts";
import { actorState } from "./clips.ts";
import { copyAsset, fullName, type LoadedAsset } from "./assets.ts";
import { createRoomDrives } from "./drives.ts";
import { asTarget, buildGreyDoor, DOOR_LEAF, DOOR_VEIL, type GreyAsset } from "./greyAsset.ts";
import { calmMotion } from "../app/motion.ts";
import { createGreyKit } from "./greyKit.ts";
import { createGreyLights } from "./greyLight.ts";
import { doorBetween, overlapping } from "./doors.ts";
import { buildGreyOutline } from "./greyOutline.ts";
import { buildGrey, buildSharedGrey, standAt } from "./greyRoom.ts";
import { createLiquid, type Liquid } from "./liquids.ts";
import { buildGreyShell } from "./greyShell.ts";
import { visibleParts } from "./roomChecks.ts";
import { assetPose, createRoomFrame, sharedAssets } from "./roomFrame.ts";
import type { DoorDef, Room3D } from "./schema.ts";
import { standardView } from "./standardView.ts";
import { createWalkers } from "./walkers.ts";
import type { LightGroup, Stage, StageOptions, StageRoom } from "./stageTypes.ts";

export type { LightGroup, Stage, StageOptions, StageRoom } from "./stageTypes.ts";

const SHARED = "shared";
/** Lichtgruppe der Türen: Sie gehören zu zwei Räumen, tragen aber keine Figurensäume. */
export const DOORS = "doors";
/** Räume mit eigener rechteckiger Schale (Fenster, Schnittkanten), alle anderen folgen ihrem Umriss */
const PLAIN = ["werkstatt", "maschinenraum"];

/** Baut fehlende Einträge beim ersten Zugriff. */
function lazy<V>(make: (key: string) => V) {
  const map = new Map<string, V>();
  return (key: string): V => {
    let v = map.get(key);
    if (v === undefined) map.set(key, (v = make(key)));
    return v;
  };
}

export function createStage({ scene, content, worlds, assets, looks = new Map(), onHit }: StageOptions): Stage {
  const groups = lazy(() => { const node: LightsNode = lightsNode([]); return { kit: createGreyKit(), root: new Group(), lights: [] as readonly Light[], node, bound: new Set<Material>(), library: createLibrary({ lights: node }) }; });

  const lamps = new Group();
  // Vor jedem Zeichnen, auch für Aufnahmen und Schatten: Sonst rechnet three die Matrizen nur für das, was in der Szene steht.
  scene.onBeforeRender = () => lamps.updateMatrixWorld();

  const setLights: Stage["setLights"] = (group, lights) => {
    const g = groups(group);
    g.root.clear();
    for (const light of lights) g.root.add(light, ...("target" in light ? [light.target as Object3D] : []));
    g.lights = lights;
    g.node.setLights([...lights]);
    for (const m of g.bound) m.needsUpdate = true;
  };
  /** Setzt die Oberflächen der GLB ein (`mat:<name>`, Graukästen haben keine) und bindet alles an die Lichter der Gruppe. */
  const prepare: Stage["prepare"] = (root, group) => {
    groups(group).library.apply(root);
    root.traverse((o) => bindLights(o, group));
  };
  const bindLights = (o: Object3D, group: LightGroup) => {
    const mesh = o as Mesh, { bound, node } = groups(group);
    if (!mesh.isMesh || o.userData.target !== undefined) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (bound.has(m)) continue;
      (m as Material & { lightsNode?: LightsNode }).lightsNode = node;
      bound.add(m);
    }
  };

  const shared = new Set(sharedAssets(worlds.values()));
  /** Steht ein Asset in mehreren Räumen an verschiedenen Orten (Uhrwerkvogel), bekommt jeder Raum ein eigenes. */
  const uses = Map.groupBy([...worlds.values()].flatMap((w) => w.assets), (a) => a.id);
  const ownCopy = (id: string) => { const built = assets.get(id); return built && uses.get(id)!.length > 1 ? copyAsset(built) : built; };
  const sharedRoot = new Group();
  scene.add(sharedRoot);
  lamps.add(groups(SHARED).root, groups(DOORS).root);
  const greys: { room: LightGroup; grey: GreyAsset["grey"] }[] = [];
  const place = (asset: LoadedAsset, group: LightGroup) => {
    // Klickkörper aus der GLB auf die Ebene des Raycasters legen, sie werden nie gezeichnet.
    const marked: Object3D[] = [];
    asset.root.traverse((o) => { const name = fullName(o); if (name.startsWith("hotspot:")) marked.push(o); });
    for (const o of marked) asTarget(o, fullName(o).slice("hotspot:".length));
    if (!("grey" in asset)) asset.root.traverse((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined) o.castShadow = o.receiveShadow = true; });
    else greys.push({ room: group, grey: (asset as GreyAsset).grey });
    prepare(asset.root, group);
  };

  const liquids: { room: string; name: string; liquid: Liquid }[] = [];
  /** Flüssigkeiten in einem gebauten Asset, vor `place`. Ein gemeinsames Asset kann jeder seiner Räume nennen. */
  const pour = (asset: LoadedAsset, tellers: Iterable<Room3D>) => {
    for (const w of tellers) for (const [name, def] of Object.entries(w.liquids)) if (asset.node(def.node)) liquids.push({ room: w.id, name, liquid: createLiquid(asset.root, def, { calm: calmMotion }) });
  };

  const doors = new Map<string, DoorDef>([...worlds.values()].flatMap((w) => Object.values(w.doors).map((d) => [d.asset, d] as const)));
  /** Graukasten einer Tür. Ihre Klickkörper heißen wie die Ausgänge der beiden Räume, die Schrift nennt das Ziel hinter ihr. */
  const greyDoor = (id: string, def: DoorDef) => {
    const hotspotOf = (room: string) => Object.entries(worlds.get(room)!.doors).find(([, d]) => d.asset === id)![0], [a, b] = [...worlds.values()].filter((w) => w.assets.some((x) => x.id === id));
    const { front, back } = doorBetween(worlds, a!.id, b!.id)!;
    return buildGreyDoor(groups(DOORS).kit, { front: hotspotOf(front), back: hotspotOf(back), leaf: def.leaf, open: def.open ?? false, label: content.rooms.get(front)!.def.hotspots![hotspotOf(front)]!.name });
  };
  const sharedBuilt = lazy((id) => assets.get(id) ?? (doors.has(id) ? greyDoor(id, doors.get(id)!) : buildSharedGrey(groups(SHARED).kit, worlds.values(), id)));
  /** Lichtgruppe eines Netzes, das der Raum `id` nennt: seine eigene, außer das Asset gehört mehreren Räumen */
  const ownerOf = (mesh: Object3D, id: string): LightGroup => { for (const s of shared) { const root = sharedBuilt(s)?.root; for (let o: Object3D | null = mesh; o; o = o.parent) if (o === root) return doors.has(s) ? DOORS : SHARED; } return id; };
  const rooms = new Map<string, StageRoom>();
  const drivers: { room: string; apply(dtSec: number): void }[] = [];
  for (const [id, world] of worlds) {
    const def = content.rooms.get(id)?.def;
    if (!def) throw new Error(`stage.room-missing: „${id}“ steht in world3d, aber nicht in content3d`);
    const group = new Group();
    group.position.set(...world.frame.position);
    group.rotation.y = (world.frame.rotationY * Math.PI) / 180;
    if (!assets.has(`${id}-huelle`)) { const shell = PLAIN.includes(id) ? buildGreyShell(groups(id).kit, id, world.frame.height) : buildGreyOutline(world); prepare(shell, id); group.add(shell); }
    const { root } = groups(id);
    root.position.copy(group.position); root.rotation.copy(group.rotation);
    lamps.add(root);
    const placed = new Map<string, LoadedAsset>();
    for (const a of world.assets) {
      if (shared.has(a.id)) {
        const asset = sharedBuilt(a.id);
        if (!asset) continue;
        placed.set(a.id, asset);
        if (asset.root.parent) continue;
        const pose = assetPose(world.frame, a);
        asset.root.position.copy(pose.position); asset.root.rotation.y = pose.rotationY;
        sharedRoot.add(asset.root);
        if (assets.has(a.id)) pour(asset, worlds.values());
        place(asset, doors.has(a.id) ? DOORS : SHARED);
        continue;
      }
      const built = ownCopy(a.id), asset = built ?? buildGrey(groups(id).kit, world, def, a);
      if (built) standAt(built.root, a);
      placed.set(a.id, asset);
      group.add(asset.root);
      if (built) pour(asset, [world]);
      place(asset, id);
      if (a.id === `${id}-huelle`) asset.root.traverse((o) => Object.assign(o.userData, { polish: world.floor?.polish ?? 0, wiped: world.floor?.wiped ?? 0 }));
    }
    scene.add(group);
    const node = (name: string) => { for (const asset of placed.values()) { const o = asset.node(name); if (o) return o; } return undefined; };
    const targets = Object.keys(def.hotspots ?? {}).flatMap((h) => {
      const o = node(world.hotspots[h]?.node ?? `hotspot:${h}`);
      if (!o) console.error(`stage.hotspot-missing: Klickkörper für „${h}“ fehlt in „${id}“`);
      return o ? [o] : [];
    });
    const drives = createRoomDrives(world, def, onHit, (asset, clip) => placed.get(asset)?.clips.find((c) => c.name === clip)?.duration);
    const move = createDriveTarget(drives, node), play = createClipPlayer(drives.clips, (a) => placed.get(a));
    // Zuletzt, wenn alles in Ruhe an seinem Platz steht: Ausgangspunkte dürfen in jedem Asset des Raums liegen.
    const changes = createChanges(world.changes, looks, { calm: calmMotion, base: group, node, asset: (a) => placed.get(a)?.root, material: (name, mesh) => groups(ownerOf(mesh, id)).library.changing(name), changed: (mesh) => prepare(mesh, ownerOf(mesh, id)) });
    const frame = createRoomFrame(world.frame), walkers = createWalkers(world, frame, (a) => placed.get(a));
    drivers.push({ room: id, apply(dtSec) { move(); play(); walkers.update(dtSec); walkers.apply(); changes.update(drives.changed); } });
    rooms.set(id, { id, def, world, frame, view: standardView(world), group, drives, changes, walkers, node, asset: (a) => placed.get(a), targets });
  }
  for (const [group, lights] of createGreyLights(worlds.values())) setLights(group, lights);

  const room = (id: string) => {
    const r = rooms.get(id);
    if (!r) throw new Error(`stage.room-missing: Raum „${id}“ gibt es nicht. Bekannt: ${[...rooms.keys()].join(", ")}`);
    return r;
  };
  const leaves = new Map([...doors].map(([id, def]) => {
    const name = def.open ? DOOR_VEIL : DOOR_LEAF, node = sharedBuilt(id)?.node(name);
    if (!node) console.error(`stage.door-missing: „${name}“ fehlt im Asset „${id}“, die Tür öffnet sich nicht`);
    return [id, { node, def, rest: node?.rotation.y ?? 0 }] as const;
  }));
  let active = [...rooms.values()][0]!;
  return {
    scene, lamps, worlds, rooms, room, setLights, prepare, library: (group) => groups(group).library,
    lights: (group) => groups(group).lights,
    get active() { return active; },
    setActive(id) { active = room(id); },
    show(ids, { all = false } = {}) {
      const clash = all ? undefined : overlapping(worlds, ids);
      if (clash) throw new Error(clash);
      for (const r of rooms.values()) r.group.visible = ids.includes(r.id);
      // Türen in der Wand eines Raums, der nicht zu sehen ist, verschwinden mit ihm.
      for (const id of shared) { const root = sharedBuilt(id)?.root; if (root) root.visible = ids.some((r) => room(r).world.assets.some((a) => a.id === id)); }
    },
    setDoor(asset, open) {
      const door = leaves.get(asset);
      if (!door?.node) return;
      if (door.def.open) door.node.visible = open < 0.5;
      else door.node.rotation.y = door.rest + ((door.def.leaf * Math.PI) / 180) * open;
    },
    sync(state, { snap = false, arrive = false, room: only } = {}) {
      const now = actorState(state);
      for (const r of rooms.values()) {
        if (only !== undefined && r.id !== only) continue;
        r.drives.sync(now, { snap }); r.walkers.sync(r.drives.walks, { snap, arrive });
        const visible = visibleParts(r.def, state);
        for (const g of greys) if (g.room === r.id) g.grey.sync({ visible, world: state }, { snap });
      }
    },
    pose(id) { for (const d of drivers) if (d.room === id) d.apply(0); },
    update(dtSec, time) {
      for (const r of rooms.values()) r.drives.update(dtSec);
      for (const d of drivers) if (room(d.room).group.visible) d.apply(dtSec); // im Dunkeln einer Blende läuft also nichts los
      // Nach den Bewegungen: Dann steht das Gefäß an seinem Platz
      for (const { room: id, name, liquid } of liquids) { const r = room(id); if (r.group.visible) { liquid.set(r.drives.liquids.get(name)!); liquid.update(dtSec); } else liquid.reset(); }
      for (const g of greys) if (g.room === SHARED || g.room === DOORS || room(g.room).group.visible) g.grey.update(time);
    },
  };
}
