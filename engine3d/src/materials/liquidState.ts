// Zustand einer Flüssigkeit je Netz. `src/world/liquids.ts` schreibt ihn, das Material (liquid.ts) liest ihn beim Zeichnen.
// Er steht nicht in `userData`: `clone` kopiert das als JSON, dann fröre eine Kopie auf dem alten Stand ein.
import { Color, Vector3, Vector4, type Object3D } from "three";

export type LiquidState = {
  /** Oberfläche als Ebene im Bezug der Netzpunkte: xyz Normale, w Abstand. Darüber ist nichts mehr. */ readonly level: Vector4;
  /** Achse des Gefäßes (x, z) und sein Radius an der Oberfläche, im selben Bezug. Null: unbekannt. */ readonly open: Vector3;
  readonly second: Color;
  /** Anteil der zweiten Farbe, 0 bis 1. */ mix: number;
  /** Uhr der Schlieren in Sekunden. */ time: number;
};

const make = (): LiquidState => ({ level: new Vector4(0, 1, 0, 1e3), open: new Vector3(), second: new Color(1, 1, 1), mix: 0, time: 0 }), states = new WeakMap<Object3D, LiquidState>();
/** Für Netze ohne Eintrag: voll, ungemischt, ohne Rand. */
export const PLAIN_LIQUID: Readonly<LiquidState> = make();
export const readLiquid = (object: Object3D | null): Readonly<LiquidState> => (object && states.get(object)) || PLAIN_LIQUID;
/** Legt den Zustand beim ersten Mal an. */
export function liquidState(object: Object3D): LiquidState {
  let state = states.get(object);
  if (!state) states.set(object, (state = make()));
  return state;
}
