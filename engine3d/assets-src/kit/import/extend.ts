// Eigene Clips und Teile an einer gelieferten Figur. Die Lieferung in quelle/ bleibt, wie sie ist: Eine Erweiterung ergänzt, sie
// nimmt nichts weg, tauscht kein Teil aus und ändert keine Bewegung außer den Spuren, die sie unter `moves` nennt.
import { isDeepStrictEqual } from "node:util";
import type { OwnAnchor } from "./bind.ts";
import type { MaterialEntry } from "./delivery.ts";
import { fail, type Source } from "./read.ts";

type Clip = Source["clips"][number];
type Materials = Readonly<Record<string, MaterialEntry>>;
export type Extension = {
  source: Source;
  /** Angaben zu den neuen Teilen, wie in materialien.json */ materials?: Record<string, MaterialEntry>;
  anchors?: readonly OwnAnchor[];
  /** Spuren der gelieferten Clips, die sie ändern darf, etwa `prop_r.position` */ moves?: readonly string[];
};
/** Bekommt die Figur mit stehenden Füßen und angehobenen Requisiten. */
export type Extend = (source: Source) => Extension;

/** Was an einem gelieferten Clip anders ist. Neue Spuren sind nur an neuen Gelenken erlaubt. */
function clipLost(clip: Clip, now: Clip | undefined, bones: ReadonlySet<string>, moves: readonly string[]): string[] {
  if (!now) return [`Clip ${clip.name}`];
  const before = new Map(clip.tracks.map((t) => [t.name, t])), after = new Map(now.tracks.map((t) => [t.name, t])), added = [...after.keys()].filter((n) => !before.has(n) && bones.has(n.split(".")[0]!));
  const kept = (name: string) => { const a = before.get(name)!, b = after.get(name); return b && (moves.includes(name) || (isDeepStrictEqual(a.times, b.times) && isDeepStrictEqual(a.values, b.values))); };
  const tracks = [...[...before.keys()].filter((n) => !kept(n)), ...added].map((n) => `Spur ${n} in Clip ${clip.name}`);
  return clip.duration === now.duration && isDeepStrictEqual(clip.userData, now.userData) ? tracks : [`Länge oder extras von Clip ${clip.name}`, ...tracks];
}

function clipsLost(source: Source, next: Source, bones: ReadonlySet<string>, moves: readonly string[]): string[] {
  const names = next.clips.map((c) => c.name), twice = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
  return [...source.clips.flatMap((c) => clipLost(c, next.clips.find((n) => n.name === c.name), bones, moves)), ...twice.map((n) => `Clip ${n} (doppelt)`)];
}

/** `delivered`: Angaben aus materialien.json. Eine Erweiterung nennt nur ihre eigenen Teile. */
export function extended(source: Source, extend: Extend | undefined, delivered: Materials): Required<Omit<Extension, "moves">> {
  if (!extend) return { source, materials: {}, anchors: [] };
  const bones = [...source.bones], { source: next, materials = {}, anchors = [], moves = [] } = extend(source);
  const lost = [
    ...[...source.parts].filter(([name, part]) => next.parts.get(name) !== part).map(([name]) => `Teil ${name}`),
    ...Object.keys(materials).filter((name) => Object.hasOwn(delivered, name)).map((name) => `Angaben zu ${name}`),
    ...clipsLost(source, next, new Set(bones.map((b) => b.name)), moves),
    ...bones.filter((b, i) => next.bones[i] !== b).map((b) => `Gelenk ${b.name}`),
  ];
  if (lost.length) fail("figure.extend-lost", `die Erweiterung nimmt oder tauscht ${lost.join(", ")}, das gehört zur Lieferung`);
  return { source: next, materials, anchors };
}
