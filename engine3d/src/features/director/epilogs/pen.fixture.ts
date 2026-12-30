// Zeichenfläche für Tests: schreibt jeden Aufruf und jede Einstellung mit.
export function pen(width: number, height: number) {
  const log: string[] = [], show = (v: unknown) => (typeof v === "number" ? String(Math.round(v * 100) / 100) : String(v)), canvas = { width, height };
  const c = new Proxy({}, {
    get: (_, key) => (key === "canvas" ? canvas : (...args: unknown[]) => void log.push(`${String(key)} ${args.map(show).join(" ")}`.trim())),
    set: (_, key, value) => { log.push(`${String(key)}=${show(value)}`); return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { c, log, canvas };
}
