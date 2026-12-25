// Klang der Eröffnung. Die Größe kippt auch im Ohr: Aus dem Ticken eines Insekts auf Papier werden Tritte aus Holz und Eisen, allein
// nach dem Abstand der Linse. Wind, Gras und das Innere des Gefährts folgen dem Ort der Kamera, deshalb passt jede Fassung der Fahrt.
import { MathUtils } from "three/webgpu";
import type { V3 } from "../../features/director/track.ts";
import { soundBoard, type Note } from "../../features/sound/board.ts";
import type { Spot } from "../../features/sound/mixer.ts";
import { heightAt, SCHOOL } from "../forecourt/plan.ts";
import { cartAt, valueAt, type Cut } from "../opening/ride.ts";
import { dueIn, towards, type Timed } from "./timed.ts";

const { clamp, lerp, smoothstep } = MathUtils;
/** Ab hier (m) ist es ganz Insekt, bis hier ganz Gefährt */
const TINY = 150, HUGE = 18;
/** Ein Tritt klingt aus höchstens so vielen Metern, dahinter wächst der Abstand nur noch zu einem Drittel. */
const REACH = 10;
/** Drei Füße setzen fast zugleich auf, hörbar nacheinander (s) */
const SPREAD = 0.017;
/** Die Glocke der Akademie, so weit weg wie die Linse sie hört */
export const BELL = { x: SCHOOL.at[0], y: 30, z: SCHOOL.at[1] }, BELL_AT = 30;

export type Air = Record<"wind" | "gras" | "incendium" | "szene-streifen" | "szene-innen" | "gefaehrt-kuehlt", number>;
/** Anteil je Dauerklang zur Zeit `t`. `speed`: Tempo der Kamera (m/s) */
export function airAt(cut: Cut, t: number, eye: Spot, speed: number): Air {
  const { marks } = cut, [x, z] = cartAt(cut, t), far = Math.hypot(eye.x - x, eye.z - z), open = valueAt(cut.open, t);
  const under = (1 - smoothstep(far, 2.4, 4.4)) * (1 - smoothstep(eye.y, 0.9, 1.5)), inside = t > marks.halt ? 0 : (1 - smoothstep(far, 3.4, 6)) * smoothstep(eye.y, 1.5, 1.85);
  const outside = (1 - 0.5 * under) * (1 - 0.75 * inside), low = 1 - smoothstep(eye.y - heightAt(eye.x, eye.z), 0.4, 1.5);
  return {
    wind: smoothstep(t, 0, 3) * lerp(0.3, 1, open) * outside, gras: open * outside,
    "szene-streifen": low * clamp((speed - 0.4) / 8, 0, 1) ** 0.7, "szene-innen": inside,
    incendium: 1 + 0.5 * inside, "gefaehrt-kuehlt": smoothstep(t, marks.halt + 3, marks.halt + 5),
  };
}
/** Ein Fuß setzt `far` Meter weit weg auf: Anteil und Tonhöhe des Insekts und des Gefährts */
export function treadAt(far: number) {
  const tiny = clamp(Math.log(Math.max(1, far) / HUGE) / Math.log(TINY / HUGE), 0, 1), angle = (tiny * Math.PI) / 2;
  return { insect: { gain: Math.sin(angle), rate: lerp(0.5, 1, tiny) }, cart: { gain: Math.cos(angle), rate: lerp(1, 1.7, tiny) } };
}
export type RideCue = { key: string; where: "cart" | "school" } | { walks: "mother" | "vita"; share: number };
/** Ankunft: Glocke, Hinknien, Tür und zwei Paar Schritte, während der Panzer sie verdeckt */
export function ridePlan({ marks: { sign, halt, alight } }: Pick<Cut, "marks">): Timed<RideCue>[] {
  const walk = (walks: "mother" | "vita", from: number, gap: number, count: number): Timed<RideCue>[] => Array.from({ length: count }, (_, i) => ({ at: from + i * gap, do: { walks, share: (i + 1) / count } }));
  return [
    { at: sign[0] - 0.2, do: { key: "szene-glocke", where: "school" } }, { at: halt, do: { key: "szene-kniet", where: "cart" } }, { at: alight - 2.7, do: { key: "szene-tuer", where: "cart" } },
    ...walk("mother", alight - 1.75, 0.56, 5), ...walk("vita", alight - 1.5, 0.45, 6),
  ];
}

export type RideSound = ReturnType<typeof createRideSound>;
export function createRideSound(cut: Cut, step: (who: "mother" | "vita", share: number) => void) {
  const plan = ridePlan(cut), last = { x: 0, y: 0, z: 0 };
  let air = airAt(cut, 0, { x: 0, y: 50, z: 200 }, 0), then = 0, next = 0, clock = 0, creaks = 0, seen = false;
  let stop: (() => void) | undefined = soundBoard.lead({ atCamera: true, level: (key) => air[key as keyof Air] });
  const cartSpot = (t: number): Spot => { const [x, z] = cartAt(cut, t); return { x, y: 1.5, z }; };
  return {
    update(t: number, dt: number, [x, y, z]: Readonly<V3>) {
      const eye = { x, y, z }, speed = seen && dt > 0 ? Math.hypot(x - last.x, y - last.y, z - last.z) / dt : 0;
      Object.assign(last, eye); seen = true; clock += dt;
      air = airAt(cut, t, eye, Math.min(12, speed));
      for (const cue of dueIn(plan, then, t)) {
        if ("walks" in cue) step(cue.walks, cue.share);
        else soundBoard.play({ key: cue.key, ...(cue.where === "school" ? towards(eye, BELL, BELL_AT) : { at: cartSpot(t) }) });
      }
      then = t;
    },
    /** Ein Fuß setzt bei `at` auf. */
    tread(at: Spot, front: boolean) {
      const eye = { ...last }, far = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z), { insect, cart } = treadAt(far), when = Math.max(clock, next), delay = when - clock, muffled = 1 - 0.8 * air["szene-innen"];
      next = when + SPREAD;
      const say = (key: string, sound: { gain: number; rate: number }, from: { at: Spot; gain: number }) => { if (sound.gain > 0.02) soundBoard.play({ key, at: from.at, gain: sound.gain * from.gain * muffled, rate: sound.rate, delay } satisfies Note); };
      say("szene-insekt", insect, towards(eye, at, 4));
      say("szene-tritt", cart, { at: towards(eye, at, far < REACH ? far : REACH + (far - REACH) / 3).at, gain: 1 });
      if (front && far < 9 && creaks++ % 2 === 0) say("szene-knarrt", { gain: 1, rate: 1 }, { at: { ...at, y: 1.6 }, gain: 1 });
    },
    /** Nach einem Sprung passt nichts mehr, was noch klingt. */
    jump(t: number) { then = t; next = clock; seen = false; soundBoard.hush(); },
    leave() { stop?.(); stop = undefined; },
  };
}
