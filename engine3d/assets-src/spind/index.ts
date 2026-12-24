// Huberts Spind: gefalztes Blech, Tür mit gedrückten Kiemen, Schild mit Besen, oben liegt die Schiebermütze.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V2 } from "../kit/index.ts";
import { cast } from "../siegelpresse/parts.ts";

const W = 0.58, D = 0.48, H = 1.75, FOOT = 0.07, FRONT = D / 2, DOOR = { w: 0.5, from: 0.115, to: 1.7 } as const;

/** Beule im Türblech unten links: Hubert macht die Tür mit dem Fuß zu. */
const dent = (x: number, y: number) => 0.007 * Math.exp(-(((x + 0.09) / 0.1) ** 2 + ((y - 0.36) / 0.13) ** 2));

function body(kit: Kit): Object3D[] {
  const shell = kit.place(kit.bevelBox(W, H - FOOT, D - 0.016, { bevel: 0.008, rim: 0 }), { at: [0, (H + FOOT) / 2, -0.008] });
  // Rahmen vorn, die Tür liegt 4 mm tiefer darin
  const frame = kit.place(kit.extrude({ outline: kit.rect(W, H - FOOT, 0.008, 2), holes: [kit.rect(DOOR.w + 0.012, DOOR.to - DOOR.from + 0.012, 0.004, 1).map(([x, y]): V2 => [x, y + (DOOR.to + DOOR.from) / 2 - (H + FOOT) / 2])] }, { depth: 0.022, bevel: 0.006, segments: 2, rim: 0 }), { at: [0, (H + FOOT) / 2, FRONT - 0.022] });
  const top = kit.place(kit.bevelBox(W + 0.016, 0.022, D + 0.012, { bevel: 0.006, rim: 0 }), { at: [0, H - 0.008, 0] });
  const feet = [-1, 1].flatMap((x) => [-1, 1].map((z) => kit.place(kit.bevelBox(0.05, FOOT + 0.01, 0.05, { bevel: 0.004, rim: 0 }), { at: [x * (W / 2 - 0.035), (FOOT + 0.01) / 2, z * (D / 2 - 0.04)] })));
  // Sicken in den Seiten und hinten, damit das Blech steht
  const beads = [-1, 1].flatMap((x) => [-0.09, 0.09].map((z) => kit.place(kit.bevelBox(0.008, 1.32, 0.022, { bevel: 0.0035, rim: 0 }), { at: [x * (W / 2 + 0.001), 0.92, z] }))), back = [-0.13, 0.13].map((x) => kit.place(kit.bevelBox(0.022, 1.32, 0.008, { bevel: 0.0035, rim: 0 }), { at: [x, 0.92, -D / 2 + 0.001] }));
  const g = kit.merge(cast(kit, shell, { wear: 0.8 }), cast(kit, frame, { wear: 1 }), cast(kit, top, { wear: 1 }), cast(kit, kit.merge(feet), { wear: 0.7 }), cast(kit, kit.merge(beads, back), { wear: 0.6 }));
  return [kit.mesh(g, "gusseisen")];
}

function door(kit: Kit): Object3D[] {
  const h = DOOR.to - DOOR.from, y = (DOOR.to + DOOR.from) / 2, z = FRONT - 0.007;
  const leaf = kit.deform(kit.refine(kit.bevelBox(DOOR.w, h, 0.012, { bevel: 0.003, segments: 2, rim: 0 }), 0.2), (p) => { if (p.z > 0) p.z -= dent(p.x, p.y + y); });
  const g = kit.place(leaf, { at: [0, y, z - 0.006] });
  g.userData.painted = true;
  kit.paint(g, { tone: 0.12, wear: 0.05 });
  kit.paint(g, { wear: 1, where: ([x, py, pz], n) => { const edge = Math.max(...n.map(Math.abs)) < 0.95 ? 0.7 : 0, grip = Math.exp(-(((x - 0.19) / 0.07) ** 2 + ((py - 0.98) / 0.16) ** 2)) * 0.8; return Math.max(edge, grip * (0.4 + kit.noise(x * 26, py * 26, pz) * 0.9)); } });
  kit.paint(g, { dirt: 0.4, where: ([x, py]) => Math.max(0, 1 - (py - DOOR.from) / 0.2) * (0.3 + kit.noise(x * 11, py * 4, 0, 9)) });
  // Falz rundum, wie die Innenlinie im Original
  const ridge = kit.place(kit.extrude({ outline: kit.rect(DOOR.w - 0.05, h - 0.05, 0.012, 2), holes: [kit.rect(DOOR.w - 0.068, h - 0.068, 0.008, 2)] }, { depth: 0.006, bevel: 0.0025, segments: 1, rim: 0 }), { at: [0, y, z - 0.002] });
  // Drei Kiemen: schräge Blechzungen über dunklen Schlitzen
  const slots: BufferGeometry[] = [], gills: BufferGeometry[] = [];
  for (const [i, sy] of [1.545, 1.48, 1.415].entries()) {
    slots.push(kit.place(kit.extrude(kit.rect(0.33, 0.018, 0.0085, 3), { depth: 0.001, bevel: 0 }), { at: [0, sy - 0.006, z + 0.0004] }));
    gills.push(kit.place(cast(kit, kit.bevelBox(0.35, 0.034, 0.006, { bevel: 0.0024, rim: 0 }), { wear: 0.9, tone: 0.15 }), { at: [0, sy + 0.012, z + 0.007], rotate: [i === 1 ? -27 : -24, 0, 0] }));
  }
  const hinges = [1.52, 0.93, 0.31].map((hy) => kit.merge(kit.place(kit.lathe([[0, -0.036], [0.0085, -0.036], [0.0085, 0.036], [0, 0.036]], { segments: 10, bevel: 0.0015, bevelSegments: 1 }), { at: [-DOOR.w / 2 - 0.004, hy, FRONT + 0.004] }), kit.place(kit.bevelBox(0.034, 0.05, 0.004, { bevel: 0.001, rim: 0 }), { at: [-DOOR.w / 2 + 0.014, hy, z + 0.0015] })));
  // Griffmulde und Drehriegel mit Vorhängeschloss: offen, denn den Schlüssel hat Hubert im Spind
  const latch = kit.merge(kit.place(kit.bevelBox(0.03, 0.15, 0.007, { bevel: 0.0025, rim: 0 }), { at: [0.193, 0.985, z + 0.003] }), kit.tube([[0.193, 1.04, z + 0.004], [0.193, 1.04, z + 0.034], [0.193, 0.94, z + 0.034], [0.193, 0.94, z + 0.004]], 0.0065, { bend: 0.016, bendSegments: 3, radial: 8 }));
  return [kit.mesh(kit.merge(g, cast(kit, ridge, { wear: 0.85 }), kit.merge(gills), cast(kit, kit.merge(hinges), { wear: 0.8 })), "gusseisen"), kit.mesh(kit.merge(slots), "gummi", { castShadow: false }), kit.mesh(kit.paint(latch, { wear: 0.55 }), "messing")];
}

/** Schild mit Besen, wie im Original: schräg gestellt, die Borsten links unten. */
function sign(kit: Kit): Object3D[] {
  const z = FRONT - 0.0035, y = 1.262, u = 0.0088, at = (x: number, sy: number): V2 => [(x - 1523) * u, (602 - sy) * u];
  const stick = kit.tube([[...at(1534.5, 596.2), 0.0045], [...at(1519, 604), 0.0045]], 0.007, { radial: 6 });
  const brush = kit.extrude([at(1520.6, 601.8), at(1512.4, 598.4), at(1511.2, 607), at(1521, 607)].reverse(), { depth: 0.006, bevel: 0.0012, segments: 1, rim: 0 }), strands = [0.25, 0.5, 0.75].map((t) => { const a = at(1520.6, 602), b = at(1512.4, 598.4), c = at(1521, 607), d = at(1511.2, 607); return kit.tube([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.0062], [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, 0.0062]], 0.0012, { radial: 4 }); });
  const plate = kit.extrude(kit.rect(30 * u, 16 * u, 0.012, 2), { depth: 0.004, bevel: 0.0014, segments: 1, rim: 0 });
  const tilt = (g: BufferGeometry) => kit.place(g, { at: [0, y, z], rotate: [0, 0, -1.6] });
  return [
    kit.mesh(kit.merge(tilt(kit.rivets([[-0.115, 0.052, 0.004], [0.115, 0.052, 0.004], [-0.115, -0.052, 0.004], [0.115, -0.052, 0.004]], { radius: 0.0045, segments: 6 })), tilt(kit.merge(strands))), "messing"),
    kit.mesh(tilt(cast(kit, plate, { wear: 0.5, tone: 0.2 })), "papier"), kit.mesh(tilt(kit.merge(stick, brush)), "tafel"),
  ];
}

/** Schiebermütze: acht Keile, vorn auf den Schirm gezogen, oben ein Knopf. */
function cap(kit: Kit): Object3D[] {
  const crown = kit.deform(kit.lathe([[0, 0.002], [0.106, 0.002], [0.112, 0.022], [0.138, 0.05], [0.132, 0.078], [0.095, 0.103], [0.038, 0.113], [0, 0.114]], { segments: 32, bevel: 0, crease: 80 }), (p) => {
    const a = Math.atan2(p.z, p.x), r = Math.hypot(p.x, p.z), seam = Math.abs(Math.sin(a * 4)) ** 0.4;
    p.multiplyScalar(1); p.x *= 0.965 + 0.035 * seam; p.z *= 0.965 + 0.035 * seam;
    p.x += p.y * 0.3; p.y *= 1 - 0.4 * Math.max(0, p.x / 0.14) + 0.05 * Math.sin(a * 3 + r * 40);
  }, { crease: 80 });
  // Schirm nach rechts vorn, wie im SVG
  const peak = kit.deform(kit.refine(kit.extrude(kit.curve([[0.05, -0.104], [0.13, -0.092], [0.2, -0.048], [0.216, 0], [0.2, 0.048], [0.13, 0.092], [0.05, 0.104], [0.09, 0]], 2), { depth: 0.008, bevel: 0.0025, segments: 1, rim: 0 }), 0.06), (p) => { p.z += 0.02 - 0.1 * Math.max(0, p.x - 0.09) - p.y * p.y * 1.7; });
  const cloth = kit.merge(kit.paint(crown, { tone: 0.2 }), kit.place(peak, { rotate: [-90, 0, 0], at: [0, 0.007, 0] }), kit.place(kit.lathe([[0, 0], [0.0095, 0], [0.007, 0.005], [0, 0.0065]], { segments: 9, bevel: 0 }), { at: [0.034, 0.112, 0] }));
  cloth.userData.painted = true;
  const g = kit.group(kit.mesh(cloth, "stoff"));
  g.position.set(-0.03, H + 0.003, 0.06); g.rotation.y = -0.3;
  return [g];
}

export default defineAsset({
  id: "spind",
  budget: { triangles: 7000, size: [0.6, 1.865, 0.52], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ growth: 0.06, distance: 0.3 });
    return kit.group(...body(kit), ...door(kit), ...sign(kit), ...cap(kit));
  },
});
