// Raumteile im Graukasten für Rotunde, Galerie und Bühne, wie greyParts.ts für die beiden Werkräume. Lagen in raumlokalen
// Metern aus grundriss.json. Tor und Vorhang fahren, alles andere folgt der Sichtbarkeit aus dem Kern.
import { BoxGeometry, ConeGeometry, Group, PlaneGeometry, SphereGeometry, Vector3, type Object3D } from "three/webgpu";
import type { GreyPart } from "./greyParts.ts";
import type { At, GreyKit } from "./greyKit.ts";

const TAU = 2 * Math.PI;
const group = (...children: Object3D[]) => { const g = new Group(); g.add(...children); return g; };
const at = <T extends Object3D>(o: T, x: number, y: number, z: number): T => { o.position.set(x, y, z); return o; };
const ball = (k: GreyKit, r: number, color: number, power: number, where: At, opacity = 1) => k.glow(new SphereGeometry(r, 16, 12), color, power, where, opacity);
/** Lichtbahn als durchsichtiger Kegel von der Lampe zum Lichtkreis */
function beam(k: GreyKit, from: At, to: At, radius: number, color: number, opacity: number) {
  const a = new Vector3(...from), way = new Vector3(...to).sub(a), length = way.length();
  const cone = k.glow(new ConeGeometry(radius, length, 28, 1, true).translate(0, -length / 2, 0), color, 1, from, opacity);
  cone.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), way.normalize());
  return cone;
}
/** Hängt an einem Punkt und pendelt um `deg`. */
const swing = (deg: number, sec: number) => (o: Object3D, t: number) => { o.rotation.z = ((deg * Math.PI) / 180) * Math.sin((t / sec) * TAU); };
/** Alle fünf Sekunden kurz zu */
const blink = (o: Object3D, t: number) => { for (const eye of o.children) eye.scale.y = t % 5 < 0.14 ? 0.1 : 1; };

const seal = (hall: string, i: number, color: number): GreyPart => ({ asset: "siegeltafel", when: `siegel-${hall}`, build: (k) => k.glow(new SphereGeometry(0.17, 24, 16).scale(1, 1, 0.3), color, 1.1, [5.25 + i * 0.5, 3.6, 0.2]) });

/** Rakete steigt, blüht als wachsende Kugel aus Punkten auf und verglüht. Alle 2,2 s, je Farbe versetzt. */
const rocket = (n: number, x: number, y: number, color: number, delay: number): GreyPart => ({
  asset: "nachtlandschaft", when: `feuerwerk-${n}`,
  build: (k) => group(ball(k, 0.05, color, 3, [0, 0, 0]), at(group(...Array.from({ length: 26 }, (_, i) => {
    const h = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - h * h), a = i * 2.4;
    return ball(k, 0.045, color, 2.6, [r * Math.cos(a), h, r * Math.sin(a)]);
  })), 0, 0, 0)),
  move(o, t) {
    const [spark, bloom] = o.children as [Object3D, Object3D], s = (((t - delay) % 2.2) + 2.2) % 2.2, open = Math.max(0, s - 0.6);
    o.position.set(x, y - 3.5 * Math.max(0, 1 - s / 0.6) ** 2 - 0.25 * open * open, 2.6);
    spark.visible = s < 0.6;
    bloom.visible = s >= 0.6 && s < 1.9;
    bloom.scale.setScalar(0.1 + 1.1 * (1 - Math.exp(-3.5 * open)));
    for (const p of bloom.children) p.scale.setScalar(Math.max(0.05, 1 - open / 1.3));
  },
});

const flame = (side: string, x: number, hz: number): GreyPart => ({ asset: "fackeln", when: `flamme-${side}`, build: (k) => ball(k, 0.1, 0xffa040, 2, [x, 2.74, 0.42]), move: (o, t) => o.scale.set(1, 1.5 + 0.3 * Math.sin(t * hz * TAU), 1) });
const shaft = (n: number, x: number): GreyPart => ({ asset: "foyer-huelle", when: `staub-${n}`, build: (k) => beam(k, [x, 8.6, 1.6], [6 + (x - 6) * 0.25, 0, 5.6], 0.9, 0xffc890, 0.06) });

export const HALL_PARTS: Record<string, GreyPart[]> = {
  foyer: [
    // Zwei Flügel, die nach außen schwingen, dahinter die Nacht.
    { asset: "tor", when: "tor-offen", drives: { sec: 1.8, pair: "tor-zu" }, build: (k) => group(...[-1, 1].map((s) => at(group(k.box([1.44, 3.0, 0.07], [-s * 0.72, 1.5, 0], "wood"), k.box([1.4, 0.1, 0.09], [-s * 0.72, 0.6, 0], "metal"), k.box([1.4, 0.1, 0.09], [-s * 0.72, 2.4, 0], "metal"), k.ring(0.1, 0.02, [-s * 1.3, 1.2, 0.06], "gold")), 6 + s * 1.45, 0, 0.3))),
      move: (o, _t, level) => o.children.forEach((leaf, i) => { leaf.rotation.y = (i ? -1 : 1) * 1.83 * level; }) },
    { asset: "tor", when: "nacht", build: (k) => k.glow(new PlaneGeometry(2.86, 3.02), 0x2a2c5c, 1, [6, 1.52, 0.24]) },
    { asset: "tor", when: "sterne", build: (k) => group(...Array.from({ length: 16 }, (_, i) => ball(k, 0.018, 0xfff0d0, 1.6, [4.7 + ((i * 0.618) % 1) * 2.6, 1.3 + ((i * 0.377) % 1) * 1.6, 0.26]))), move: (o, t) => o.children.forEach((s, i) => s.scale.setScalar(0.8 + 0.4 * Math.sin(t * 3 + i * 2))) },
    seal("galerie", 0, 0xffcf6b), seal("werkstatt", 1, 0xff8a4a), seal("buehne", 2, 0xc77bff), seal("maschinenraum", 3, 0x5fe0c0),
    { asset: "siegeltafel", when: "tafel-glanz", build: (k) => group(...[3.24, 3.98].map((y) => k.glow(new BoxGeometry(2.1, 0.04, 0.02), 0xffcf6b, 2, [6, y, 0.2]))), move: (o, t) => o.scale.set(1, 1, 1 + Math.sin(t * Math.PI)) },
    { asset: "kronleuchter", when: "kronleuchter", build: (k) => at(group(k.cylinder(0.02, 4.5, [0, -2.25, 0], "dark"), k.ring(0.85, 0.05, [0, -5.2, 0], "metal"), k.sphere(0.16, [0, -5.1, 0], "metal"), ...Array.from({ length: 7 }, (_, i) => ball(k, 0.06, 0xffc060, 2, [0.85 * Math.cos((i / 8) * TAU), -5.2 + 0.85 * Math.sin((i / 8) * TAU), 0.1]))), 6, 10.4, 4.5), move: swing(1.4, 6) },
    { asset: "brunnen", when: "partyhut", build: (k) => k.glow(new ConeGeometry(0.1, 0.31, 16), 0x9a5cff, 1, [6, 1.79, 5.3]) },
    { asset: "brunnen", when: "wasser", build: (k) => group(...[-0.5, 0, 0.5].map((x) => k.glow(new BoxGeometry(0.05, 0.72, 0.05).translate(0, 0.36, 0), 0x5ac8ff, 1, [6 + x, 0.42, 5.7], 0.6))), move: (o, t) => o.children.forEach((c, i) => { c.scale.y = 1 + 0.12 * Math.sin((t / 1.4 + i / 3) * TAU); }) },
    rocket(1, 6, 4.6, 0xffc83a, 0), rocket(2, 3.9, 5.3, 0x7be04a, 0.3), rocket(3, 8.1, 5.2, 0x5ad0ff, 0.7), rocket(4, 6.2, 5.9, 0xb06bff, 1.1),
    flame("links", 4.08, 1.6), flame("rechts", 7.92, 1.85), shaft(1, 3), shaft(2, 9),
  ],
  galerie: [
    { asset: "galerie-huelle", when: "lichtkegel", build: (k) => beam(k, [4.8, 6.6, 0.95], [4.8, 0, 1.05], 1.35, 0xffd9a0, 0.09) },
    { asset: "galerie-huelle", when: "staub", build: (k) => group(...Array.from({ length: 14 }, (_, i) => ball(k, 0.012, 0xffe2b0, 1.4, [4.2 + ((i * 0.618) % 1) * 1.2, 0, 0.5 + ((i * 0.377) % 1)]))), move: (o, t) => o.children.forEach((p, i) => { p.position.y = 3.6 - ((t * 0.12 + i * 0.27) % 3.4); }) },
    { asset: "kordel", when: "kordel", build: (k) => at(k.box([0.95, 0.05, 0.05], [0, 0, 0], "red"), 2.32, 0.66, 10.36), move: swing(0.8, 4) },
    { asset: "bilder", when: "augen", build: (k) => group(...[6.85, 7.01].map((z) => k.glow(new BoxGeometry(0.02, 0.05, 0.08), 0xffcf6b, 1.4, [1.275, 2.85, z]))), move: blink },
  ],
  buehne: [
    // Zwei Bahnen, die sich zur Seite raffen. Der Clip der echten Bahn dauert ebenso lang.
    { asset: "vorhang", when: "vorhang-offen", drives: { sec: 1.8, pair: "vorhang-zu" }, build: (k) => group(...[-1, 1].map((s) => at(group(...Array.from({ length: 7 }, (_, i) => k.box([0.3, 3.03, i % 2 ? 0.12 : 0.2], [-s * (0.15 + i * 0.3), 1.52, 0], "red"))), 4.8 + s * 2.1, 0.96, 1.65))),
      move: (o, _t, level) => { for (const half of o.children) half.scale.x = 1 - 0.76 * level; } },
    { asset: "scheinwerfer", when: "spot", build: (k) => group(beam(k, [7.42, 4.35, 2.95], [3.9, 0.96, 2.0], 0.75, 0xffe6b0, 0.16), ball(k, 0.16, 0xfff0cc, 3, [7.4, 4.36, 2.84])) },
    { asset: "kulisse", when: "kulisse-sterne", build: (k) => group(...Array.from({ length: 8 }, (_, i) => ball(k, 0.07, 0xffcf6b, 1.1, [3.3 + i * 0.4, 0, 1.02]))), move: (o, t) => o.children.forEach((s, i) => { s.position.y = 3.05 + 0.3 * Math.sin(i * 2.1) + 0.04 * Math.sin((t / 3.2 + i / 8) * TAU); }) },
    { asset: "kulisse", when: "kulisse-mond", build: (k) => at(group(k.box([0.015, 0.9, 0.015], [0, -0.45, 0], "dark"), ball(k, 0.24, 0xfff0c8, 1.1, [0, -0.95, 0])), 6.25, 4.2, 0.78), move: swing(4, 4.4) },
    { asset: "girlande", when: "girlande", build: (k) => at(group(...Array.from({ length: 13 }, (_, i) => k.box([0.16, 0.2, 0.02], [-1.92 + i * 0.32, -0.62 + 0.012 * (i - 6) ** 2, 0], (["red", "gold", "target"] as const)[i % 3]!))), 4.8, 4.2, 1.84), move: swing(0.6, 4) },
    { asset: "portal", when: "rampenlicht", build: (k) => group(...Array.from({ length: 8 }, (_, i) => ball(k, 0.06, 0xffc060, 1.8, [2.95 + i * 0.53, 1.16, 2.7]))), move: (o, t) => o.children.forEach((l) => l.scale.setScalar(1 + 0.06 * Math.sin((t / 1.9) * TAU))) },
    { asset: "souffleurkasten", when: "souffleur-augen", build: (k) => group(...[4.7, 4.9].map((x) => ball(k, 0.045, 0x7be04a, 1.8, [x, 1.05, 2.9]))), move: blink },
  ],
};
