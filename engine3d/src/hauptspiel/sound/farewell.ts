// Klang des letzten Blicks, der Ankunft im Zimmer und des Abends dort. Alles baut auf den ersten Schnitt hin: Der Wind wird breiter, unter dem Kapitelnamen
// wächst ein Ton, die Glocke der Akademie schlägt, und mitten hinein bricht alles ab. Danach ist das Zimmer fast still.
// Wann etwas klingt, sagen die Marken in szenen.json, hier steht nur, was klingt und woher.
import { MathUtils } from "three/webgpu";
import { soundBoard } from "../../features/sound/board.ts";
import type { SceneCamera } from "../../features/director/scene.ts";
import type { WorldContext } from "../../world/context.ts";
import { markFlag } from "../../world/sceneSchema.ts";
import { BELL, BELL_AT } from "./ride.ts";
import { LEAP, towards } from "./timed.ts";

export const LAST = "erster-schnitt", ARRIVAL = "ankunft", EVENING = "box-verstecken";
/** Szene, Marke, Schlüssel in sounds.json, Herkunft. Der zweite Schlag der Glocke klingt beim Schnitt noch. Das macht den Schnitt hörbar. */
export const CUES = [
  { scene: LAST, mark: "glocke", key: "szene-glocke", from: "bell" }, { scene: LAST, mark: "name", key: "szene-schrift", from: "everywhere" }, { scene: LAST, mark: "glocke-schnitt", key: "szene-glocke", from: "bell" },
  { scene: ARRIVAL, mark: "flur", key: "szene-flur", from: "door" }, { scene: ARRIVAL, mark: "tuer-auf", key: "szene-tuer-auf", from: "door" }, { scene: ARRIVAL, mark: "tuer-zu", key: "szene-tuer-zu", from: "door" },
  { scene: EVENING, mark: "flur", key: "szene-flur", from: "door" }, { scene: EVENING, mark: "liegt", key: "szene-liegt", from: "everywhere" }, { scene: EVENING, mark: "zu", key: "szene-lade-zu", from: "everywhere" },
  { scene: EVENING, mark: "tuer-auf", key: "szene-tuer-auf", from: "door" }, { scene: EVENING, mark: "tuer-zu", key: "szene-tuer-zu", from: "door" },
] as const;
/** Ab dieser Marke wird der Wind in `SWELL` Sekunden breiter, bis zum Schnitt. */
export const WIND = "wind", SWELL = 7;
/** Anteil von Wind und Gras, `t` Sekunden nach der Marke */
export const partingAir = (t: number) => 1 + 0.7 * MathUtils.smoothstep(t, 0, SWELL);

export function createFarewellSound({ host, stage, camera }: Pick<WorldContext, "host" | "stage" | "camera">): SceneCamera {
  const { state, events } = host.runtime, { marks } = stage;
  let stop: (() => void) | undefined, heard = new Set<string>(), windy: number | undefined, clock = host.clock, leapt = false;
  const door = () => { const { frame, world } = stage.active, at = world.assets.find((a) => a.id === "tuer-zimmer")?.at; return at && frame.toWorld([at[0], at[1]], 1); };
  const from = { bell: () => towards(camera.position, BELL, BELL_AT), everywhere: () => ({}), door: () => { const at = door(); return at ? { at } : {}; } };
  const offs = [
    marks.onChange(() => {
      const now = CUES.filter(({ scene, mark }) => marks.names.has(markFlag(scene, mark))), fresh = now.filter(({ scene, mark }) => !heard.has(markFlag(scene, mark)));
      heard = new Set(now.map(({ scene, mark }) => markFlag(scene, mark)));
      windy = marks.names.has(markFlag(LAST, WIND)) ? (windy ?? host.clock) : undefined;
      // Nach einem Sprung holt es nichts nach.
      if (!leapt) for (const { key, from: where } of fresh) soundBoard.play({ key, ...from[where]() });
    }),
    events.on("cutsceneEnded", ({ cutscene, skipped }) => { if ((cutscene === ARRIVAL || cutscene === EVENING) && skipped) soundBoard.hush(); }),
  ];
  const air = () => (windy === undefined ? 1 : partingAir((host.clock - windy) / 1000));
  const leave = () => { stop?.(); stop = undefined; };
  return {
    update() {
      leapt = host.clock - clock > LEAP * 1000;
      clock = host.clock;
      if (state.cutscenes.includes(LAST)) stop ??= soundBoard.lead({ atCamera: true, level: (key) => (key === "wind" || key === "gras" ? air() : undefined) });
      else leave();
    },
    reset: leave,
    dispose() { leave(); for (const off of offs) off(); },
  };
}
