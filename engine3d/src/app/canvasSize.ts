// Größe der Zeichenfläche in echten Bildpunkten des Schirms. Beim Ziehen am Fensterrand streckt der Browser das letzte Bild,
// erst nach einer kurzen Ruhe gilt die neue Größe. Umgebaut wird nur unmittelbar vor einem Bild: Eine neue Größe leert die
// Zeichenfläche, und bei gebremster Bildrate stünde sie sonst einen Takt lang schwarz da.
export type Size = readonly [width: number, height: number];

/** So lange (ms) muss die Größe ruhen. */
export const SETTLE_MS = 150;

const pixelsOf = ({ devicePixelContentBoxSize: exact, contentRect: { width, height } }: ResizeObserverEntry): Size =>
  exact?.[0] ? [exact[0].inlineSize, exact[0].blockSize] : [Math.round(width * devicePixelRatio), Math.round(height * devicePixelRatio)];

export type CanvasSize = {
  /** Zuletzt übernommene Größe. Erst nach `ready` gültig. */
  readonly now: Size;
  readonly ready: Promise<void>;
  /** Übernimmt eine Größe, die sich beruhigt hat. `true`, wenn sie neu ist. */
  settle(): boolean;
  dispose(): void;
};

export function watchCanvasSize(canvas: HTMLCanvasElement): CanvasSize {
  let now: Size = [0, 0], seen: Size = now, settled = false, timer: ReturnType<typeof setTimeout> | undefined;
  const { promise: ready, resolve } = Promise.withResolvers<void>();
  const take = (next: Size) => {
    // Ohne Fläche: verkleinertes Fenster, oder das Element zieht gerade um.
    if (!next[0] || !next[1]) return;
    clearTimeout(timer);
    seen = next;
    settled = false;
    if (!now[0]) { now = next; resolve(); return; }
    const same = seen[0] === now[0] && seen[1] === now[1];
    // Bis dahin beschnitten statt verzerrt
    canvas.style.objectFit = same ? "" : "cover";
    if (!same) timer = setTimeout(() => { settled = true; }, SETTLE_MS);
  };
  const observer = new ResizeObserver((entries) => take(pixelsOf(entries.at(-1)!)));
  // Meldet auch den Wechsel auf einen Schirm mit anderer Skalierung. Safari kennt diesen Kasten nicht, dort hilft `resize`.
  let off = () => {};
  try { observer.observe(canvas, { box: "device-pixel-content-box" }); } catch {
    const again = () => { observer.unobserve(canvas); observer.observe(canvas); };
    again();
    window.addEventListener("resize", again);
    off = () => window.removeEventListener("resize", again);
  }
  return {
    get now() { return now; }, ready,
    settle() {
      if (!settled) return false;
      settled = false;
      now = seen;
      canvas.style.objectFit = "";
      return true;
    },
    dispose() { clearTimeout(timer); observer.disconnect(); off(); },
  };
}
