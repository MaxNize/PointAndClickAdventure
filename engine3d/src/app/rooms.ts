// Räume nach Bedarf im laufenden Spiel: verbindet den Ablauf (src/world/roomHost.ts) mit der Bildschleife. Gerechnet wird nur am
// Ende eines Bildes, und nur, wenn gerade nichts stocken darf. Einzelheiten: docs/raeume.md.
import type { WebGPURenderer } from "three/webgpu";
import { BUDGET, rings } from "../world/residency.ts";
import { createRoomHost, type RoomHost } from "../world/roomHost.ts";
import type { Stage } from "../world/stage.ts";
import type { Transit } from "../world/transit.ts";
import { mayWarm } from "../world/warmup.ts";
import type { Rebuild } from "./graphicsControl.ts";
import { createRoomWork } from "./roomWork.ts";

/** So lange (ms) darf der Aufbau ein Bild aufhalten, und so lange, wenn jemand vor der Tür wartet. */
const SLICE = 4, URGENT = 25;
export const sliceOf = ({ waiting }: Pick<Transit, "waiting">): number => (waiting ? URGENT : SLICE);
/** Nach so vielen Sekunden vor einer Tür erklärt ein Satz, worauf man wartet. */
export const NOTICE_SEC = 1.5;
const MEGA = 1024 * 1024;

type Deps = Omit<Parameters<typeof createRoomWork>[0], "worlds"> & {
  renderer: WebGPURenderer; stage: Stage; transit: Transit; rebuild: Rebuild;
  /** Raum, in dem der Kern steht */
  shown(): string;
  /** `raeume=<n>`: höchstens so viele Räume, nur für Tests */
  limit?: number | undefined;
};
export type Rooms = RoomHost & {
  /** Am Ende jedes Bildes */
  turn(dtSec: number): void;
  /** Darf gerade etwas das Bild kurz aufhalten? */
  readonly calm: boolean;
  /** Wartet jemand schon länger vor einer Tür? */
  readonly notice: boolean;
};

/** `turns`: Wer auf das Ende eines Bildes wartet. Schon vorher angelegt, weil das Lesen der Dateien sie auch nutzt. */
export function startRooms({ renderer, transit, rebuild, shown, limit, ...deps }: Deps, turns: (() => void)[]): Rooms {
  const { stage, features, warmup, content } = deps, plans = new Map([...content.rooms.keys()].filter((id) => stage.worlds.has(id)).map((id) => [id, stage.plan(id)]));
  const turn = () => new Promise<void>((go) => turns.push(go));
  // Ein Umbau der Bildkette übersetzt alle Räume, die stehen. Was währenddessen käme oder ginge, fehlte danach oder bliebe liegen.
  const calm = () => mayWarm(features.quiet(), transit) && (transit.waiting || rebuild.state !== "umbau");
  let settled = shown(), waited = 0;
  const host = createRoomHost({
    work: createRoomWork({ ...deps, worlds: stage.worlds }), first: settled, lacking: (deps.lost.get(settled) ?? []).length > 0, rings: (from) => rings(plans, from), turn,
    pinned: () => [...new Set([shown(), stage.active.id, ...[...stage.rooms.values()].filter((r) => r.group.visible).map((r) => r.id)])],
    budget: { ...BUDGET, ...(limit === undefined ? {} : { rooms: limit }) }, megabytes: () => renderer.info.memory.total / MEGA, slice: () => sliceOf(transit),
  });
  // Erst danach, was im Startraum noch fehlt: Dort ist man schon.
  host.after(warmup.finish(async () => { await turn(); }));
  return {
    phase: host.phase, ready: host.ready, want: host.want, settle: host.settle, after: host.after,
    get done() { return host.done; },
    get calm() { return calm(); },
    get notice() { return waited >= NOTICE_SEC; },
    turn(dtSec) {
      waited = transit.waiting ? waited + dtSec : 0;
      if (!transit.active && settled !== shown()) { settled = shown(); host.settle(settled); }
      if (calm()) for (const go of turns.splice(0)) go();
    },
  };
}
