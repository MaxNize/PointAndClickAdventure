// Zeit einer Bewegung: Tempo, Pause, Einzelbild, Schleife. Eigene Uhr neben dem Rig, damit die Zeitleiste jede Stelle kennt.
import { clamp } from "./address.ts";

/** Ein Einzelbild in Sekunden, wie in den Clips der Figuren */
export const FRAME = 1 / 30;

export type Clock = {
  readonly time: number;
  readonly duration: number;
  readonly paused: boolean;
  /** Neue Bewegung von vorn oder ab `at` */
  start(duration: number, at?: number): void;
  setLoop(loop: boolean): void;
  setPaused(paused: boolean): void;
  /** Springt an eine Stelle und hält dort an */
  seek(time: number): void;
  /** Vor oder zurück um ganze Einzelbilder, hält an */
  step(frames: number): void;
  /** Echte Sekunden vergehen. Ergebnis: Sekunden der Bewegung, 0 in der Pause und am Ende ohne Schleife. */
  advance(seconds: number, tempo: number): number;
};

export function createClock(): Clock {
  let time = 0, duration = 1, loop = true, paused = false;
  const turn = (t: number) => (loop ? ((t % duration) + duration) % duration : clamp(t, 0, duration));
  return {
    get time() { return time; },
    get duration() { return duration; },
    get paused() { return paused; },
    start(length, at = 0) { duration = Math.max(1e-3, length); time = clamp(at, 0, duration); },
    setLoop(next) { loop = next; },
    setPaused(next) {
      // Am Ende stehen geblieben: „Abspielen“ beginnt von vorn
      if (!next && !loop && time >= duration) time = 0;
      paused = next;
    },
    seek(to) { time = clamp(to, 0, duration); paused = true; },
    step(frames) { time = turn(Math.round(time / FRAME + frames) * FRAME); paused = true; },
    advance(seconds, tempo) {
      if (paused) return 0;
      const gone = loop ? seconds * tempo : Math.min(seconds * tempo, duration - time);
      time = turn(time + gone);
      if (!loop && time >= duration) paused = true;
      return gone;
    },
  };
}
