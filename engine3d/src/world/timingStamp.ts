// Zeit eines Klicks für den Kern (FA-E-63): `after` in den Befehlen `hit` und `call`, Millisekunden seit dem letzten `tick`.
import type { Room3D } from "./schema.ts";

/** Weiter weg vom letzten Bild liegt kein echter Klick, das ist dann eine andere Uhr. */
const EARLIEST = -100, LATEST = 300;

/** Verschiebung eines Zeitspiels in diesem Raum, ohne eigenes Bild keine */
export const lagOf = ({ timings }: Pick<Room3D, "timings">, timing: string) => timings[timing]?.lagMs ?? 0;
/** `stamp`: `event.timeStamp`. `frameAt`: `document.timeline.currentTime` des Bildes, in dem der Kern zuletzt Zeit bekam */
export const afterOf = (stamp: number, frameAt: number, lagMs: number) => Math.min(LATEST, Math.max(EARLIEST, stamp - frameAt)) - lagMs;
