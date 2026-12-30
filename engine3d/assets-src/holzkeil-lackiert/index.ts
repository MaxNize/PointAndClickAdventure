// Gegenstand „Holzkeil mit Tarnlack“ (K2-R06): Der Keil ist weg, zu sehen sind nur ein Hauch an den Kanten, der Glimmer im Lack und sein Schatten.
// Dieselbe Form wie der Holzkeil. Ursprung unten in der Mitte.
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { DEEP, HIGH, LONG, slope, TIP, wedge } from "../holzkeil/form.ts";
import { mica } from "../tarnlack/index.ts";

const LIFT = 0.0012, L = LONG / 2, D = DEEP / 2;

export default defineAsset({
  id: "holzkeil-lackiert",
  budget: { triangles: 14000, size: [0.12, 0.04, 0.062], tolerance: 0.014 },
  build(kit) {
    kit.ambient(false);
    const ghost = kit.place(wedge(kit), { at: [0, LIFT, 0] });
    ghost.userData.painted = true;
    // Entlang der Kanten steht der Lack dicker, dort sammelt sich der Glimmer
    const edges: readonly (readonly [V3, V3])[] = [...[-D, D].flatMap((z): (readonly [V3, V3])[] => [[[-L, TIP, z], [L, HIGH, z]], [[L, 0, z], [L, HIGH, z]], [[-L, 0, z], [L, 0, z]]]), [[L, HIGH, -D], [L, HIGH, D]], [[-L, TIP, -D], [-L, TIP, D]]];
    const along = mica(kit, "kanten", 260, (random) => { const [a, b] = edges[Math.floor(random() * edges.length)]!, t = random(), off = () => (random() - 0.5) * 0.0016; return [a[0] + (b[0] - a[0]) * t + off(), LIFT + a[1] + (b[1] - a[1]) * t + off(), a[2] + (b[2] - a[2]) * t + off()]; }, 0.0011);
    const strewn = mica(kit, "flaechen", 90, (random) => { const x = (random() - 0.5) * LONG * 0.96, z = (random() - 0.5) * DEEP; return random() < 0.5 ? [x, LIFT + slope(x), z] : [x, LIFT + random() * slope(x), D]; }, 0.0009);
    // Der Schatten liegt flach am Boden, nach hinten rechts geworfen
    const shade: V2[] = kit.roundCorners([[-L - 0.002, -D], [L - 0.004, -D], [L + 0.012, D - 0.004], [L + 0.012, D + 0.02], [L - 0.004, D + 0.02], [-L - 0.002, D + 0.003]], 0.004, { segments: 4 });
    const shadow = kit.place(kit.extrude(shade, { depth: 0.0004, bevel: 0, rim: 0 }), { rotate: [-90, 0, 0] }), clear = kit.mesh(ghost, "glas", { castShadow: false });
    clear.userData.refract = 0.004;
    return kit.group(clear, kit.mesh(along, "stahl-blank", { castShadow: false }), kit.mesh(strewn, "stahl-blank", { castShadow: false }), kit.mesh(shadow, "gummi", { castShadow: false }));
  },
});
