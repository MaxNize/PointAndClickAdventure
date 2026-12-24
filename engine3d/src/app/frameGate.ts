// Bildtakt: 30 und 60 sind Grenzen. Gezeichnet wird jedes n-te Bild des Schirms, das der Grenze am nächsten kommt. So sind alle
// Abstände gleich lang: 60 heißt bei 60 und 120 Hz genau 60, bei 144 Hz 72, bei 75 Hz 75. „unbegrenzt“ zeichnet jedes Bild des Schirms.
export type FrameLimit = 30 | 60 | "unbegrenzt";
export type FrameGate = {
  /** Zeit seit dem letzten gezeichneten Bild in ms, `undefined`: dieses auslassen. Es geht keine Zeit verloren. */
  tick(now: number, limit: FrameLimit): number | undefined;
};

export function createFrameGate(start: number): FrameGate {
  let drawn = start, before = start, period = 1000 / 60;
  return {
    tick(now, limit) {
      // Kürzester Abstand der letzten Zeit: So schnell läuft der Schirm, auch wenn das Zeichnen gerade länger dauert.
      const gap = now - before;
      before = now;
      if (gap > 0) period = Math.min(gap, period * 1.02);
      const since = now - drawn;
      // Etwas mehr als ein halber Takt Spiel: Bei 75 Hz läge die Grenze sonst genau auf einem Bild, und der Takt wackelte.
      if (limit !== "unbegrenzt" && since < 1000 / limit - period * 0.55) return undefined;
      drawn = now;
      return Math.max(0, since);
    },
  };
}
