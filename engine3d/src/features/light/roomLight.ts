// Setzt die Lampen der Räume ein und gibt allem, was wandert, das Figurenlicht (figureLight.ts). Die Lampen eines Raums
// stehen in seinen Achsen, die Figurenplätze in Weltachsen. Räume mit Lichtdatei haben alle dieselben Plätze (seats.ts).
import { Vector3, type Color, type Light, type Material, type Mesh, type NodeMaterial, type Object3D, type SpotLight, type Texture } from "three/webgpu";
import { DOORS, type Stage } from "../../world/stage.ts";
import type { Seat } from "../../world/seats.ts";
import { coverGlass } from "../../render/glassLight.ts";
import type { ShadowLamp } from "./borrowedShadow.ts";
import { createFigureLights, doorsOf, figuresOf, type FigureLights } from "./figureLight.ts";
import { createRoomRig, createSeatRig, type RoomRig, type SeatRig } from "./rig.ts";
import { mirrorPlace, RoomMirrorNode, type MirrorPlace } from "./roomMirror.ts";
import { DOOR_PLAN, FIGURE_PLAN } from "./seats.ts";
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

/** Name der festen Lampen und der Spiegelung eines Platzes in `Seat.parts` */
const LAMPS = "lampen", MIRROR = "spiegelung";
/** Was ein Platz über seine Räume hinweg behält */
function seatPart<T extends { dispose(): void }>({ parts }: Pick<Seat, "parts">, name: string, make: () => T): T {
  const known = parts.get(name) as T | undefined, part = known ?? make();
  parts.set(name, part);
  return part;
}
const mirrorNode = (texture: Texture) => { const node = new RoomMirrorNode(texture); return { node, dispose() { node.dispose(); } }; };

export type AttachedLight = {
  rigs: ReadonlyMap<string, RoomRig>;
  figures: FigureLights;
  doors: FigureLights;
  /** Ein Raum steht und bekommt sein Licht, seine Lampen an Knoten schon mit Ort (`placeLamps`). */
  enter(values: RoomLight): void;
  /** Der Raum geht: Der Platz ist dunkel und behält seine Lampen, die einer freien Liste gehen mit. */
  leave(room: string): void;
  /** Gibt allem, was seit dem letzten Mal dazukam, die Spiegelung der Figuren und Türen. Erst nach dem ersten `setMirror` oder `blank`. */
  greet(): void;
  /** Der Raum hat kein eigenes Licht, ein späterer aber schon: Ohne diesen Platzhalter übersetzten alle Figuren und Türen neu, sobald der kommt, und das Bild stünde mehrere Sekunden. */
  blank(texture: Texture): void;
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
  /** Die Farbwelt hat gewechselt: neue Farben für Figuren und Türen. Die Lampen im Raum färbt levels.ts. Ändert nur Werte. */
  paint(values: RoomLight): void;
  /** Alles, was wandert oder zwischen Räumen steht: Figuren, Gegenstände, Türen */
  wanderers(): { object: Object3D; /** Asset der Tür */ door?: string }[];
  detach(): void;
};

type Options = {
  /** Gemeinsames Licht an einem Platz, nur für Figuren (figureLight.ts) */ share?: (room: string, name: string, color: Color) => number | undefined;
  /** Dasselbe für Türen */ shareDoors?: Options["share"];
  /** Stärke einer Figurenlampe je Raum (levels.ts) */ level?: (room: string, name: string) => number;
  /** Hat der Raum eine Lichtdatei? */ baked?: (room: string) => boolean;
  shadowSize?: number;
  /** Schon gebaute Lampen mit Schatten (mainLight.ts) */ main?: (room: string) => ShadowLamp;
};

/** `rooms`: Räume, die schon stehen. Alle weiteren kommen über `enter`. */
export function attachLights(stage: Stage, rooms: readonly RoomLight[], { shadowSize, main, baked = () => false, level, share, shareDoors }: Options = {}): AttachedLight {
  const rigs = new Map<string, RoomRig>(), mirrors = new Map<string, { node: RoomMirrorNode; place: MirrorPlace }>(), world = new Vector3();
  const swap = (group: string, lights: readonly Light[]) => stage.setLights(group, lights.some(isFlash) ? lights : [...lights, ...stage.lights(group).filter(isFlash)]);
  const figures = createFigureLights(stage, FIGURE_PLAN, new Map(), level, share), doors = createFigureLights(stage, DOOR_PLAN, new Map(), level, shareDoors);
  const lampsOf = (group: string) => stage.lights(group).filter((l) => !isFlash(l)), before = new Map<string, readonly Light[]>([FIGURES, DOORS].map((g) => [g, lampsOf(g)]));
  swap(FIGURES, figures.lights);
  swap(DOORS, doors.lights);

  const doorRoots = () => new Map([...stage.rooms.values()].flatMap((r) => Object.values(r.world.doors).flatMap((d): [Object3D, string][] => { const door = r.asset(d.asset); return door ? [[door.root, d.asset]] : []; })));
  const outside = () => { const groups = new Set<Object3D>([...stage.rooms.values()].map((r) => r.group)); return stage.scene.children.filter((o) => !groups.has(o)); };
  const greet = () => { if (figures.environment) { reflect([...doorRoots().keys()], doors.environment); reflect(outside(), figures.environment); } };
  /** Auf einem Platz mit festen Lampen ändern sich nur Werte, sobald dort einmal ein Raum saß. */
  const rigOf = (v: RoomLight): RoomRig => {
    const seat = stage.seat(v.room);
    if (!baked(v.room)) { const rig = createRoomRig(v, shadowSize, main?.(v.room)); swap(v.room, rig.room); return rig; }
    const lamps = seatPart(seat, LAMPS, () => createSeatRig(shadowSize)), rig = lamps.sit(v, main?.(v.room));
    if (rig.room.some((l) => !seat.lights.includes(l))) swap(v.room, rig.room);
    seat.root.add(lamps.lenders);
    return rig;
  };
  const enter = (v: RoomLight) => {
    const { room } = v, lit = baked(room), old = lampsOf(room), rig = rigOf(v), forFigures = figuresOf(v, rig.shadows, lit), forDoors = doorsOf(v, rig.shadows, lit);
    before.set(room, old); rigs.set(room, rig);
    figures.put(room, forFigures); doors.put(room, forDoors);
    if (!lit) console.warn(`light.unbaked-room: ohne Lichtdatei, mit eigener Lampenliste und eigenen Programmen: ${room}`);
    // Lieber dunklere Figuren als kein Spiel: Eine Lichtdatei kann fehlen, und `licht=alt` schaltet alle ab.
    const short = new Set([...(forFigures.dropped ?? []), ...(forDoors.dropped ?? [])]);
    if (short.size) console.warn(`light.slots-short: Ohne Lichtdatei reichen die Plätze für Figuren und Türen nicht, die schwächsten Lampen bleiben dort aus: ${room} (${[...short].join(", ")})`);
  };
  rooms.forEach(enter);
  return {
    rigs, figures, doors, enter, greet,
    blank(texture) { for (const g of [figures, doors]) g.blank(texture); },
    leave(room) {
      const rig = rigs.get(room);
      if (!rig) return;
      rigs.delete(room); mirrors.delete(room); before.delete(room);
      figures.drop(room); doors.drop(room);
      if (rig.lenders) (stage.seat(room).parts.get(LAMPS) as SeatRig).stand(); else for (const l of rig.room) l.dispose();
    },
    setMirror({ room, environment }, texture, strength = environment.intensity) {
      const known = mirrors.get(room), { group, world: { frame } } = stage.room(room);
      group.updateWorldMatrix(true, false);
      const { node, place } = known ?? { node: seatPart(stage.seat(room), MIRROR, () => mirrorNode(texture)).node, place: mirrorPlace(frame, group.matrixWorld, environment.from) };
      node.set(texture, place, strength);
      for (const g of [figures, doors]) g.setMirror(room, { texture, place, strength });
      if (known) return;
      mirrors.set(room, { node, place });
      reflect([group], node as unknown as NodeMaterial["envNode"]);
      greet();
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
      const now: LightSpec = { ...spec, position: position.toArray(), target: target.toArray() }, slot = valuesOf(now, true), put = (l: Object3D, at: Vector3) => { if (l.name === spec.name) { l.position.copy(at); (l as Partial<SpotLight>).target?.position.copy(target); } };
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
      // Das Hauptlicht bleibt dasselbe Objekt, auch wenn eine andere Lampe auf seinem Platz brennt. Sein Glas gilt ihr nicht.
      if (rig.sun.name === host) coverGlass(rig.sun, spec.name !== host);
      for (const group of [figures, doors]) group.seat(room, before, valuesOf(spec, true, stage.room(room).group.matrixWorld));
    },
    paint(values) { for (const group of [figures, doors]) group.paint(values.room, values); },
    wanderers: () => { const doorOf = doorRoots(); return outside().flatMap((o) => o.children).map((object) => { const door = doorOf.get(object); return { object, ...(door === undefined ? {} : { door }) }; }); },
    detach() {
      reflect([...[...rigs.keys()].map((id) => stage.room(id).group), ...outside()], null);
      for (const [group, lights] of before) stage.setLights(group, lights);
    },
  };
}
