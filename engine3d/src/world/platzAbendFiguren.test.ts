// Zwei feste Modelle am Abendplatz, ohne Browser: Jedes hat Platz und Blick seiner Figur, und nie sind beide zugleich da.
import assert from "node:assert/strict";
import test from "node:test";
import { evalCondition, initialState } from "@engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { flowsOf, markTime, shotStarts, type Flow } from "../features/director/scenes/flow.ts";
import { activeOf, placeAt } from "../features/director/scenes/plays/walk.ts";
import { yawTo } from "./follow.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { PlayOf } from "./sceneSchema.ts";

const { worlds, content } = loadGame(GAMES.kapitel3), world = worlds.get("platz-abend")!, room = content.rooms.get("platz-abend")!.def, SCENE = "s6w5-a", scene = world.scenes[SCENE]!;
/** Modell, seine Figur und die erste Einstellung, in der man es sieht */
const PAIRS = [{ part: "figur-1", who: "cognitio-gutta-professor", shot: 10 }, { part: "figur-2", who: "assentior-atramentum", shot: 12 }] as const;
const FLAGS = ["a", "a2", "a3", "a4", "a5", "b", "c", "m", "frueher"].map((f) => `k3.platz.${f}`);

type When = Parameters<typeof evalCondition>[0];
const holds = (when: When | undefined, flags: Iterable<string>) => when === undefined || evalCondition(when, { ...initialState(), flags: new Set(flags) });
const still = (part: string, flags: Iterable<string>) => holds(room.parts![part]!.visibleIf, flags);
const alive = (who: string, flags: Iterable<string>) => room.characters!.some((c) => c.character === who && holds(c.visibleIf, flags));
const flagsAt = (flow: Flow, t: number) => flow.events.reduce((set, e) => { if (e.t <= t + 1e-6) { if (e.kind === "set") set.add(e.name); if (e.kind === "clear") set.delete(e.name); } return set; }, new Set<string>());
const flows = flowsOf(content, "cutscene", SCENE), startOf = (flow: Flow, shot: number) => shotStarts(scene, (m) => markTime(scene, m, flow))[shot]!;

test("FA-E-32: In keinem Zustand des Abendplatzes stehen eine Figur und ihr festes Modell zugleich da", () => {
  for (let n = 0; n < 1 << FLAGS.length; n++) {
    const flags = FLAGS.filter((_, i) => n & (1 << i));
    for (const { part, who } of PAIRS) assert.ok(!(still(part, flags) && alive(who, flags)), `${part} und ${who} zugleich bei ${flags.join(", ")}`);
  }
});

test("FA-E-32: Zwischen Figur und festem Modell wechselt der Abendplatz nur außerhalb des Bildes, und nie fehlen beide", () => {
  assert.ok(flows.length > 0);
  for (const flow of flows) for (const { part, who, shot } of PAIRS) {
    const from = startOf(flow, shot), swap = flow.events.find((e) => e.kind === "set" && still(part, flagsAt(flow, e.t)))!.t;
    assert.ok(swap <= from, `${part} kommt erst ${(swap - from).toFixed(1)} s nach dem Schnitt`);
    // Die Einstellung davor zeigt keinen von beiden
    assert.ok(swap >= startOf(flow, shot - 1) - 0.1, `${part} steht schon in der Einstellung vor dem Schnitt davor`);
    for (const { t } of flow.events) assert.ok(still(part, flagsAt(flow, t)) !== alive(who, flagsAt(flow, t)), `${who} bei ${t.toFixed(1)} s`);
  }
});

test("FA-E-32: Jedes feste Modell am Abendplatz steht und blickt wie seine Figur", () => {
  for (const flow of flows) for (const { part, who, shot } of PAIRS) {
    const t = startOf(flow, shot) + 1, asset = world.assets.find((a) => a.id === `platz-abend-${part}`)!, [x, z] = asset.at!.map((v) => v * U) as [number, number];
    const plays = scene.plays!.filter((p): p is PlayOf<"figure"> => p.do === "figure" && p.who === who), since = (mark?: string) => { const at = markTime(scene, mark, flow); return at === undefined || at > t ? undefined : t - at; };
    const home = room.characters!.find((c) => c.character === who)!, play = plays.length ? activeOf(plays, since) : undefined, [px, pz] = play ? placeAt(play, since(play.mark) ?? -1) : [home.x * U, home.y * U];
    assert.ok(Math.hypot(px - x, pz - z) < 0.005, `${part} steht ${Math.hypot(px - x, pz - z).toFixed(3)} m neben ${who}`);
    const other = scene.plays!.find((p): p is PlayOf<"figure"> => p.do === "figure" && p.who === "player")!.points.at(-1)!, yaw = play ? (yawTo(other[0]! - px, other[1]! - pz) * 180) / Math.PI : home.facing === "left" ? -90 : 90;
    assert.ok(Math.abs(asset.rotationY! - yaw) < 0.5, `${part} blickt nach ${asset.rotationY} statt ${yaw.toFixed(1)} Grad`);
  }
});
