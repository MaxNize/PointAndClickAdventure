// Nur für Tests: Aufwärmen samt Ablauf der Räume (roomHost.ts), wie im Spiel, aber alle Räume sind schon gebaut.
import { createRoomHost, type RoomHost } from "./roomHost.ts";
import { createWarmup, type WarmupDeps } from "./warmup.ts";

/** `order`: der Startraum, danach die übrigen in ihrer Reihenfolge */
export async function warmAll({ order, turn, ...deps }: Omit<WarmupDeps, "first"> & { order: readonly string[]; turn(): Promise<void> }): Promise<RoomHost> {
  const [first, ...others] = order as [string, ...string[]], warmup = await createWarmup({ ...deps, first });
  const host = createRoomHost({
    first, turn, rings: () => [others], pinned: () => [first], budget: { megabytes: 1e6 }, megabytes: () => 0,
    work: { load: () => Promise.resolve({ files: undefined, missing: false }), *build() { yield "steht schon"; }, warm: warmup.heat, free() {}, complete: () => Promise.resolve(true) },
  });
  host.after(warmup.finish(turn));
  return host;
}
