// Nur für Tests in Node: Beschriftungen des Graukastens malen auf ein Canvas, hier auf eins ohne Bild.
export function noCanvas(t: { after(fn: () => void): void }): void {
  const context = new Proxy({}, { get: (_, key) => (key === "measureText" ? () => ({ width: 40 }) : () => undefined), set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => context, width: 0, height: 0 }) } });
  t.after(() => { delete (globalThis as { document?: unknown }).document; });
}
