/** Inhaltsordner als Pfad ab Projektwurzel, gesetzt in vite.config.ts. Die Engine liest ihn in adapters/browserContent.ts. */
declare const __CONTENT_DIR__: string;

/** Namen aller GLB in assets-out (tools/lib/builtAssets.mjs) */
declare module "virtual:built-assets" {
  const names: readonly string[];
  export default names;
  /** Je Raum mit gebackenem Licht die Assets, die seitdem neu gebaut wurden */
  export const lights: Readonly<Record<string, readonly string[]>>;
}
