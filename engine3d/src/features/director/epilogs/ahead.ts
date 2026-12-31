// Zeichnet in Stücken (FA-E-79): Ein ganzes Schattenbild hielte die Grafik 80 bis 220 ms an, vor allem wegen der weichen Ränder. Verteilt auf
// viele Bilder merkt es niemand, und es kommt dasselbe heraus, Punkt für Punkt.

/** Stücke je Bild: in Ruhe, und wenn jemand schon auf das Bild wartet */
export const PACE = { calm: 1, wanted: 3 } as const;

/** Eine Zeichnung, die nach und nach entsteht. `key` sagt, welche. */
export function createJob() {
  let key: string | undefined, steps: Iterator<void> | undefined;
  const drop = () => { steps?.return?.(); steps = key = undefined; };
  return {
    get busy() { return steps !== undefined; },
    /** Eine andere, halb fertige Zeichnung fällt weg. */
    start(next: string, draw: () => Iterable<void>) {
      if (next === key) return;
      drop();
      key = next; steps = draw()[Symbol.iterator]();
    },
    /** Zeichnet höchstens `count` Stücke weiter */
    work(count: number) { for (let i = 0; steps && i < count; i++) if (steps.next().done) steps = undefined; },
    done: (wanted: string) => wanted === key && !steps,
    drop,
  };
}
