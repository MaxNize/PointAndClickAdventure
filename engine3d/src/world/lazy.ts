/** Baut fehlende Einträge beim ersten Zugriff. */
export function lazy<V>(make: (key: string) => V) {
  const map = new Map<string, V>();
  return (key: string): V => {
    let v = map.get(key);
    if (v === undefined) map.set(key, (v = make(key)));
    return v;
  };
}
