// Setzt die Lampen der Räume ein und gibt allem, was wandert, das Figurenlicht (figureLight.ts). Die Lampen eines Raums
// stehen in seinen Achsen, die Figurenplätze in Weltachsen. Räume mit Lichtdatei haben alle dieselben Plätze (seats.ts).
import { Vector3, type Color, type Light, type Material, type Mesh, type NodeMaterial, type Object3D, type SpotLight, type Texture } from "three/webgpu";
import { DOORS, type Stage } from "../../world/stage.ts";
import type { ShadowLamp } from "./borrowedShadow.ts";
import { createFigureLights, doorsOf, figuresOf, type FigureLights } from "./figureLight.ts";
import { createRoomRig, createSlotRig, type RoomRig } from "./rig.ts";
import { mirrorPlace, RoomMirrorNode, type MirrorPlace } from "./roomMirror.ts";
import { DOOR_PLAN, FIGURE_PLAN, type SlotPlan } from "./seats.ts";
import { FLASH, valuesOf, writeSlot } from "./slots.ts";
import type { LightSpec, RoomLight } from "./values.ts";

const FIGURES = "shared";
/** Die Punktlampe der Blitze gehört den Effekten (flashes.ts). Hat eine Liste keine eigene, bleibt die alte in der Gruppe. */
const isFlash = (l: Light) => l.name === FLASH;

/** Zeigt für `run` von `among` nur `only` und stellt danach jede Sichtbarkeit genau wieder her, auch nach einem Fehler. */
export function showOnly<T>(among: readonly Object3D[], only: Object3D, run: () => T): T {
  const before = among.map((o) => [o, o.visible] as const);
  for (const o of among) o.visible = o === only;
  try { return run(); } finally { for (const [o, visible] of before) o.visible = visible; }
}

/** Spiegelungen je Raum am Material statt an der Szene: Nachbarräume färben nicht ab, und beim Durchgang stimmen beide. */
function reflect(roots: readonly Object3D[], environment: NodeMaterial["envNode"]): void {
  const done = new Set<Material>();
  for (const root of roots) root.traverse((o) => {
    const { material } = o as Mesh;
    for (const m of material ? [material].flat() : []) {
      const node = m as NodeMaterial & { isMeshStandardNodeMaterial?: true };
      // Nur Beleuchtetes. Schilder, Fenster und Effekte sind unbeleuchtet, eine Spiegelung machte sie schwarz.
      if (done.has(m) || !node.isMeshStandardNodeMaterial) continue;
      done.add(m);
      if (node.envNode === environment) continue;
      node.envNode = environment;
      node.needsUpdate = true;
    }
  });
}

export type AttachedLight = {
  rigs: ReadonlyMap<string, RoomRig>;
  figures: FigureLights;
  doors: FigureLights;
  /**
   * Spiegelung eines Raums, Stärke aus seinen Werten. Der erste Aufruf setzt Knoten in alle Materialien und gehört vor deren
   * erstes Programm, mit einer leeren Aufnahme und Stärke 0. Jeder weitere ändert nur Werte.
   */
  setMirror(values: RoomLight, texture: Texture, strength?: number): void;
  /** Neues Ziel einer Lampe, raumlokal: für den Raum, ihre Schattenkamera, Figuren und Türen. Ändert nur Werte, kein Programm. */
  aim(room: string, name: string, target: Vector3): void;
  /** Neuer Ort und neues Ziel einer Sonne, raumlokal: für den Raum, die Schattenkamera, Figuren und Türen. Ändert nur Werte. */
  move(room: string, spec: LightSpec, position: Vector3, target: Vector3): void;
  /** Setzt `spec` auf den Platz von `host`, statt `before`: für den Raum, die Schattenkamera, Figuren und Türen. Ändert nur Werte. */
  seat(room: string, host: string, before: string, spec: LightSpec): void;
  /** Alles, was wandert oder zwischen Räumen steht: Figuren, Gegenstände, Türen */
  wanderers(): { object: Object3D; /** Asset der Tür */ door?: string }[];
  detach(): void;
};

export function attachLights(stage: Stage, rooms: readonly RoomLight[], { shadowSize, main, baked = () => false, level, share, shareDoors }: { /** Dasselbe für Türen */ shareDoors?: typeof share; /** Gemeinsames Licht an einem Platz, nur für Figuren (figureLight.ts) */ share?: (room: string, name: string, color: Color) => number | undefined; /** Stärke einer Figurenlampe je Raum (levels.ts) */ level?: (room: string, name: string) => number; /** Hat der Raum eine Lichtdatei? */ baked?: (room: string) => boolean; shadowSize?: number; /** Schon gebaute Lampen mit Schatten (mainLight.ts) */ main?: (room: string) => ShadowLamp } = {}): AttachedLight {
  const rigs = new Map(rooms.map((v) => [v.room, (baked(v.room) ? createSlotRig : createRoomRig)(v, shadowSize, main?.(v.room))] as [string, RoomRig]));
  const free = rooms.filter((v) => !baked(v.room)).map((v) => v.room);
  if (free.length) console.warn(`light.unbaked-room: ohne Lichtdatei, mit eigener Lampenliste und eigenen Programmen: ${free.join(", ")}`);
  const short = new Map<string, Set<string>>();
  const wandering = (of: typeof figuresOf, plan: SlotPlan, joint?: typeof share) => createFigureLights(stage, plan, new Map(rooms.map((v) => {
    const made = of(v, rigs.get(v.room)!.shadows, baked(v.room));
    if (made.dropped?.length) short.set(v.room, new Set([...(short.get(v.room) ?? []), ...made.dropped]));
    return [v.room, made];
  })), level, joint), figures = wandering(figuresOf, FIGURE_PLAN, share), doors = wandering(doorsOf, DOOR_PLAN, shareDoors);
  // Lieber dunklere Figuren als kein Spiel: Eine Lichtdatei kann fehlen, und `licht=alt` schaltet alle ab.
  if (short.size) console.warn(`light.slots-short: Ohne Lichtdatei reichen die Plätze für Figuren und Türen nicht, die schwächsten Lampen bleiben dort aus: ${[...short].map(([room, names]) => `${room} (${[...names].join(", ")})`).join("; ")}`);
  const lenders = [...rigs].flatMap(([id, { lenders: root }]) => {
    if (!root) return [];
    const { group } = stage.room(id);
    root.position.copy(group.position); root.rotation.copy(group.rotation);
    return [root];
  });
  for (const lender of lenders) stage.lamps.add(lender); // `add()` ohne Lampe meldete three als Fehler: Ein Spiel darf ganz ohne eigenes Licht sein.
  const doorOf = new Map([...stage.worlds.values()].flatMap((w) => Object.values(w.doors).flatMap((d): [Object3D, string][] => { const door = stage.room(w.id).asset(d.asset); return door ? [[door.root, d.asset]] : []; }))), doorRoots = [...doorOf.keys()];
  const outside = () => { const groups = new Set<Object3D>([...stage.rooms.values()].map((r) => r.group)); return stage.scene.children.filter((o) => !groups.has(o)); };
  const swap = (group: string, lights: readonly Light[]) => stage.setLights(group, lights.some(isFlash) ? lights : [...lights, ...stage.lights(group).filter(isFlash)]);
  const world = new Vector3(), mirrors = new Map<string, { node: RoomMirrorNode; place: MirrorPlace }>();
  const before = [...rigs.keys(), FIGURES, DOORS].map((g) => [g, stage.lights(g).filter((l) => !isFlash(l))] as const);
  for (const [room, rig] of rigs) swap(room, rig.room);
  swap(FIGURES, figures.lights);
  swap(DOORS, doors.lights);
  return {
    rigs, figures, doors,
    setMirror({ room, environment }, texture, strength = environment.intensity) {
      const known = mirrors.get(room), { group, world: { frame } } = stage.room(room);
      group.updateWorldMatrix(true, false);
      const { node, place } = known ?? { node: new RoomMirrorNode(texture), place: mirrorPlace(frame, group.matrixWorld, environment.from) };
      node.set(texture, place, strength);
      for (const g of [figures, doors]) g.setMirror(room, { texture, place, strength });
      if (known) return;
      mirrors.set(room, { node, place });
      reflect([group], node as unknown as NodeMaterial["envNode"]);
      reflect(doorRoots, doors.environment);
      reflect(outside(), figures.environment);
    },
    aim(room, name, target) {
      const rig = rigs.get(room);
      if (!rig) return;
      // Der Platz leuchtet, die echte Lampe daneben führt die Schattenkamera. Bei freier Liste ist beides dieselbe.
      for (const l of [...rig.room, ...(rig.lenders?.children ?? [])]) if (l.name === name && "target" in l) (l as SpotLight).target.position.copy(target);
      world.copy(target).applyMatrix4(stage.room(room).group.matrixWorld);
      figures.aim(room, name, world); doors.aim(room, name, world);
    },
    move(room, spec, position, target) {
      const rig = rigs.get(room);
      if (!rig) return;
      const now: LightSpec = { ...spec, position: position.toArray(), target: target.toArray() }, slot = valuesOf(now, true), put = (l: Object3D, at: Vector3) => { if (l.name === spec.name) { l.position.copy(at); (l as SpotLight).target.position.copy(target); } };
      // Der Platz ist ein Kegel und steht weit weg, die echte Lampe daneben führt die Schattenkamera und bleibt nah.
      for (const l of rig.room) put(l, rig.lenders ? slot.position : position);
      for (const l of rig.lenders?.children ?? []) put(l, position);
      const far = valuesOf(now, true, stage.room(room).group.matrixWorld);
      for (const group of [figures, doors]) group.aim(room, spec.name, far.target, far.position);
    },
    seat(room, host, before, spec) {
      const rig = rigs.get(room);
      if (!rig) return;
      for (const l of [...rig.room, ...(rig.lenders?.children ?? [])]) if (l.name === host) writeSlot(l as Light, valuesOf(spec, true));
      for (const group of [figures, doors]) group.seat(room, before, valuesOf(spec, true, stage.room(room).group.matrixWorld));
    },
    wanderers: () => outside().flatMap((o) => o.children).map((object) => { const door = doorOf.get(object); return { object, ...(door === undefined ? {} : { door }) }; }),
    detach() {
      reflect([...[...rigs.keys()].map((id) => stage.room(id).group), ...outside()], null);
      stage.lamps.remove(...lenders);
      for (const [group, lights] of before) stage.setLights(group, lights);
    },
  };
}
