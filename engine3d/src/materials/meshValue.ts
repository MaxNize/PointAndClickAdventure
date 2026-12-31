// Werte, die ein Material je Netz aus `mesh.userData` liest. Wer so ein Uniform anlegt, meldet hier an, welche Schlüssel es
// liest. Der Hauptpass überspringt ruhende Netze (render/calmMeshes.ts) und weckt sie, sobald sich einer davon ändert.
// Ein Uniform mit `onObjectUpdate`, das niemand angemeldet hat, ist erlaubt: Seine Netze rechnen dann in jedem Bild voll.
const KEYS = new WeakMap<object, readonly string[]>();

/** Meldet an, dass `node` nur diese Schlüssel aus `userData` seines Netzes liest, sonst nichts, was sich ändern kann. */
export function readsMesh<T extends object>(node: T, ...keys: readonly string[]): T {
  KEYS.set(node, keys);
  return node;
}

/** Angemeldete Schlüssel, `undefined`: niemand weiß, was dieses Uniform liest */
export const meshKeys = (node: object): readonly string[] | undefined => KEYS.get(node);
