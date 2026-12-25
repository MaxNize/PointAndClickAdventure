/** Fester Zufall (mulberry32): dieselbe Quelle ergibt dieselbe Figur. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Weiches Rauschen im Raum, −1 bis 1 */
export function noise3(x: number, y: number, z: number): number {
  const h = (i: number, j: number, k: number) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const [i, j, k] = [x, y, z].map(Math.floor) as [number, number, number], [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * t * (t * (t * 6 - 15) + 10)) as [number, number, number], mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const row = (dj: number, dk: number) => mix(h(i, j + dj, k + dk), h(i + 1, j + dj, k + dk), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
