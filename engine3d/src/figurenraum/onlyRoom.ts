// Beschneidet das Spiel auf einen Raum: Nachbarn behalten nur ihre Lage und die gemeinsamen Türen. So lädt ein Raum allein, und
// seine Türen bekommen trotzdem dasselbe Licht wie im Spiel.
import type { GameContent } from "../app/content.ts";
import { sharedAssets } from "../world/roomFrame.ts";
import type { Room3D } from "../world/schema.ts";

/** Standplatz je Raum im Grundriss: frei, gut im Licht und mit Platz für die Kamera davor */
export const SPOTS: Readonly<Record<string, readonly [number, number]>> = { foyer: [560, 1250], werkstatt: [960, 620], galerie: [1000, 1500], maschinenraum: [1150, 760], buehne: [870, 1130] };

const EMPTY = { hotspots: {}, parts: {}, phases: {}, signals: {}, motions: {}, lights: {}, emitters: {}, cameras: {}, sounds: {}, actors: {}, changes: {}, dissolves: {}, shades: {}, covers: {}, liquids: {}, walkers: {}, rests: {} } satisfies Partial<Room3D>;

function neighbour({ look: _look, annex: _annex, ...world }: Room3D, shared: ReadonlySet<string>): Room3D {
  return { ...world, ...EMPTY, assets: world.assets.filter((a) => shared.has(a.id)), doors: Object.fromEntries(Object.entries(world.doors).filter(([, d]) => shared.has(d.asset))) } as Room3D;
}

export function onlyRoom({ content, worlds, lit }: GameContent, id: string): Pick<GameContent, "content" | "worlds" | "lit"> {
  const own = worlds.get(id);
  if (!own) throw new Error(`figurenraum.room-unknown: Raum „${id}“ gibt es nicht. Es gibt: ${[...worlds.keys()].join(", ")}`);
  const mine = new Set(own.assets.map((a) => a.id)), shared = new Set(sharedAssets(worlds.values()).filter((a) => mine.has(a)));
  const beside = [...worlds].filter(([other, w]) => other !== id && w.assets.some((a) => shared.has(a.id)));
  const rooms = new Map([...content.rooms].map(([other, room]) => [other, other === id ? room : { ...room, def: { ...room.def, hotspots: {}, characters: [], items: [] } }] as const));
  return { content: { ...content, rooms }, worlds: new Map([[id, own] as const, ...beside.map(([other, w]) => [other, neighbour(w, shared)] as const)]), lit: lit.filter((l) => l.room === id) };
}
