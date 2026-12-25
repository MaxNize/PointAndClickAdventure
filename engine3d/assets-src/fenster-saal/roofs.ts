// Die Dächer der Akademie zum Greifen nah: links die Sternwarte mit offenem Spalt, rechts ein Turm mit Steg, dazwischen First
// und Schornsteine. Fast schwarz vor dem Himmel, sie geben der Ferne ihren Maßstab.
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { HOURS, mix, type Painting, paletteAt, rgb, type Tone } from "./painting.ts";

/** So tief reichen die Gebäude, damit sie auch von oben gesehen auf dem Boden stehen */
const LOW = -5;

type Brush = { p: Painting; dark: Tone; soft: Tone; rim: Tone; lamp: Tone };

/** Dach zwischen zwei Höhen mit hellem First auf der Sonnenseite */
function ridgeRoof({ p, dark, rim }: Brush, [x0, y0]: V2, [x1, y1]: V2, z: number): void {
  p.shape([[x0, LOW], [x1, LOW], [x1, y1], [x0, y0]], z, dark);
  p.shape([[x0, y0], [x1, y1], [x1, y1 + 0.007], [x0, y0 + 0.007]], z + 0.02, rim);
}

function window(b: Brush, x: number, y: number, z: number, h = 0.07): void {
  b.p.shape([[x, y], [x + 0.032, y], [x + 0.032, y + h * 0.7], [x + 0.016, y + h], [x, y + h * 0.7]], z, b.lamp);
}

function observatory(b: Brush): void {
  const { p, dark, soft, rim } = b, z = -14, cx = -0.72, r = 0.3, y = 0.62;
  p.box(cx - r * 0.94, cx + r * 0.94, LOW, y, z, dark);
  p.box(cx - r * 1.06, cx + r * 1.06, y - 0.03, y + 0.02, z + 0.03, soft);
  const dome = Array.from({ length: 31 }, (_, i): V2 => [cx + Math.cos((Math.PI * i) / 30) * r, y + Math.sin((Math.PI * i) / 30) * r * 0.96]);
  p.shape([[cx, y], ...dome], z + 0.01, dark);
  for (let i = 0; i < 17; i++) { const t = 0.009 * (1 - i / 17); p.shape([dome[i + 1], dome[i], [dome[i][0] - t, dome[i][1]], [dome[i + 1][0] - t, dome[i + 1][1] - t]].reverse() as V2[], z + 0.03, rim); }
  // Spalt mit warmem Licht, daraus ragt das Fernrohr
  p.shape([[cx + 0.045, y + 0.04], [cx + 0.095, y + 0.04], [cx + 0.075, y + 0.25], [cx + 0.045, y + 0.262]], z + 0.03, b.lamp);
  p.shape([[cx + 0.05, y + 0.13], [cx + 0.07, y + 0.1], [cx + 0.27, y + 0.31], [cx + 0.24, y + 0.34]], z + 0.05, dark);
  window(b, cx - 0.16, 0.3, z + 0.05);
}

function tower(b: Brush): void {
  const { p, dark, soft, rim } = b, z = -11, x0 = 0.86, x1 = 1.06, m = (x0 + x1) / 2;
  p.box(x0, x1, LOW, 1.36, z, dark);
  p.box(x0 - 0.03, x1 + 0.03, 1.34, 1.4, z + 0.03, soft);
  p.shape([[x0 - 0.045, 1.4], [x1 + 0.045, 1.4], [m, 2.18]], z + 0.02, dark);
  p.shape([[x0 - 0.045, 1.4], [x0 - 0.034, 1.4], [m + 0.003, 2.18], [m, 2.2]], z + 0.04, rim);
  p.box(m - 0.003, m + 0.003, 2.16, 2.33, z + 0.02, dark);
  p.box(m - 0.03, m + 0.03, 2.25, 2.257, z + 0.02, dark);
  window(b, 0.93, 1.1, z + 0.05, 0.1);
  window(b, 0.93, 0.62, z + 0.05, 0.1);
  // Steg hinüber zum Haupthaus: zwei Bögen
  p.box(0.3, x0, 0.3, 0.36, z - 0.5, dark);
  p.box(0.3, x0, 0.36, 0.366, z - 0.48, rim);
  for (const x of [0.3, 0.55, 0.8]) p.box(x, x + 0.05, LOW, 0.3, z - 0.5, dark);
}

export function roofs(kit: Kit, p: Painting, hour: number): void {
  const c = paletteAt(hour), near = rgb(c.near), haze = rgb(c.haze), late = hour / (HOURS - 1);
  const b: Brush = { p, dark: near, soft: mix(near, haze, 0.16), rim: mix(rgb(c.rim), near, 0.25 + 0.3 * late), lamp: mix(rgb(c.lamp), near, 0.2 - 0.18 * late) }, random = kit.rng("daecher-saal");
  observatory(b);
  tower(b);
  ridgeRoof({ ...b, dark: b.soft }, [-0.45, 0.24], [0.4, 0.24], -16);
  ridgeRoof(b, [-1.4, 0.34], [-0.1, 0.1], -9);
  ridgeRoof(b, [-0.1, 0.1], [0.62, 0.2], -9.2);
  // Nur schräg von der Seite zu sehen
  for (const [x0, x1, y0, y1, z] of [[-3.6, -1.7, 0.2, 0.5, -13], [-5.2, -3.1, 0.46, 0.3, -16], [1.2, 2.9, 0.42, 0.16, -13], [2.4, 4.8, 0.3, 0.52, -16]] as const) ridgeRoof(b, [x0, y0], [x1, y1], z);
  for (const [x, h] of [[-0.22, 0.42], [0.1, 0.36], [0.2, 0.33], [-1.02, 0.5]] as const) { p.box(x, x + 0.045, 0, h, -9.1, b.dark); p.box(x - 0.008, x + 0.053, h, h + 0.018, -9.08, b.soft); }
  for (let x = -0.4; x < 0.36; x += 0.1 + random() * 0.05) if (random() < 0.3 + 0.3 * late) window(b, x, 0.13, -15.9, 0.05);
}
