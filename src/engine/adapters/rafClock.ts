// Browser-Adapter für den Port `Clock` (FA-E-07, Engine-Konzept: Schichten). Ein Frame je requestAnimationFrame.
import type { Clock } from "../core/runtime/clock.ts";

export const rafClock: Clock = {
  start(onFrame) {
    let last: number | undefined;
    let handle = 0;
    const frame = (now: number) => {
      onFrame(last === undefined ? 0 : now - last);
      last = now;
      handle = requestAnimationFrame(frame);
    };
    handle = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(handle);
  },
};
