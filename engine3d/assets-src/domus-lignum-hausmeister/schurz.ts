// Die Schürze weicht den Schenkeln aus. In der Lieferung tragen vier Gelenke am Becken sie, im Gang drehen sie mit den Beinen.
// Dieselbe Regel gilt hier für neue Haltungen, etwas weiter, weil beide Knie zugleich gebeugt sind. Den Schwung gibt die Laufzeit.
import { Euler } from "three";
import type { Side, Stage } from "../kit/import/poseStage.ts";

const DEGREES = 180 / Math.PI, ROOM = 1.1;
/** Anteil am linken und am rechten Schenkel, Neigung zur Seite, kleinster Winkel */
const PANELS = [{ l: 0.48, r: 0, side: 0.38, least: 4 }, { l: 0.66, r: 0.43, side: 0.15, least: 4 }, { l: 0.43, r: 0.66, side: -0.15, least: 4 }, { l: 0, r: 0.48, side: -0.38, least: 4 }] as const;

/** Schenkel nach vorn in Grad, gegen das Becken */
const forward = (stage: Stage, s: Side) => Math.max(0, -new Euler().setFromQuaternion(stage.bone(`thigh_${s}`).quaternion, "YXZ").x * DEGREES);

/** Nach den Beinen aufrufen. Das Gelenk steht danach so weit vor, dass kein Schenkel durch den Stoff tritt. */
export function hangApron(stage: Stage): void {
  const l = forward(stage, "l"), r = forward(stage, "r");
  PANELS.forEach((p, n) => {
    const out = Math.max(p.least, p.l * l * ROOM, p.r * r * ROOM);
    stage.turn(`schuerze_${n}`, -out, 0, -p.side * (n < 2 ? l : r));
  });
}
