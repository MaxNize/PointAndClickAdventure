// Ist das Grafikmenü offen? Eigener kleiner Speicher, weil Titel und Spiel zwei getrennte Oberflächen sind.
const listeners = new Set<() => void>();
let open = false;

export const graphicsMenu = {
  get open() { return open; },
  set(next: boolean) { if (next === open) return; open = next; for (const l of [...listeners]) l(); },
  subscribe(listener: () => void) { listeners.add(listener); return () => void listeners.delete(listener); },
};
