// Wellenform und Spektrogramm eines Klangs auf eine Zeichenfläche.
import type { Clip } from "../blocks/index.ts";

const SIZE = 2048, LOW = 40, HIGH = 20000, FLOOR_DB = -84;
/** Beträge der Frequenzen eines Fensters ab `from`, Hann-gewichtet (FFT, Radix 2) */
export function spectrum(x: Float32Array, from: number, size = SIZE): Float32Array {
  const re = new Float64Array(size), im = new Float64Array(size), bits = Math.log2(size);
  for (let i = 0; i < size; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    re[r] = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  }
  for (let n = 2; n <= size; n *= 2) for (let k = 0; k < n / 2; k++) {
    const c = Math.cos((-2 * Math.PI * k) / n), s = Math.sin((-2 * Math.PI * k) / n);
    for (let i = k; i < size; i += n) {
      const j = i + n / 2, a = re[j]! * c - im[j]! * s, b = re[j]! * s + im[j]! * c;
      re[j] = re[i]! - a; im[j] = im[i]! - b; re[i] = re[i]! + a; im[i] = im[i]! + b;
    }
  }
  return Float32Array.from({ length: size / 2 }, (_, i) => Math.hypot(re[i]!, im[i]!) / (size / 4));
}
/** Schwerpunkt des Spektrums in Hertz, ein Maß für hell oder dunkel */
export function brightness(x: Float32Array, rate: number): number {
  let sum = 0, weighted = 0;
  for (let from = 0; from < x.length; from += SIZE) spectrum(x, from).forEach((m, i) => { const p = m * m; sum += p; weighted += p * ((i * rate) / SIZE); });
  return weighted / Math.max(1e-30, sum);
}

export function draw(canvas: HTMLCanvasElement, { channels, rate }: Clip): void {
  const w = (canvas.width = 520), wave = 56, h = (canvas.height = 190), g = canvas.getContext("2d")!, x = channels[0]!;
  g.fillStyle = "#0d070b";
  g.fillRect(0, 0, w, h);
  let top = 1e-6;
  for (const v of x) top = Math.max(top, Math.abs(v));
  g.fillStyle = "#ffcf6b";
  for (let c = 0; c < w; c++) {
    let lo = 0, hi = 0;
    for (let i = Math.floor((c / w) * x.length); i < ((c + 1) / w) * x.length; i++) { lo = Math.min(lo, x[i]!); hi = Math.max(hi, x[i]!); }
    g.fillRect(c, wave / 2 - (hi / top) * (wave / 2 - 2), 1, Math.max(1, ((hi - lo) / top) * (wave / 2 - 2)));
  }
  const tall = h - wave - 4, columns = Math.min(w / 2, Math.ceil(x.length / 256)), image = g.createImageData(w, tall);
  const db: Float32Array[] = [];
  let peak = -200;
  for (let c = 0; c < columns; c++) {
    const s = spectrum(x, Math.round((c / columns) * x.length - SIZE / 2)).map((m) => 20 * Math.log10(m + 1e-9));
    for (const v of s) peak = Math.max(peak, v);
    db.push(s);
  }
  for (let px = 0; px < w; px++) for (let y = 0; y < tall; y++) {
    const bin = ((LOW * (HIGH / LOW) ** (1 - y / tall)) / rate) * SIZE, s = db[Math.floor((px / w) * columns)]!;
    const v = bin >= SIZE / 2 - 1 ? 0 : Math.max(0, 1 - (peak - Math.max(s[Math.floor(bin)]!, s[Math.ceil(bin)]!)) / -FLOOR_DB), at = (y * w + px) * 4;
    image.data.set([Math.min(255, 13 + 330 * v), 7 + 215 * v ** 2, 11 + 95 * Math.sin(Math.PI * v) * v + 90 * v ** 5, 255], at);
  }
  g.putImageData(image, 0, wave + 4);
}
