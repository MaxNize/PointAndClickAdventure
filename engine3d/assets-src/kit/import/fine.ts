// Die feine Fassung einer gelieferten Figur: Aus ihrer GLB kommen nur die Teile, gebunden an das Skelett der normalen. Was hier nicht
// zusammenpasst, ließe sich nicht bauen. Maße und Dreiecke vergleicht tools/check/figurePair.ts am gebauten Paar.
import type { Object3D } from "three";
import { fail, readFigure, type Source, type SourcePart } from "./read.ts";

/** So weit darf ein Gelenk in Ruhe von der normalen Fassung abweichen. Meter, Bogenmaß, Anteil. */
export const REST = { place: 0.0001, turn: 0.002, scale: 0.001 } as const;

/** Meldung zur feinen Fassung. Der Code bleibt vorn, daran erkennt der Figurenraum sie. */
export const inFine = (text: string) => text.replace(/^(figure\.[a-z-]+: )?/, "$1feine Fassung: ");

/** Was nur eine Seite kennt, von der feinen Fassung aus gesagt. Name → Bezeichnung */
export const onlyOne = (normal: ReadonlyMap<string, string>, fine: ReadonlyMap<string, string>): string[] => [
  ...[...normal].filter(([name]) => !fine.has(name)).map(([, label]) => `${label} fehlt`),
  ...[...fine].filter(([name]) => !normal.has(name)).map(([, label]) => `${label} gibt es nur hier`),
];

/** Wie weit ein Knoten in Ruhe danebenliegt. `place`: erlaubter Abstand in Metern */
export function restOff(label: string, a: Object3D, b: Object3D, place: number = REST.place): string[] {
  const moved = a.position.distanceTo(b.position), turned = a.quaternion.clone().normalize().angleTo(b.quaternion.clone().normalize()), scaled = a.scale.distanceTo(b.scale);
  return [
    ...(moved > place ? [`${label} liegt in Ruhe ${(moved * 1000).toFixed(1)} mm daneben`] : []),
    ...(turned > REST.turn ? [`${label} ist in Ruhe ${((turned * 180) / Math.PI).toFixed(1)}° verdreht`] : []),
    ...(scaled > REST.scale ? [`${label} ist in Ruhe anders skaliert`] : []),
  ];
}

/** Die ersten paar genügen: Fehlt ein Gelenk, fehlen oft hundert. */
export const few = (list: readonly string[], most = 5): string => [...list.slice(0, most), ...(list.length > most ? [`und ${list.length - most} weitere`] : [])].join("; ");

function skeletonOff(normal: Source, fine: Source): string[] {
  const labels = ({ bones }: Source) => new Map(bones.map(({ name }) => [name, `Gelenk ${name}`])), twins = new Map(fine.bones.map((b) => [b.name, b]));
  return [...onlyOne(labels(normal), labels(fine)), ...normal.bones.flatMap((bone, i) => {
    const twin = twins.get(bone.name), above = i ? bone.parent?.name : undefined;
    if (!twin) return [];
    // Worüber das oberste hängt, ist je Programm verschieden und ohne Belang
    if (above !== undefined && twin.parent?.name !== above) return [`Gelenk ${bone.name} hängt an „${twin.parent?.name ?? ""}“ statt an „${above}“`];
    return restOff(`Gelenk ${bone.name}`, bone, twin);
  })];
}
const materials = ({ parts }: Source) => new Map([...parts.keys()].map((name) => [name, `Material ${name}`]));

/** Dieselben Teile an den Gelenken der normalen Fassung und in ihrer Reihenfolge: Danach heißen die Netze. */
function rebound(normal: Source, fine: Source): Map<string, SourcePart> {
  const place = new Map(normal.bones.map((b, i) => [b.name, i])), ids = fine.bones.map((b) => place.get(b.name)!);
  return new Map([...normal.parts.keys()].map((name) => {
    const part = fine.parts.get(name)!;
    return [name, { ...part, joint: part.joint.map((j, i) => (part.weight[i]! > 0 ? ids[j]! : 0)) }];
  }));
}

/** Teile der feinen GLB, bereit für das Skelett von `normal`. `check`: was für jede Fassung einzeln gilt */
export async function readFine(glb: Uint8Array, normal: Source, check: (fine: Source) => void): Promise<Map<string, SourcePart>> {
  const say = (e: Error): never => { throw new Error(inFine(e.message)); }, fine = await readFigure(glb).catch(say);
  const off = [...skeletonOff(normal, fine), ...onlyOne(materials(normal), materials(fine))];
  if (off.length) fail("figure.fine-mismatch", inFine(few(off)));
  try { check(fine); } catch (e) { say(e as Error); }
  return rebound(normal, fine);
}
