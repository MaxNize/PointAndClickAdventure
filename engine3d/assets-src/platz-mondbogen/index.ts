// Ein Mauerstück mit zerbrochenem Spitzbogen, das keine Kamera zeigt: Es formt nur den Fleck, den der Mond auf den Platz wirft.
// Die Öffnung steht senkrecht, das Licht kommt schräg von oben: Am Boden wird sie länger, ihre Spitze steigt an der Brüstung hoch.
// Am Tag liegt es unter dem Boden (Haltung „mondbogen“ in tageszeit.json). Weil es sich bewegt, bekommt es keine Messpunkte im Lichtgitter.
import { BufferAttribute, BufferGeometry } from "three";
import { defineAsset, type V2 } from "../kit/index.ts";
import { MOON } from "../platz-huelle/plan.ts";

/** Umriss der Öffnung um ihre Mitte. Rechts oben fehlt ein Stein, unten steht noch ein Brocken. */
export const HOLE: readonly V2[] = [[-0.47, -0.72], [0.12, -0.72], [0.16, -0.6], [0.31, -0.57], [0.35, -0.72], [0.47, -0.72], [0.47, 0.14], [0.6, 0.17], [0.58, 0.36], [0.4, 0.4], [0.27, 0.55], [0.13, 0.67], [0, 0.76], [-0.13, 0.67], [-0.27, 0.52], [-0.39, 0.34], [-0.45, 0.16], [-0.47, 0]];

export default defineAsset({
  id: "platz-mondbogen",
  budget: { triangles: 400, size: [3.2, 3.2, 0.1], tolerance: 0.2 },
  build(kit) {
    kit.ambient(false);
    const { bow: [x, y, z], reach } = MOON, points: number[] = [], index: number[] = [];
    // Ring aus Vierecken zwischen dem Umriss und einem großen Rechteck: so wirft nur die Mauer Schatten.
    HOLE.forEach(([a, b]) => { const k = reach / Math.max(Math.abs(a), Math.abs(b), 0.01); points.push(x + a, y + b, z, x + a * k, y + b * k, z); });
    HOLE.forEach((_, i) => { const a = i * 2, b = ((i + 1) % HOLE.length) * 2; index.push(a, a + 1, b + 1, a, b + 1, b, a, b + 1, a + 1, a, b, b + 1); });
    const g = new BufferGeometry(), many = points.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from({ length: many * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(many * 2), 2));
    g.setIndex(index);
    return kit.group(kit.pivot("mondbogen", [0, 0, 0], kit.mesh(g, "gusseisen")));
  },
});
