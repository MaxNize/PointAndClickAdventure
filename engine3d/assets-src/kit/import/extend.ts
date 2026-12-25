// Eigene Clips und Teile an einer gelieferten Figur. Die Lieferung in quelle/ bleibt, wie sie ist: Eine Erweiterung ergänzt, sie
// nimmt nichts weg und tauscht kein Teil aus.
import type { OwnAnchor } from "./bind.ts";
import type { MaterialEntry } from "./delivery.ts";
import { fail, type Source } from "./read.ts";

export type Extension = {
  source: Source;
  /** Angaben zu den neuen Teilen, wie in materialien.json */ materials?: Record<string, MaterialEntry>;
  anchors?: readonly OwnAnchor[];
};
/** Bekommt die Figur mit stehenden Füßen und angehobenen Requisiten. */
export type Extend = (source: Source) => Extension;

export function extended(source: Source, extend: Extend | undefined): Required<Extension> {
  if (!extend) return { source, materials: {}, anchors: [] };
  const bones = [...source.bones], { source: next, materials = {}, anchors = [] } = extend(source), clips = new Set(next.clips.map((c) => c.name));
  const lost = [...[...source.parts].filter(([name, part]) => next.parts.get(name) !== part).map(([name]) => `Teil ${name}`), ...source.clips.filter((c) => !clips.has(c.name)).map((c) => `Clip ${c.name}`), ...bones.filter((b, i) => next.bones[i] !== b).map((b) => `Gelenk ${b.name}`)];
  if (lost.length) fail("figure.extend-lost", `die Erweiterung nimmt oder tauscht ${lost.join(", ")}, das gehört zur Lieferung`);
  return { source: next, materials, anchors };
}
