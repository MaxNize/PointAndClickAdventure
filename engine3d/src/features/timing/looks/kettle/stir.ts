// Wie der Löffel rührt (FA-E-64), ohne Browser: so schnell und so herum, wie es die Daten sagen, auf Wunsch mit einem anderen Löffel. Er läuft
// weich an und aus. Zum Tausch hält er an, der eine geht hinaus, dann kommt der andere.
import type { StirAct, StirPace } from "../../../../world/timingSchema.ts";

const TURN = 2 * Math.PI;
const soft = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const toward = (from: number, to: number, most: number) => from + Math.min(most, Math.max(-most, to - from));

export function createStir({ turnSec, startSec, swapSec }: StirPace) {
  const pull = TURN / turnSec / startSec;
  let angle = 0, speed = 0, swap = 0;
  return {
    /** Weg um den Kessel (rad), plus ist rechts herum */
    get angle() { return angle; },
    /** Tempo (rad/s) */
    get speed() { return speed; },
    /** Wie weit der eigene und der andere Löffel aus dem Sud gehoben sind, 0 bis 1 */
    get own() { return soft(swap * 2); },
    get other() { return soft(2 - swap * 2); },
    /** `act`: was gerührt werden soll, ohne steht er still */
    update(dt: number, act?: StirAct) {
      const goal = act ? Number(act.tool !== undefined) : Math.round(swap), changing = swap !== goal, last = speed;
      speed = toward(speed, changing || !act ? 0 : TURN / act.turnSec, pull * dt);
      angle += ((last + speed) / 2) * dt;
      if (changing && speed === 0) swap = toward(swap, goal, dt / swapSec);
    },
  };
}
export type Stir = ReturnType<typeof createStir>;
