// Bild der Zeitspiele eines Raums (FA-E-63, FA-E-64, FA-E-66): Es liest nur, was der Kern gerade spielt, und führt Kamera, Phasen, Dampf und das
// Aussehen danach. Was wo steht, sagt `timings` in der szenen.json des Raums (docs/vertrag/zeitspiel.md).
import type { Object3D } from "three/webgpu";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../../app/motion.ts";
import type { WorldContext } from "../../world/context.ts";
import type { StageRoom } from "../../world/stage.ts";
import type { StirAct, TimingView } from "../../world/timingSchema.ts";
import type { Desk } from "../director/desk.ts";
import { finish, undoing } from "../../world/steps.ts";
import { createTimingCamera } from "./camera.ts";
import { LOOKS } from "./looks/index.ts";
import { boilMark } from "./looks/kettle/heatLook.ts";
import type { Look } from "./looks/look.ts";
import { createPassage } from "./passage.ts";
import type { Judged, OpenHeat, OpenTiming, TimingSource } from "./source.ts";

type Play = { id: string; spec: TimingView; look: Look; phases: string[] };
export type ViewContext = Pick<WorldContext, "host" | "stage" | "actor">;

/** Was die Figur gerade tut: nach dem richtigen Ruf und bis zum Fehler richtig, in jeder anderen Liste steht sie still. */
export function actNow({ stir, acts }: TimingView, { phase, call }: OpenTiming): StirAct | undefined {
  if (!stir || (phase !== "play" && phase !== "solved")) return undefined;
  return phase === "play" && call?.wrong ? acts?.[call.act] : { turnSec: stir.turnSec };
}
function marksOf({ phase, call }: OpenTiming, { brew }: TimingView, heat?: OpenHeat): string[] {
  const more = phase === "play" && call?.wrong ? call.act : brew && heat && phase !== "boiled" ? boilMark(heat, brew.warn) : undefined;
  return more === undefined ? [phase] : [phase, more];
}
/** So viel früher als der Schlag kam der Klick (s). Die Blase platzt erst auf dem Schlag. */
const earlyBy = ({ beat, at }: OpenTiming, n: number) => Math.min(0.5, Math.max(0, ((beat?.beats[n]?.at ?? at) - at) / 1000));

/** In Schritten. Bei einem Abbruch hält der Raum nichts mehr davon. */
export function creatingTimingView(ctx: ViewContext, desk: Desk, room: StageRoom, source: TimingSource) {
  const looks: Looks = new Map();
  return undoing(buildView(ctx, desk, room, source, looks), () => letGo(room, looks));
}
/** Dasselbe in einem Zug */
export const createTimingView = (...given: Parameters<typeof creatingTimingView>) => finish(creatingTimingView(...given));

type Looks = Map<string, Look | undefined>;
function letGo(room: StageRoom, looks: Looks): void {
  for (const id of Object.keys(room.world.timings)) room.ownTimings.delete(id);
  for (const look of looks.values()) look?.dispose();
}

/** Nichts, wenn der Raum keine Zeitspiele zeigt oder der Kern keines davon kennt. `looks`: leer, bei einem Abbruch steht darin, was schon gebaut ist */
function* buildView({ host, stage, actor }: ViewContext, desk: Desk, room: StageRoom, source: TimingSource, looks: Looks) {
  const specs = Object.entries(room.world.timings).filter(([id]) => source.spec(id) !== undefined), { drives } = room;
  if (!specs.length) return undefined;
  const camera = createTimingCamera(desk, room), hidden = new Set<Object3D>();
  /** Spiele an denselben Knoten teilen sich ein Aussehen. */
  const keyOf = ({ look, nodes }: TimingView) => JSON.stringify([look, nodes]);
  for (const [id, spec] of specs) {
    const key = keyOf(spec);
    if (!looks.has(key)) {
      const look = yield* LOOKS[spec.look]({ node: (name) => room.node(name), library: stage.library(room.id), drives }, spec.nodes, specs.find(([, s]) => s.brew && keyOf(s) === key)?.[1].brew);
      if (!look) console.error(`room3d.timing-node: Zum Zeitspiel „${id}“ fehlen Knoten in „${room.id}“`);
      looks.set(key, look);
    }
    // Was hier fehlt, zeigt die schlichte Ansicht der Oberfläche (App3D.tsx).
    if (looks.get(key)) room.ownTimings.add(id);
  }
  let play: Play | undefined, clock = host.clock;

  const hide = (keys: readonly string[]) => {
    if (!keys.length) { for (const root of hidden) root.visible = true; hidden.clear(); }
    for (const key of keys) { const root = actor(key === PLAYER ? key : `figur-${key}`, room.id)?.root; if (root?.visible) { root.visible = false; hidden.add(root); } }
  };
  /** Vor der nahen Kamera steht nichts im Weg. */
  const clear = ({ thin = {}, hide: who = [] }: TimingView) => {
    for (const [emitter, share] of Object.entries(thin)) drives.thin.set(emitter, share);
    if (who.length) hide(who);
  };
  const enter = (id: string): Play | undefined => {
    const spec = room.world.timings[id], look = spec && looks.get(keyOf(spec));
    if (!spec || !look) return undefined;
    const phases = [...new Set([...(spec.rounds ?? []).map((r) => r.phase), ...(spec.quiet ?? [])])];
    for (const phase of phases) {
      const now = () => { const o = source.open; return o?.timing === id && spec.rounds?.[o.round]?.phase === phase ? o : undefined; };
      drives.steer(phase, createPassage({ clock: () => host.clock, turnMs: 60_000 / room.world.phases[phase]!.rpm, from: drives.phase(phase).turns, now }), spec.keys);
    }
    return { id, spec, look, phases };
  };
  const leave = () => {
    if (!play) return;
    for (const phase of play.phases) drives.steer(phase);
    for (const emitter of Object.keys(play.spec.thin ?? {})) drives.thin.delete(emitter);
    camera.home(); hide([]);
    // Erst danach: Der Wechsel der Marken stellt jede Figur so hin, wie sie jetzt stehen muss.
    stage.marks.set(play.id, []);
    play = undefined;
  };
  const turnTo = (open: OpenTiming | undefined) => {
    if (play && play.id !== open?.timing) leave();
    if (open) play ??= enter(open.timing);
  };
  const show = ({ id, spec }: Play, open: OpenTiming, playedSec: number, heat?: OpenHeat) => {
    if (open.phase === "play") camera.approach(spec); else camera.talk(spec);
    camera.update(playedSec);
    // Zuerst die Marken: Ihr Wechsel macht alle Figuren des Raums wieder sichtbar.
    stage.marks.set(id, marksOf(open, spec, heat));
    if (camera.near) clear(spec);
  };
  const frameOf = ({ id, spec }: Play, open: OpenTiming, heat?: OpenHeat) => {
    const rules = source.spec(id);
    return { open, spec, heat, act: actNow(spec, open), limit: rules?.foam ?? 1, last: open.round + 1 === rules?.rounds?.length, near: camera.near };
  };
  /** Das offene Spiel, wenn es in diesem Raum zu sehen ist */
  const current = () => { const { open } = source; return stage.active.id === room.id && open && room.world.timings[open.timing] ? open : undefined; };
  const hit = ({ spec, look }: Play, { round, beat }: Judged) => {
    const bubbles = spec.rounds?.[round]?.bubbles, { open } = source;
    if (!bubbles || beat === undefined) { look.hit(undefined, 0); return; }
    look.hit(room.node(bubbles[beat % bubbles.length]!)?.position, open ? earlyBy(open, beat) : 0);
  };
  const judged = (e: Judged) => {
    if (play?.id !== e.timing) return;
    if (e.item !== undefined && e.verdict !== "solved") play.look.drop(e.item, e.verdict === "hit" ? "in" : "back", play.spec);
    else if (e.verdict === "hit") hit(play, e);
    else if (e.verdict !== "solved") play.look.miss(play.spec);
    if (e.verdict === "boiled") play.look.boil();
  };
  const off = source.onJudged(judged);

  return {
    /** Einmal je Bild. Die Zeit kommt nur von der Spieluhr, sie steht im Menü. */
    update() {
      const open = current(), still = calmMotion(), playedSec = (host.clock - clock) / 1000, heat = open?.heat;
      clock = host.clock;
      turnTo(open);
      if (play && open) show(play, open, playedSec, heat);
      for (const look of looks.values()) {
        look?.update({ ...(play && open && play.look === look ? frameOf(play, open, heat) : { limit: 1, near: false }), playedSec, still });
      }
    },
    reset() { camera.reset(); if (!current()) leave(); },
    dispose() { off(); leave(); letGo(room, looks); },
  };
}
