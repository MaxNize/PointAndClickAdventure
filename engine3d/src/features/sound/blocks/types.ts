// Ein Klangbaustein. `world3d/<raum>/sounds.json` nennt ihn unter „sound“.
import type { Take } from "../dsp.ts";

/**
 * `hit` erklingt einmal, `loop` läuft durch, `floor` ist ein Schritt, `hall` der Nachhall des Raums, `music` die Musik.
 * Bei `hall` und `music` gilt je Raum höchstens einer.
 */
export type BlockKind = "hit" | "loop" | "floor" | "hall" | "music";

export type Block = {
  kind: BlockKind;
  /** Kurz, was man hört. Steht auf der Hörprobenseite. */
  about: string;
  seconds: number;
  /** Fassungen, die sich abwechseln, damit Wiederholtes nicht mechanisch klingt. Vorgabe 1 */
  variants?: number;
  /** Nur für ein Geräusch, das ein Drive anschaltet: Es erklingt erst, wenn der Drive so viele Sekunden ohne Pause an ist. Vorgabe 0 */
  after?: number;
  /** Lautstärke bei gain 1: Spitze bei `hit` und `floor`, Mittelwert (RMS) bei `loop` und `music` */
  level: number;
  /** Nur Schleifen: wie weit einzelne Spitzen über den Mittelwert ragen dürfen, bevor sie weich begrenzt werden. Vorgabe 7 */
  crest?: number;
  /** Abtastrate, Vorgabe RATE. Musik kommt mit der halben aus. */
  rate?: number;
  /** Ein oder zwei Kanäle */
  render(take: Take): Float32Array[];
};
export type BlockSet = Record<string, Block>;
