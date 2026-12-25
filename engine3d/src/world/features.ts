// Startet alle Pakete unter src/features. Ein Paket hängt sich ein, indem es `src/features/<name>/index.ts` mit einer
// Vorgabe vom Typ `Feature` füllt. Es gibt keine gemeinsame Liste.
import type { Feature, WorldContext } from "./context.ts";
import { runFeatures, type Features } from "./runFeatures.ts";

export function startFeatures(ctx: WorldContext): Features {
  return runFeatures(ctx, import.meta.glob<Feature>("/src/features/*/index.ts", { eager: true, import: "default" }));
}
