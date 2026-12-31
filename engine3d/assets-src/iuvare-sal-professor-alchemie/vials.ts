// Kleines an Gürtel und Revers: zwei Röhrchen mit leuchtendem Inhalt in Lederschlaufen und die Plakette.
import { Net } from "../kit/figur/mesh.ts";
import { mix, v3, type FreshPart, type RGB } from "../kit/figur/shape.ts";
import type { Source } from "../kit/import/read.ts";
import { turned } from "./cloth.ts";
import { lapelAt } from "./revers.ts";
import { beltAt, frame } from "./vest.ts";

/** Winkel am Gürtel, wie tief es hängt, Neigung und Füllhöhe */
const VIALS = [[-0.55, 0, 0.05, 0.03], [-0.775, -0.0055, -0.04, 0.024]] as const, R = 0.0084;
export function buildVials(source: Source, paint: { leather: RGB; glow: RGB; glass: RGB }): { leather: FreshPart; glow: FreshPart; glass: FreshPart } {
  const leather = new Net("leder", paint.leather), glow = new Net("salzkristall", paint.glow), glass = new Net("glas", paint.glass), hips = source.bones.findIndex((b) => b.name === "hips");
  for (const [turn, drop, lean, fill] of VIALS) {
    const at = beltAt(turn, 0.5, 0.0035 + R + 0.0018), axis = v3(lean, 1, 0.05).normalize(), low = at.clone().setY(1.0245 + drop), ball = (r: number, steps: number) => Array.from({ length: steps }, (_, i) => { const a = ((i + 1) / steps) * Math.PI * 0.5; return [Math.max(0.0001, r * Math.cos(a)), R - r * Math.sin(a)] as const; });
    // Glas mit dickem Rand und rundem Boden, der Inhalt sitzt mit Abstand darin
    turned(glass, low, axis, [[R - 0.0012, 0.0475], [R + 0.0002, 0.0482], [R + 0.0009, 0.0468], [R, 0.0448], [R, 0.026], [R, R], ...ball(R, 3)], 12);
    turned(glow, low, axis, [[0.0001, fill + 0.0004], [R - 0.0028, fill], [R - 0.0017, fill + 0.0009], [R - 0.0017, R], ...ball(R - 0.0017, 3)], 12);
    // Korken, darunter die Schlaufe aus Leder, die über den Gürtel reicht
    turned(leather, low, axis, [[0.0001, 0.0556], [0.0058, 0.0553], [0.0069, 0.0542], [0.0066, 0.047], [0.0058, 0.044]], 12);
    for (const [h, tall] of [[0.0385, 0.0042]] as const) turned(leather, low, axis, [[R + 0.0004, h + tall], [R + 0.0018, h + tall + 0.0007], [R + 0.0023, h + tall * 0.4], [R + 0.0023, h - tall * 0.4], [R + 0.0018, h - tall - 0.0007], [R + 0.0004, h - tall]], 16);
    for (const s of [-1, 1]) leather.cloth(3, 10, (u, v) => { const a = turn + s * 0.118 + (u - 0.5) * 0.045, y = mix(-0.22, 1.1, v); return beltAt(a, y, 0.0024 + 0.0034 * v ** 2 - 0.003 * Math.max(0, 0.14 - v) * 8).setY(beltAt(a, y, 0).y + Math.min(0, drop)); }, { thick: 0.0016, open: "ous" });
  }
  const part = (net: Net) => net.part([], () => [[hips, 1]]);
  return { leather: part(leather), glow: part(glow), glass: part(glass) };
}
/** Plakette mit zwei Feldern auf dem Revers */
export function buildBadge(revers: FreshPart, paint: { metal: RGB; paper: RGB; field: RGB }): { metal: FreshPart; paper: FreshPart; field: FreshPart } {
  const metal = new Net("messing", paint.metal), paper = new Net("papier", paint.paper), field = new Net("plakette", paint.field), spot = (x: number, y: number, lift: number) => lapelAt(1, 0.5 + x / 0.032, 0.42 - y / 0.268, 0.0012 + lift);
  const plate = (net: Net, cy: number, [w, h]: readonly [number, number], lift: number, thick: number) => net.cloth(6, 6, (u, v) => spot((u * 2 - 1) * w, cy + (1 - v * 2) * h, lift), { thick, open: "ous" });
  plate(metal, 0, [0.0084, 0.0118], 0.001, 0.0018); frame(metal, spot, [0.0089, 0.0123], 0.0011, 0.0014);
  plate(paper, 0.0054, [0.0063, 0.0042], 0.0021, 0.0011); plate(field, -0.0054, [0.0063, 0.0042], 0.0021, 0.0011);
  const [a, b, c] = [metal, paper, field].map((net) => net.part([revers])) as [FreshPart, FreshPart, FreshPart];
  return { metal: a, paper: b, field: c };
}
