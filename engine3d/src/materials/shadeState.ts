// Stand einer Figur im Schatten (FA-E-96), ohne Shader und ohne Netze. Drei Fronten laufen je einmal von 0 bis 1: aufgetragen (`on`), vom
// Licht genommen (`lift`), aus Angst zerbrochen (`crumble`). Ohne Front, bei „Bewegung verringern“, blendet nur `fade`.
import { Vector3 } from "three";

export type ShadeLevels = { on: number; lift: number; crumble: number; /** Deckt das Ganze so weit, ohne Front */ fade: number };
/** Was am Netz steht, dasselbe Objekt an allen einer Figur. Orte und Längen (m) in Bindehaltung. */
export type Shade = ShadeLevels & { hands: readonly [Vector3, Vector3]; eyes: Vector3; height: number; /** weitester Weg von den Händen, Anteil der Höhe */ reach: number };
export const createShade = (): Shade => ({ ...GONE, hands: [new Vector3(0, 1, 0), new Vector3(0, 1, 0)], eyes: new Vector3(0, 1.6, 0), height: 1.7, reach: 1.2 });

type Front = "on" | "lift" | "crumble";
/** Dauer (s) je Front, und ohne Front (wie beim Auflösen) */
export const SHADE_SEC: Readonly<Record<Front, number>> = { on: 1.5, lift: 0.9, crumble: 2.4 }, CALM_SEC = 1;
const GONE: ShadeLevels = { on: 0, lift: 0, crumble: 0, fade: 1 }, HIDDEN: ShadeLevels = { ...GONE, on: 1 };

/** So viel der Figur ist gedeckt, über alles gemittelt */
export const coveredBy = ({ on, lift, crumble, fade }: ShadeLevels): number => on * (1 - lift) * (1 - crumble) * fade;

export type ShadeRun = {
  readonly levels: ShadeLevels;
  /** Trägt die Figur die Fassung? Auch noch, solange das Ende läuft. */ readonly worn: boolean;
  /** Was gelten soll. Ein neuer Beginn während des Endes fängt vorn an. */
  aim(hidden: boolean, how: { fear: boolean; calm: boolean; /** sofort am Ziel */ snap: boolean }): void;
  advance(dtSec: number, calm: boolean): void;
};

export function createShadeRun(): ShadeRun {
  const levels = { ...GONE };
  let front: Front | undefined, hidden = false, fading = false;
  const arrive = () => { front = undefined; fading = false; Object.assign(levels, hidden ? HIDDEN : GONE); };
  const begin = (fear: boolean, calm: boolean) => {
    if (hidden) Object.assign(levels, calm ? { ...HIDDEN, fade: 0 } : GONE);
    front = hidden ? "on" : fear ? "crumble" : "lift";
    fading = calm || levels.fade < 1;
  };
  /** Ohne Front weiter: Was gedeckt war, bleibt so weit gedeckt. */
  const settle = () => { Object.assign(levels, { ...HIDDEN, fade: coveredBy(levels) }); fading = true; };
  return {
    levels,
    get worn() { return hidden || front !== undefined; },
    aim(next, { fear, calm, snap }) {
      if (next !== hidden) { hidden = next; begin(fear, calm); }
      if (snap) arrive();
    },
    advance(dtSec, calm) {
      if (!front) return;
      if (calm && !fading) settle();
      if (fading) levels.fade = Math.min(1, Math.max(0, levels.fade + (hidden ? dtSec : -dtSec) / CALM_SEC));
      else levels[front] = Math.min(1, levels[front] + dtSec / SHADE_SEC[front]);
      if (fading ? levels.fade === (hidden ? 1 : 0) : levels[front] >= 1) arrive();
    },
  };
}
