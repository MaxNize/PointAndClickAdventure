// Öllampe zwischen den Betten: Eisenfuß, Messingtank, Glaszylinder und ein gefalteter Schirm aus Pergament. Abends ist sie
// das einzige warme Licht im Zimmer. Schirm und Flamme sind eigene Knoten, `glow` blendet sie stufenlos.
// Ursprung: Mitte der Standfläche.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { smoothOutline } from "../nachttisch/kleinteile.ts";

const SHADE = { low: 0.152, high: 0.274, wide: 0.1, narrow: 0.054, folds: 18 } as const;
const glow = <T extends Object3D>(o: T, value: number): T => { o.userData.glow = value; return o; };

/** Radius des Schirms an einem Knick: Jede Falte springt vor und zurück, unten mehr als oben */
const edge = (k: number, t: number): number => (SHADE.wide + (SHADE.narrow - SHADE.wide) * t) * (k % 2 ? 0.925 : 1);

/** Gefalteter Schirm als offener Kegel. `inside` dreht ihn nach innen und rückt ihn etwas ein: Die Innenseite leuchtet mit der Flamme. */
function shade(inside: boolean): BufferGeometry {
  const n = SHADE.folds * 2, rows = 4, points: number[] = [], index: number[] = [], shrink = inside ? 0.0025 : 0;
  for (let j = 0; j <= rows; j++) for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, t = j / rows, r = edge(k, t) - shrink;
    points.push(Math.sin(a) * r, SHADE.low + (SHADE.high - SHADE.low) * t, Math.cos(a) * r);
  }
  for (let j = 0; j < rows; j++) for (let k = 0; k < n; k++) {
    const a = j * n + k, b = j * n + ((k + 1) % n);
    index.push(...(inside ? [a, b + n, b, a, a + n, b + n] : [a, b, b + n, a, b + n, a + n]));
  }
  return finish({ points, index }, { crease: 12 });
}

/** Einfassung des Schirms: dünner Draht, der den Falten folgt */
const wire = (kit: Kit, t: number): BufferGeometry =>
  kit.tube(Array.from({ length: SHADE.folds * 2 }, (_, k): V3 => {
    const a = (k / (SHADE.folds * 2)) * Math.PI * 2, r = edge(k, t) + 0.0004;
    return [Math.sin(a) * r, SHADE.low + (SHADE.high - SHADE.low) * t, Math.cos(a) * r];
  }), 0.0018, { closed: true, radial: 5, bend: 0 });

/** Brenner mit durchbrochenem Korb, Rändelrad für den Docht und drei Armen, die den Schirm tragen */
function burner(kit: Kit): BufferGeometry[] {
  const collar = kit.lathe([[0, 0.108], [0.021, 0.108], [0.024, 0.113], [0.02, 0.119], [0.025, 0.126], [0.025, 0.131], [0.008, 0.139], [0, 0.139]], { segments: 24 });
  const teeth = Array.from({ length: 12 }, () => kit.place(kit.bevelBox(0.0035, 0.017, 0.0014, { bevel: 0, rim: 0 }), { at: [0, 0, 0.026], rotate: [8, 0, 0] })).map((g, i) => kit.place(g, { at: [0, 0.139, 0], rotate: [0, i * 30, 0] }));
  const stem = kit.tube([[0.018, 0.121, 0.012], [0.052, 0.121, 0.034]], 0.0022, { radial: 6 });
  const wheel = kit.place(kit.lathe([[0, 0], [0.0105, 0], [0.012, 0.002], [0.012, 0.005], [0.0105, 0.007], [0, 0.007]], { segments: 16 }), { at: [0.052, 0.121, 0.034], up: [0.84, 0, 0.54] });
  const arms = [40, 160, 280].map((deg) => {
    const a = (deg * Math.PI) / 180, at = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    return kit.tube([at(0.022, 0.124), at(0.05, 0.13), at(0.078, 0.152), at(0.091, SHADE.low + 0.002)], 0.0017, { radial: 5 });
  });
  return [collar, ...teeth, stem, wheel, ...arms];
}

export default defineAsset({
  id: "tischlampe",
  budget: { triangles: 12500, size: [0.2, 0.34, 0.2], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.08, growth: 0.05, ground: true, wall: false });
    const foot: V2[] = [[0, 0], [0.061, 0], [0.064, 0.003], [0.063, 0.008], ...smoothOutline([[0.05, 0.013], [0.046, 0.018], [0.03, 0.022], [0.0155, 0.031], [0.0125, 0.042], [0.0145, 0.05]], 13), [0, 0.05]];
    const tank: V2[] = [[0, 0.049], [0.016, 0.049], [0.022, 0.053], ...smoothOutline([[0.019, 0.057], [0.036, 0.063], [0.0465, 0.074], [0.048, 0.081]], 7), [0.0495, 0.083], [0.0495, 0.087], ...smoothOutline([[0.048, 0.089], [0.043, 0.099], [0.028, 0.107], [0.018, 0.111]], 6), [0, 0.111]];
    const chimney: V2[] = [[0.0205, 0.138], [0.0215, 0.146], [0.03, 0.164], [0.031, 0.174], [0.0225, 0.2], [0.0185, 0.23], [0.0175, 0.318], [0.0195, 0.324], [0.018, 0.324], [0.0163, 0.318], [0.0172, 0.23], [0.0212, 0.2], [0.0297, 0.174], [0.0287, 0.164], [0.02, 0.146], [0.019, 0.138]];
    const flame = kit.lathe([[0, 0.141], [0.006, 0.144], [0.0095, 0.153], [0.0085, 0.164], [0.0045, 0.177], [0, 0.189]], { segments: 14 }), light = { castShadow: false };
    // Griffspur am Tank, dort, wo man die Lampe seit Jahren anfasst
    const brass = kit.paint(kit.paintWear(kit.lathe(tank, { segments: 64 }), { amount: 0.6, dirt: 0.55 }), { wear: 0.7, where: ([x, y, z]) => Math.max(0, 1 - Math.hypot(x - 0.03, y - 0.085, z - 0.035) / 0.03) });
    brass.userData.painted = true;
    return kit.group(
      kit.mesh(kit.lathe(foot, { segments: 64 }), "gusseisen"),
      kit.mesh(brass, "messing"),
      kit.mesh(kit.merge(...burner(kit), wire(kit, 0), wire(kit, 1)), "messing", light),
      kit.mesh(kit.paint(kit.lathe(chimney, { segments: 24 }), { dirt: 0.5, where: ([, y]) => Math.max(0, (y - 0.26) / 0.06) }), "glas", light),
      kit.pivot("schirm", [0, 0, 0], glow(kit.mesh(shade(false), "leuchten-gold", light), 0)),
      kit.pivot("flamme", [0, 0, 0], glow(kit.mesh(kit.merge(flame, shade(true)), "leuchten-flamme", light), 0)),
      kit.marker("light", "lampe", [0, 0.17, 0]),
      kit.marker("anchor", "docht", [0.058, 0.121, 0.038]),
    );
  },
});
