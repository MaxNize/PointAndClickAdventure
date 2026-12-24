// Startet alle Pakete unter src/features. Ein Paket hängt sich ein, indem es `src/features/<name>/index.ts` mit einer
// Vorgabe vom Typ `Feature` füllt. Es gibt keine gemeinsame Liste.
import type { Feature, FrameTime, WorldContext } from "./context.ts";

export function startFeatures(ctx: WorldContext) {
  const modules = import.meta.glob<Feature>("/src/features/*/index.ts", { eager: true, import: "default" });
  const running = Object.entries(modules).map(([file, feature]) => {
    if (typeof feature !== "function") throw new Error(`feature.invalid: ${file} exportiert keine Funktion als Vorgabe`);
    return feature(ctx);
  });
  return {
    update(t: FrameTime) { for (const f of running) f.update?.(t); },
    warmed: (room: string) => running.flatMap((f) => f.warmed?.(room) ?? []),
    quiet: () => running.some((f) => f.quiet?.() ?? false),
    dispose() { for (const f of running) f.dispose(); },
  };
}
