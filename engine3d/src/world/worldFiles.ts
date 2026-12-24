// Browser-Adapter: alle world3d-Dateien, von Vite beim Bauen eingesammelt. Neue Fragmente brauchen keine Codeänderung.
export function readWorldFiles(): Record<string, unknown> {
  const modules = import.meta.glob("/world3d/*/*.json", { eager: true, import: "default" });
  return Object.fromEntries(Object.entries(modules).map(([path, json]) => [path.slice(1), json]));
}

/** Aussehen der dunklen Figuren je Stufe */
export function readNightLook(): unknown {
  return Object.values(import.meta.glob("/world3d/figurenlook/stufen.json", { eager: true, import: "default" }))[0];
}

/** Angaben je Figur aus world3d/figuren, Schlüssel ist die Figur. */
export function readFigureFiles(): Record<string, unknown> {
  const modules = import.meta.glob("/world3d/figuren/*.json", { eager: true, import: "default" });
  return Object.fromEntries(Object.entries(modules).map(([path, json]) => [path.slice(path.lastIndexOf("/") + 1, -5), json]));
}

/** Bildstimmungen und Stoffe für das ganze Spiel, Schlüssel wie bei `readWorldFiles` */
export function readEffectFiles(): Record<string, unknown> {
  const modules = import.meta.glob("/world3d/effekte/*.json", { eager: true, import: "default" });
  return Object.fromEntries(Object.entries(modules).map(([path, json]) => [path.slice(1), json]));
}
