/** Inhaltsordner als Pfad ab Projektwurzel, gesetzt in vite.config.ts. Die Engine liest ihn in adapters/browserContent.ts. */
declare const __CONTENT_DIR__: string;
/** Ordner der 3D-Daten des Spiels, ebenso. Gelesen in world/worldFiles.ts. */
declare const __WORLD_DIR__: string;
/** Nur bei einer Schicht (docs/vertrag/schicht.md): Ordner des Grundspiels und Text von schicht.json, ohne `text` fehlt die Datei */
declare const __LAYER__: { readonly content: string; readonly world: string; readonly text?: string } | null;
/** Namen des gewählten Spiels, `namesOf` in tools/lib/games.mjs */
declare const __GAME__: { readonly id: string; readonly title: string; readonly page: string; readonly help: string; readonly chapter: string };

/** Codestand, `buildName` in tools/lib/buildName.mjs */
declare const __BUILD__: string;

/** Namen aller GLB in assets-out (tools/lib/builtAssets.mjs) */
declare module "virtual:built-assets" {
  const names: readonly string[];
  export default names;
  /** Je Raum mit gebackenem Licht die Assets, die seitdem neu gebaut wurden */
  export const lights: Readonly<Record<string, readonly string[]>>;
}
