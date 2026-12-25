// Was eine neue Lieferung gegenüber der übernommenen ändert, in Worten.
import type { Imported } from "../../assets-src/kit/import/figure.ts";

const listed = (label: string, now: readonly string[], before: readonly string[]): string[] => {
  const more = now.filter((n) => !before.includes(n)), less = before.filter((n) => !now.includes(n));
  return [...(more.length ? [`${label} neu: ${more.join(", ")}`] : []), ...(less.length ? [`${label} entfallen: ${less.join(", ")}`] : [])];
};
const bones = (f: Imported) => f.source.bones.map((b) => b.name), clips = (f: Imported) => f.source.clips.map((c) => c.name);
/** So viele hat danach auch die gebaute GLB. */
export const triangles = (f: Pick<Imported, "source">): number => [...f.source.parts.values()].reduce((s, p) => s + p.index.length / 3, 0);
const lengths = (f: Imported) => new Map(f.source.clips.map((c) => [c.name, c.duration.toFixed(3)]));

export function changesOf(now: Imported, before: Imported): string[] {
  const out = [...listed("Gelenke", bones(now), bones(before)), ...listed("Clips", clips(now), clips(before)), ...listed("Teile", [...now.source.parts.keys()], [...before.source.parts.keys()])];
  const say = (label: string, a: unknown, b: unknown) => { if (a !== b) out.push(`${label} ${String(b)} → ${String(a)}`); };
  say("Höhe", now.delivery.figure.height, before.delivery.figure.height);
  say("Dreiecke", triangles(now), triangles(before));
  say("Leuchtfarbe", now.delivery.profile.leuchtfarbe, before.delivery.profile.leuchtfarbe);
  const old = lengths(before);
  for (const [name, length] of lengths(now)) if (old.has(name)) say(`Clip ${name} (s)`, length, old.get(name));
  for (const [name, m] of Object.entries(now.delivery.materials)) if (before.delivery.materials[name]) say(`Farbe ${name}`, m.color, before.delivery.materials[name].color);
  return out.length ? out : ["nur Form oder Bewegung im Einzelnen"];
}
