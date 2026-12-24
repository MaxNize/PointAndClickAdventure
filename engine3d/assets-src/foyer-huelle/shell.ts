// Dach und Außenmauer: eine dichte zweite Schale hinter der sichtbaren. Von innen ist sie verdeckt, von außen sieht man
// hindurch, aber kein Sonnenstrahl kommt mehr durch die Fugen zwischen Gesims, Rippen und Kassetten.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import { DOME, LANDING, RADIUS, rad } from "./plan.ts";
import { band, range } from "./surface.ts";

/** Abstand hinter der Innenfläche. Weiter außen läge die Schale vor den Räumen hinter den Türen. */
const GAP = 0.3;

/** `open`: Winkel und Höhen ohne Schale, an Türen, Tor, Fenstern und Eingang. */
export function buildShell(open: { deg: number; half: number; bottom: number; top: number }[]): BufferGeometry[] {
  const steps = 48, wide = 360 / steps, heights = [LANDING - 0.08, 0, 1.33, 2.4, 2.95, 5.44], out: BufferGeometry[] = [];
  const dome = range(8).map((k): V2 => { const lift = rad((77 * k) / 7); return [RADIUS - (RADIUS + GAP) * Math.cos(lift), DOME.spring + (DOME.rise + GAP) * Math.sin(lift)]; });
  const rows: V2[] = [...heights.slice(0, -1).map((y): V2 => [-GAP, y]), ...dome];
  for (let j = 0; j + 1 < rows.length; j++) {
    const [y0, y1] = [rows[j][1], rows[j + 1][1]];
    let start = -1;
    for (let i = 0; i <= steps; i++) {
      const a = -180 + i * wide, blocked = i === steps || open.some((o) => o.bottom < y1 - 0.01 && o.top > y0 + 0.01 && [0, -360, 360].some((t) => o.deg + t + o.half > a + 0.01 && o.deg + t - o.half < a + wide - 0.01));
      if (blocked) { if (start >= 0) out.push(band([rows[j], rows[j + 1]], -180 + start * wide, a, i - start, RADIUS)); start = -1; } else if (start < 0) start = i;
    }
  }
  return out;
}
