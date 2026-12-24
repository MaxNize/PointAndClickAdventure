// Schrittzyklus aus der zurückgelegten Strecke, damit Füße nicht gleiten und jeder Schritt genau einmal zählt.
export type Gait = {
  /** Anteil des Zyklus 0 bis 1. Bei 0 setzt der linke Fuß auf, bei 0,5 der rechte. */
  readonly phase: number;
  /** Zählt `meters` dazu und meldet jeden aufsetzenden Fuß. */
  advance(meters: number, onStep?: (foot: "l" | "r") => void): void;
  /** Nächster Schritt beginnt wieder links. */
  reset(): void;
};

/** `stride`: Meter je Zyklus aus zwei Schritten (`extras.stride`). */
export function createGait(stride: number): Gait {
  let walked = 0;
  const half = stride / 2;
  return {
    get phase() { return (walked / stride) % 1; },
    advance(meters, onStep) {
      const before = Math.floor(walked / half + 1e-9);
      walked += meters;
      for (let i = before + 1; i <= Math.floor(walked / half + 1e-9); i++) onStep?.(i % 2 ? "r" : "l");
    },
    reset() { walked = 0; },
  };
}
