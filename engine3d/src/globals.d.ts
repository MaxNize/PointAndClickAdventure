/** Inhaltsordner als Pfad ab Projektwurzel, gesetzt in vite.config.ts. Die Engine liest ihn in adapters/browserContent.ts. */
declare const __CONTENT_DIR__: string;
/** Ordner der 3D-Daten des Spiels, ebenso. Gelesen in world/worldFiles.ts. */
declare const __WORLD_DIR__: string;
/** Nur bei einer Schicht (docs/vertrag/schicht.md): Ordner und schicht.json jeder Ebene, die unterste zuerst, das Spiel selbst zuletzt. Ohne `text` fehlt die Datei */
declare const __LEVELS__: readonly { readonly content: string; readonly world: string; readonly layer?: { readonly file: string; readonly text?: string } }[] | null;
/** Namen des gewählten Spiels, `namesOf` in tools/lib/games.mjs */
declare const __GAME__: { readonly id: string; readonly title: string; readonly page: string; readonly help: string; readonly chapter: string; /** nur bei einem durchgehenden Spiel (docs/vertrag/kapitelwechsel.md) */ readonly chapters?: readonly { readonly id: string; readonly name: string }[] };

/** Codestand, `buildName` in tools/lib/buildName.mjs */
declare const __BUILD__: string;

/** Namen aller GLB in assets-out (tools/lib/builtAssets.mjs) */
declare module "virtual:built-assets" {
  const names: readonly string[];
  export default names;
  /** Je Raum mit gebackenem Licht die Assets, die seitdem neu gebaut wurden */
  export const lights: Readonly<Record<string, readonly string[]>>;
}
