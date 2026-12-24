// Fassungen der Demo (spielfigur3d/, abgeleitet von tools/content3d/variants.mjs). Ohne Browser, damit Tests sie auch laden.
import type { ContentFiles } from "@engine/core/content/load.ts";

/** Spielfiguren, zwischen denen man wählen kann. Die erste ist die Vorgabe. */
export const PLAYERS = ["lio", "vita"] as const;
export type PlayerId = (typeof PLAYERS)[number];
/** Datei relativ zu content3d → ganzer Inhalt, `null`: gibt es in dieser Fassung nicht */
export type Variant = Record<string, unknown>;

/** Der Inhalt mit den Dateien einer Fassung darüber. `files` bleibt, wie es ist. */
export function withVariant(files: ContentFiles, variant: Variant): ContentFiles {
  const out: ContentFiles = { ...files };
  for (const [file, json] of Object.entries(variant)) {
    const key = `content/${file}`;
    if (!(key in files)) throw new Error(`variant.file-missing: ${key} gibt es im Inhalt nicht`);
    if (json === null) delete out[key];
    else out[key] = json;
  }
  return out;
}

/**
 * Dateien je Spielfigur. Solange `vita.glb` oder `world3d/figuren/vita.json` fehlt, kommt Lios Fassung ohne Gast, sonst stünde ein grauer Körper in der
 * fertigen Rotunde. Mit beidem erscheint sie von selbst.
 */
export const playerFiles = (files: ContentFiles, { vita, withoutGuest }: { vita: Variant; withoutGuest: Variant }, hasVita: boolean): Record<PlayerId, ContentFiles> =>
  ({ lio: hasVita ? files : withVariant(files, withoutGuest), vita: withVariant(files, vita) });
