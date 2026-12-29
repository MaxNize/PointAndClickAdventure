// Wie tief die Hüfte sinkt, damit beide Beine zum Boden reichen (feet.ts). Löst sich der hintere Fuß oder setzt einer weit
// hinten auf, ändert sich der Bedarf von einem Bild aufs andere. Die Hüfte folgt ihm deshalb mit begrenztem Tempo hinab und
// an einer Feder hinauf. Alles als Formel über der Zeit, damit es bei jeder Bildrate gleich aussieht.

/** Tiefer (m) sinkt sie nie. Reicht das hintere Bein auch dann nicht, hebt sich sein Fuß früher ab, wie beim schnellen Gehen. */
export const MAX_DROP = 0.05;
/** Bis hier (m) gilt der Bedarf genau, darüber nähert er sich weich der Grenze. */
const EXACT = 0.03;
/** Schneller (m/s) sinkt sie nicht. */
const SINK = 0.5;
/** Feder zurück nach oben (1/s), kritisch gedämpft */
const RISE = 11;
/** Mit höchstens so viel Schwung (m/s) nach unten beginnt der Weg hinauf. */
const MOMENTUM = 0.12;

const limited = (need: number) => (need <= EXACT ? Math.max(0, need) : MAX_DROP - (MAX_DROP - EXACT) * Math.exp((EXACT - need) / (MAX_DROP - EXACT)));

export type HipDrop = {
  /** `need`: so viel fehlt dem Bein, das am weitesten reichen muss, in Metern. Gibt zurück, wie tief die Hüfte steht. */
  update(dt: number, need: number): number;
  reset(): void;
};

export function createHipDrop(): HipDrop {
  let low = 0, speed = 0;
  return {
    update(dt, need) {
      if (!(dt > 0)) return low;
      const to = Math.min(limited(need), low + SINK * dt), gap = low - to, pull = speed + RISE * gap, e = Math.exp(-RISE * dt), free = to + (gap + pull * dt) * e;
      if (free >= to) { speed = (speed - RISE * pull * dt) * e; low = Math.min(MAX_DROP, free); } else { speed = Math.min(MOMENTUM, -gap / dt); low = to; }
      return low;
    },
    reset() { low = speed = 0; },
  };
}
