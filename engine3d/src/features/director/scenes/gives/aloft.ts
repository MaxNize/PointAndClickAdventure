// Gehoben (`raise`, FA-E-41): Eine Hand liegt unter dem Gegenstand und trägt ihn, statt ihn von der Seite zu fassen. So bleibt er frei zu
// sehen, und der Unterarm verdeckt nicht das Gesicht. Wie weit vorn das geht, sagt die Länge des Arms: Vitas ist 33 cm lang.
import { MathUtils, Vector3 } from "three/webgpu";
import type { Arms, Grip } from "./hold.ts";

/** Weiter (m) vor den Schultern hält ihn niemand, näher auch nicht. */
const REACH = { least: 0.16, most: 0.42 } as const;
/** So weit ist der Arm gestreckt, ganz gerade wirkt er steif. So viel (m) reicht die Handfläche über das Handgelenk hinaus. */
const STRAIGHT = 0.95, PALM_AHEAD = 0.05;
/** Die Hand darunter, vom Halter aus [nach außen, nach oben, nach vorn]: Rücken der Hand und Finger. `sink`: So tief (m) sitzt er in der Hand, `closed`: Finger */
const UNDER = { out: [0.5, -0.85, -0.1], fingers: [0, 0.3, 1], sink: 0.02, closed: 0.8 } as const;

const turned = new Vector3();

/** Abstand (m) vor den Schultern, in dem die Hand noch hinkommt. `rise`: Höhe der Hand über den Schultern. Ohne Skelett eine Armlänge */
export function aheadOf({ arms }: Pick<Arms, "arms">, rise: number): number {
  if (!arms.length) return REACH.most;
  const long = Math.min(...arms.map((a) => a.long)) * STRAIGHT;
  return MathUtils.clamp(Math.sqrt(Math.max(0, long ** 2 - rise ** 2)) + PALM_AHEAD, REACH.least, REACH.most);
}

/** Führt einen seitlichen Griff im Bezug des Gegenstands unter ihn. `out`: die Seite der Hand auf der x-Achse, `end`: wo der Halter steht, `foot`: Höhe seines tiefsten Punkts, `share` 0 bis 1 */
export function putUnder(hold: Grip, out: number, end: number, foot: number, share: number): void {
  if (share <= 0) return;
  const [side, up, ahead] = UNDER.out, [, high, along] = UNDER.fingers;
  hold.at.lerp(turned.set(0, foot + UNDER.sink, 0), share);
  hold.out.lerp(turned.set(out * side, up, -end * ahead), share).normalize();
  hold.fingers.lerp(turned.set(0, high, -end * along).normalize(), share).normalize();
  hold.closed *= MathUtils.lerp(1, UNDER.closed, share);
}
