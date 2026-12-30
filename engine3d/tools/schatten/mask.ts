// Schwarzweißbild eines Umrisses: Dreiecke füllen, schmale Ritzen schließen, kleine Flecken und Löcher entfernen. Rechnet nur.
export type P = readonly [number, number];
/** `data` hat eine 1 je gefülltem Bildpunkt, Zeile 0 ist oben. */
export type Mask = { width: number; height: number; data: Uint8Array };

export const blank = (width: number, height: number): Mask => ({ width, height, data: new Uint8Array(width * height) });

/** Bildpunkte `from` bis `to` (Grenzen in Bildpunkten, gezählt wird die Mitte) einer Zeile. */
export function span({ width, data }: Mask, row: number, from: number, to: number, value = 1): void {
  const first = Math.max(0, Math.ceil(from - 0.5)), last = Math.min(width - 1, Math.ceil(to - 0.5) - 1);
  if (last >= first) data.fill(value, row * width + first, row * width + last + 1);
}

/** Schnittpunkte einer waagerechten Linie mit einem Ring, ungeordnet. */
export function crossings(ring: readonly P[], y: number): number[] {
  const hits: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
    if (ay <= y !== by <= y) hits.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
  }
  return hits;
}

/** Füllt ein Dreieck. Mehrere übereinander ergeben zusammen den Schatten. */
export function fillTriangle(mask: Mask, t: readonly [P, P, P]): void {
  const ys = t.map((p) => p[1]), first = Math.max(0, Math.floor(Math.min(...ys))), last = Math.min(mask.height - 1, Math.ceil(Math.max(...ys)));
  for (let row = first; row <= last; row++) {
    const hits = crossings(t, row + 0.5);
    if (hits.length === 2) span(mask, row, Math.min(...hits), Math.max(...hits));
  }
}

/** Füllt mehrere Ringe nach der Gerade-ungerade-Regel: Ein Ring im Ring ist ein Loch. */
export function fillRings(mask: Mask, rings: readonly (readonly P[])[]): void {
  for (let row = 0; row < mask.height; row++) {
    const hits = rings.flatMap((r) => crossings(r, row + 0.5)).sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) span(mask, row, hits[i], hits[i + 1]);
  }
}

/** Jeder Punkt mit `value` im Umkreis `radius` färbt auch seine Nachbarn. */
function spread(mask: Mask, radius: number, value: 0 | 1): Mask {
  const { width, height, data } = mask, out: Mask = { width, height, data: data.slice() }, edge = (i: number) => data[i] === value && [i - 1, i + 1, i - width, i + width].some((k) => data[k] !== value);
  for (let i = 0; i < data.length; i++) {
    if (!edge(i)) continue;
    const row = Math.floor(i / width), x = (i % width) + 0.5;
    for (let d = -radius; d <= radius; d++) if (row + d >= 0 && row + d < height) { const w = Math.sqrt(radius * radius - d * d) + 0.01; span(out, row + d, x - w, x + w, value); }
  }
  return out;
}

/** Schließt Ritzen, die schmaler sind als zweimal `radius` Bildpunkte. Der äußere Rand bleibt, wo er war. */
export const close = (mask: Mask, radius: number): Mask => (radius < 1 ? mask : spread(spread(mask, radius, 1), radius, 0));

/** Kehrt jede zusammenhängende Fläche von `value` um, die weniger als `least` Bildpunkte hat. */
export function drop(mask: Mask, value: 0 | 1, least: number): Mask {
  const { width, height, data } = mask, out = data.slice(), seen = new Uint8Array(data.length);
  for (let start = 0; start < data.length; start++) {
    if (data[start] !== value || seen[start]) continue;
    const list = patch(mask, start, seen);
    if (list.length < least) for (const i of list) out[i] = value ? 0 : 1;
  }
  return { width, height, data: out };
}

/** Alle Bildpunkte, die mit `start` zusammenhängen und denselben Wert haben. */
function patch({ width, height, data }: Mask, start: number, seen: Uint8Array): number[] {
  const list = [start];
  seen[start] = 1;
  for (let n = 0; n < list.length; n++) for (const k of beside(list[n], width, height)) if (data[k] === data[start] && !seen[k]) { seen[k] = 1; list.push(k); }
  return list;
}

function beside(i: number, width: number, height: number): number[] {
  const x = i % width, out: number[] = [];
  if (x > 0) out.push(i - 1);
  if (x < width - 1) out.push(i + 1);
  if (i >= width) out.push(i - width);
  if (i < width * (height - 1)) out.push(i + width);
  return out;
}
