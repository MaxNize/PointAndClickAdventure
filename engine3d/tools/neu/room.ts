// `npm run neu -- raum <id>`: ein grauer Raum mit Tisch, auf Wunsch mit Tür zu einem vorhandenen Raum. Im neuen Raum sitzt die
// Tür in der Mitte der Rückwand, im Nachbarraum sucht places.ts den freiesten Platz.
import type { Point, Room } from "@engine/core/schema/index.ts";
import { assetPose, createRoomFrame, METERS_PER_UNIT } from "../../src/world/roomFrame.ts";
import { DEFAULT_OUTLINE } from "../../src/world/roomShape.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { fail, type Lines, type Plan } from "./files.ts";
import { duskLights } from "./lights.ts";
import { doorPlaces, type DoorPlace, type Side } from "./places.ts";

/** Breite, Tiefe, Höhe in Metern */
export type Size = [number, number, number];
export type Neighbour = { id: string; def: Room; room: Room3D };
/** Ordner des Spiels und alle seine Räume in 3D */
export type RoomSite = { content: string; world: string; worlds: ReadonlyMap<string, Room3D> };

const LIMITS: readonly [string, number, number][] = [["Breite", 4, 30], ["Tiefe", 3, 30], ["Höhe", 2.6, 12]];

export function parseSize(text = ""): Size {
  const size = text.toLowerCase().split("x").map((n) => Number(n.replace(",", ".") || NaN));
  if (size.length !== 3 || size.some((n) => !Number.isFinite(n))) fail("scaffold.size-invalid", `--groesse „${text}“ ist kein Maß, erwartet Breite x Tiefe x Höhe in Metern, z. B. 6x4.5x3.2`);
  LIMITS.forEach(([name, min, max], i) => { if (size[i]! < min || size[i]! > max) fail("scaffold.size-invalid", `${name} ${size[i]} m, erlaubt sind ${min} bis ${max} m`); });
  return size as Size;
}

export const titled = (id: string) => id.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const units = (m: number) => Math.round(m / METERS_PER_UNIT), round = (n: number) => Math.round(n * 1000) / 1000;
/** Winkel in (−180, 180] */
const wrap = (deg: number) => { const d = ((deg % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
const say = (text: string) => [{ type: "say", text }];

/** Zwischen zwei Räumen liegen 40 cm Wand. Vorn ist die Tür im neuen Raum, vom Nachbarn aus zeigt sie also nach draußen. */
const WALL = 80, LEAF = -100;
const OUT: Record<Side, { shift: Point; turn: number; facing: string; away: string }> = {
  back: { shift: [0, -WALL], turn: 180, facing: "back", away: "front" },
  left: { shift: [-WALL, 0], turn: -90, facing: "left", away: "right" },
  right: { shift: [WALL, 0], turn: 90, facing: "right", away: "left" },
};

type Frame = Room3D["frame"];
const doorAsset = (id: string, { side, at }: DoorPlace): Room3D["assets"][number] => ({ id: `tuer-${id}`, at: [at[0] + OUT[side].shift[0], at[1] + OUT[side].shift[1]], rotationY: OUT[side].turn });

/** Der neue Raum so gedreht und verschoben, dass seine Tür genau auf der des Nachbarn sitzt */
function frameBehind(frame: Frame, door: Room3D["assets"][number], [width, depth, height]: Size): Frame {
  const { position } = assetPose(frame, door), rotationY = wrap(frame.rotationY + (door.rotationY ?? 0)), a = (rotationY * Math.PI) / 180, x = units(width) / 2 * METERS_PER_UNIT;
  return { position: [round(position.x - Math.cos(a) * x), frame.position[1], round(position.z + Math.sin(a) * x)], rotationY, height, outline: rectangle(width, depth) };
}
const rectangle = (width: number, depth: number): Point[] => [[0, 0], [units(width), 0], [units(width), units(depth)], [0, units(depth)]];

/** Berühren sich zwei konvexe Räume in der Welt? Zählt erst ab 30 cm Wand als frei. */
function touches(a: Frame, b: Frame): boolean {
  const [p, q] = [a, b].map((f) => { const to = createRoomFrame(f); return (f.outline ?? DEFAULT_OUTLINE).map((c) => { const v = to.toWorld(c, 0); return [v.x, v.z] as Point; }); }) as [Point[], Point[]];
  const apart = (ring: Point[]) => ring.some(([x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length]!, long = Math.hypot(u - x, v - y), span = (r: Point[]) => r.map(([s, t]) => ((v - y) * s - (u - x) * t) / long), [m, n] = [span(p), span(q)];
    return Math.min(...n) - Math.max(...m) > 0.3 || Math.min(...m) - Math.max(...n) > 0.3;
  });
  return !apart(p) && !apart(q);
}

/** Räume, die über Türen mit diesem verbunden sind: Nur sie stehen mit ihm in einer Welt. */
function connected(worlds: RoomSite["worlds"], start: string): Room3D[] {
  const seen = new Set([start]), doorsOf = (r: Room3D) => Object.values(r.doors).map((d) => d.asset);
  for (const id of seen) for (const [other, r] of worlds) if (doorsOf(r).some((d) => doorsOf(worlds.get(id)!).includes(d))) seen.add(other);
  return [...seen].map((id) => worlds.get(id)!);
}

function placeDoor(id: string, size: Size, { id: next, def, room }: Neighbour, worlds: RoomSite["worlds"]): { place: DoorPlace; asset: Room3D["assets"][number]; frame: Frame } {
  const others = connected(worlds, next);
  for (const place of doorPlaces(room, def)) {
    const asset = doorAsset(id, place), frame = frameBehind(room.frame, asset, size);
    if (!others.some((o) => touches(o.frame, frame))) return { place, asset, frame };
  }
  return fail("scaffold.no-wall", `In „${next}“ passt nirgends eine Tür, hinter der ${size[0]} × ${size[1]} m frei sind. Nimm einen anderen Nachbarraum oder ein kleineres Maß`);
}

/** Zeilen für den Nachbarraum */
function neighbourLines(id: string, { place: { side, stand: [x, y] }, asset }: ReturnType<typeof placeDoor>, next: string, { content, world }: RoomSite): Lines[] {
  const hotspot = `hotspot-tuer-${id}`;
  return [
    { file: `${content}/rooms/${next}/room.json`, add: {
      spawns: { [`von-${id}`]: { x, y, facing: OUT[side].away } },
      hotspots: { [hotspot]: { name: `Tür: ${titled(id)}`, walkTo: { x, y }, facing: OUT[side].facing, verbs: { look: say(`Dahinter liegt: ${titled(id)}.`) }, exit: { room: id, spawn: `von-${next}` } } } } },
    { file: `${world}/${next}/base.json`, add: { doors: { [hotspot]: { asset: asset.id, leaf: LEAF } }, assets: [asset], hotspots: { [hotspot]: { node: `hotspot:${hotspot}` } } } },
  ];
}

/** Der Tisch steht hinten rechts, die Lauffläche beginnt vor ihm. */
const FAR = 270, MARGIN = 60, TABLE = { width: 1, height: 0.75, depth: 0.6 };

function roomJson(id: string, [w, d]: Point, next: Neighbour | undefined) {
  const middle = w / 2, near = d - MARGIN, start = { x: middle, y: Math.round((FAR + near) / 2), facing: "front" };
  return {
    schemaVersion: 1, id, name: titled(id),
    walkable: { outer: [[MARGIN, FAR], [w - MARGIN, FAR], [w - MARGIN, near], [MARGIN, near]] }, depth: { far: { y: FAR, scale: 1 }, near: { y: near, scale: 1 } },
    spawns: { start, ...(next && { [`von-${next.id}`]: { x: middle, y: FAR + 50, facing: "front" } }) },
    hotspots: {
      "hotspot-tisch": { name: "Tisch", walkTo: { x: w - 180, y: FAR + 20 }, facing: "back", verbs: { look: say("Ein grauer Tisch. Hier kommt noch etwas hin.") } },
      ...(next && { [`hotspot-tuer-${next.id}`]: { name: `Tür: ${next.def.name}`, walkTo: { x: middle, y: FAR + 20 }, facing: "back", verbs: { look: say(`Dahinter liegt: ${next.def.name}.`) }, exit: { room: next.id, spawn: `von-${id}` } } }),
    },
  };
}

/** So weit vor der Lauffläche sieht die Kamera aus 1,9 m Höhe noch Füße, und so weit weg muss sie für die ganze Rückwand. */
const cameraZ = (width: number, depth: number) => round(Math.max(depth - 0.3 + 4.6, Math.min(width, 9) * 0.92 + 0.5));

function baseJson(id: string, [width, depth]: Size, frame: Frame, next: string | undefined) {
  const { width: w, height: h, depth: d } = TABLE, door = next && `hotspot-tuer-${next}`, names = ["hotspot-tisch", ...(door ? [door] : [])];
  const leg = (x: number) => ({ box: [0.08, h - 0.06, d - 0.1], at: [x, (h - 0.06) / 2, 0] });
  return {
    schemaVersion: 1, id, frame,
    cameras: { standard: { position: [round(width / 2), 1.9, cameraZ(width, depth)], target: [round(width / 2), 1.2, 1], fov: 34, follow: { center: round(width / 2), deadZone: round(width / 6), factor: 0.3 } } },
    ...(door && { doors: { [door]: { asset: `tuer-${id}`, leaf: LEAF } } }),
    assets: [
      { id: `${id}-huelle`, at: [0, 0] },
      ...(door ? [{ id: `tuer-${id}`, at: [units(width) / 2, 0] }] : []),
      { id: `${id}-tisch`, at: [units(width) - 160, 120], grey: [{ box: [w, 0.06, d], at: [0, h - 0.03, 0], hotspot: "hotspot-tisch" }, leg(-w / 2 + 0.1), leg(w / 2 - 0.1)] },
    ],
    hotspots: Object.fromEntries(names.map((name) => [name, { node: `hotspot:${name}` }])),
  };
}

/** Hier endet die Fahrt durch die Tür: etwas näher als die Standardansicht, auf Augenhöhe. */
const camerasJson = ([width, depth]: Size) => ({ schemaVersion: 1, cameras: { einfahrt: { position: [round(width / 2), 1.6, round(cameraZ(width, depth) - 1)], target: [round(width / 2), 1.2, 1], fov: 34 } } });

const hullCode = (id: string, size: Size, door: boolean) => [
  "// Schlichte Hülle von „npm run neu“. Die echte baust du nach docs/handbuch/10-raum-bauen.md#7-hülle.", 'import { greyHull } from "../kit/greyHull.ts";', "",
  `export default greyHull({ id: "${id}-huelle", size: [${size.join(", ")}]${door ? `, door: ${round(size[0] / 2)}` : ""} });`, ""].join("\n");

export function planRoom(id: string, size: Size, next: Neighbour | undefined, site: RoomSite): Plan {
  const [width, depth, height] = size, door = next && placeDoor(id, size, next, site.worlds), dir = `${site.world}/${id}`;
  const frame = door?.frame ?? { position: [0, 0, 0], rotationY: 0, height, outline: rectangle(width, depth) } satisfies Frame;
  return {
    files: {
      [`assets-src/${id}-huelle/index.ts`]: hullCode(id, size, next !== undefined),
      [`${site.content}/rooms/${id}/room.json`]: roomJson(id, [units(width), units(depth)], next), [`${dir}/base.json`]: baseJson(id, size, frame, next?.id),
      [`${dir}/cameras.json`]: camerasJson(size), [`${dir}/lights.json`]: duskLights(width, depth, height),
    },
    lines: door && next ? neighbourLines(id, door, next.id, site) : [],
    next: [`npm run assets -- ${id}-huelle`, "npm run check -- room3d inhalt", `npm run licht -- ${id} --entwurf`],
  };
}
