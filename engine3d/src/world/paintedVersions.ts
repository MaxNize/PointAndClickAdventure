// Gemalte Fassungen eines Teils, je Farbwelt eine: Knoten `palette:<name>` in der GLB, etwa zwei Himmel hinter demselben Fenster.
// Zu sehen ist immer genau eine, sonst lägen sie übereinander. Regeln: docs/vertrag/farbwelten.md.
import type { Object3D } from "three";
import { fullName } from "./assets.ts";
import { versionOf, type Palettes } from "./palettes.ts";

const PREFIX = "palette:";
/** Je Teil die Fassungen nach dem Namen ihrer Farbwelt */
export type Painted = ReadonlyMap<string, Object3D>;

/** Sucht je Teil, denn dieselbe Farbwelt kommt in einer GLB mehrfach vor. Fassungen gehören zum nächsten benannten Knoten darüber. */
export function paintedUnder(root: Object3D): Painted[] {
  const found = new Map<Object3D, Map<string, Object3D>>();
  root.traverse((o) => {
    const name = fullName(o);
    if (!name.startsWith(PREFIX)) return;
    let part = o.parent ?? o;
    while (part.parent && part !== root && !fullName(part)) part = part.parent;
    found.set(part, (found.get(part) ?? new Map<string, Object3D>()).set(name.slice(PREFIX.length), o));
  });
  return [...found.values()];
}

/** Zeigt die Fassung der Farbwelt `now`, sonst die ihrer `base`. Gibt es beide nicht oder gilt keine Farbwelt, steht die erste da. */
export function showVersions(painted: readonly Painted[], now?: string, palettes: Palettes["palettes"] = new Map()): void {
  for (const versions of painted) {
    const names = [...versions.keys()], chosen = (now === undefined ? undefined : versionOf(now, palettes, names)) ?? names[0];
    for (const [name, o] of versions) o.visible = name === chosen;
  }
}
