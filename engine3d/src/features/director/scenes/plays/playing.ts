// Was jeder Baustein einer Szene (szenen.json, `plays`) kann (FA-E-41). Er läuft allein nach der Uhr des Spielkerns.
import { curveAt, type Curve, type Scene } from "../../../../world/sceneSchema.ts";
import { valueAt } from "../curve.ts";

/** Sekunden seit einer Marke, ohne Namen seit Beginn der Szene. `undefined`: noch nicht erreicht. Am Endstand (`stay`) unendlich */
export type Since = (mark: string | undefined) => number | undefined;
export type PlayNow = {
  since: Since;
  /** Sekunden seit dem letzten Bild auf der Uhr des Kerns, im Menü 0 */ dt: number;
  /** Sekunden seit Beginn der Szene */ t: number;
  /** Die Szene wartet noch auf ihren Raum. */ waits?: boolean;
  /** Belichtung dieses Bildes, erst gerechnet, wenn jemand fragt */ exposure(): number;
};
export type PlayEnd = {
  /** Das Bild schneidet, es gibt keinen Übergang. */ cut: boolean;
  /** Szene desselben Raums, die im selben Bild anschließt. Was sie weiterführt, bleibt stehen. */ next: Scene | undefined;
};
export type Playing = { update(now: PlayNow): void; end(how: PlayEnd): void };

/** Wert einer Kurve. `undefined`: Ihre Marke ist noch nicht erreicht. `mark`: Marke des Bausteins */
export function curveNow(curve: Curve, mark: string | undefined, since: Since): number | undefined {
  const { mark: own, keys } = curveAt(curve, mark), t = since(own);
  return t === undefined ? undefined : valueAt(keys, t);
}
