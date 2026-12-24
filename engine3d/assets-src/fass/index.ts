// Fass mit Funkenpulver: Dauben, Reifen, Deckel auf Spalt. Das Pulver ist ein Krater mit Kruste, Licht kommt aus den Ritzen.
// Glimmen und Flackern stehen in world3d/werkstatt/riemen.json, Funken und Licht aus emitters.json und lights.json.
import type { BufferGeometry, Object3D } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { finish, orient } from "../kit/solid.ts";
import { bolts } from "../wandzahnrad/mount.ts";

const RAD = Math.PI / 180, H = 0.735, STAVES = 17, WALL = 0.022, FILL = 0.682;
/** Außenradius auf Höhe y: bauchig, oben etwas offener als unten. */
const radius = (y: number) => 0.302 + 0.052 * (1 - ((y - H * 0.48) / (H * 0.52)) ** 2);
/** Der Spalt zeigt nach vorn links: Dort steht Lio, und rechts verdeckt die Werkbank das Fass. */
const OPEN = -52;

/** Eine Daube: außen leicht gewölbt, unten und oben verschieden weit, jede ein eigenes Brett mit eigener Höhe und Farbe. */
function stave(kit: Kit, i: number, random: () => number): BufferGeometry {
  const step = 360 / STAVES, wide = (step * RAD) / 2, top = H + (random() - 0.5) * 0.009, out = (random() - 0.5) * 0.004, tone = (random() - 0.5) * 0.36, a = i * step * RAD;
  // Querschnitt [Lage auf der Breite −1…1, Tiefe unter der Außenfläche], Kanten gebrochen
  const section: V2[] = [[-1, 0.004], [-0.93, 0.0005], [0, -0.003], [0.93, 0.0005], [1, 0.004], [1, WALL], [-1, WALL]], rows = [0, 0.02, 0.14, 0.32, 0.5, 0.68, 0.86, 0.985, 1], n = section.length;
  const points: number[] = [], index: number[] = [];
  rows.forEach((t, k) => { const y = t * top, r = radius(y) + out - (k === 0 || k === rows.length - 1 ? 0.0025 : 0), half = wide * radius(y) - 0.0015; for (const [u, d] of section) { const q = r - d, x = u * half; points.push(Math.sin(a) * q + Math.cos(a) * x, y, Math.cos(a) * q - Math.sin(a) * x); } });
  for (let k = 0; k < rows.length - 1; k++) for (let j = 0; j < n; j++) { const p = k * n + j, q = k * n + ((j + 1) % n); index.push(p, q, q + n, p, q + n, p + n); }
  const last = (rows.length - 1) * n;
  for (let j = 1; j < n - 1; j++) index.push(0, j + 1, j, last, last + j, last + j + 1);
  const g = kit.uv(finish(orient({ points, index }), { crease: 40 }), "grain", { along: "y", offset: [random() * 7, random() * 5] });
  kit.paint(g, { tone });
  // Oberkante abgegriffen, unten Schmutz, am Rand der Öffnung angesengt
  kit.paint(g, { wear: 0.9, where: ([x, y, z]) => (y > H - 0.03 ? 0.35 + 0.6 * kit.noise(x * 16, y * 16, z * 16) : 0) });
  kit.paint(g, { dirt: 0.75, where: ([x, y, z]) => Math.max(0, 1 - y / 0.12) * (0.5 + kit.noise(x * 9, 0, z * 9)) });
  kit.paint(g, { tone: -1, dirt: 0.8, where: ([x, y, z], n) => { const r = Math.hypot(x, z), inside = n[0] * x + n[2] * z < 0; return inside && r < radius(y) - WALL * 0.5 ? 0.55 : 0; } });
  g.userData.painted = true;
  return g;
}

/** Reifen: Flacheisen, kegelig wie das Fass, überlappt und vernietet. */
function hoops(kit: Kit): Object3D[] {
  const rows: [y: number, h: number, seam: number][] = [[0.052, 0.042, 40], [0.2, 0.036, -75], [H - 0.215, 0.036, 118], [H - 0.052, 0.044, -20]], iron: BufferGeometry[] = [], heads: V3[][] = [];
  for (const [y, h, seam] of rows) {
    const a = radius(y - h / 2) + 0.003, b = radius(y + h / 2) + 0.003, t = 0.0045;
    iron.push(kit.place(kit.lathe([[a, y - h / 2], [a + t, y - h / 2 + 0.001], [b + t, y + h / 2 - 0.001], [b, y + h / 2]], { segments: 34, bevel: 0 }), { rotate: [0, seam, 0] }));
    const at = (deg: number, r: number, q: number): V3 => [Math.sin(deg * RAD) * r, q, Math.cos(deg * RAD) * r];
    // Überlappung: ein zweites Stück Band, 7 cm lang
    iron.push(kit.tube([-6, -2, 2, 6].map((d) => at(seam + d, (a + b) / 2 + t + 0.0015, y)), 0, { profile: [[-h / 2 + 0.002, -0.0022], [h / 2 - 0.002, -0.0022], [h / 2 - 0.002, 0.0022], [-h / 2 + 0.002, 0.0022]], normal: at(seam, 1, 0) }));
    heads.push([-3.4, 3.4].map((d) => at(seam + d, (a + b) / 2 + t + 0.003, y)));
  }
  const g = kit.merge(...iron);
  kit.paint(g, { wear: 0.85, where: ([x, y, z], n) => (Math.abs(n[1]) > 0.5 ? 0.8 : 0.3 * kit.noise(x * 12, y * 30, z * 12, 2) ** 2) });
  kit.paint(g, { dirt: 0.55, where: ([x, y, z]) => Math.max(0, kit.noise(x * 7, y * 7, z * 7, 6) * 1.6 - 0.7) });
  g.userData.painted = true;
  return [kit.mesh(g, "nietenstahl"), kit.mesh(kit.merge(...heads.map((row) => kit.merge(...row.map((p) => kit.rivets([p], { radius: 0.0075, up: [p[0], 0, p[2]], segments: 7 }))))), "nietenstahl")];
}

/** Hier hat zuletzt jemand geschöpft, hier glüht es am hellsten. Liegt so, dass man es über den Rand hinweg sieht. */
const HOT: V2 = [-0.07, -0.03];
/** Oberfläche des Pulvers: hinten hoch, zur Kamera hin abfallend, eine Mulde an der Schöpfstelle. */
const heap = (kit: Kit, x: number, z: number) => {
  const r = Math.hypot(x, z), hollow = Math.exp(-((x - HOT[0]) ** 2 + (z - HOT[1]) ** 2) / 0.009);
  return FILL + 0.055 * Math.exp(-((x - 0.03) ** 2 + (z + 0.14) ** 2) / 0.022) - 0.016 * hollow - 0.02 * Math.max(0, r / 0.28 - 0.8) * 4 + 0.02 * (kit.noise(x * 15 + 3, 0, z * 15) - 0.5);
};
/** Scheibe aus lauter gleich großen Dreiecken: `rings` Kränze mit 6, 12, 18 … Punkten. */
function surface(kit: Kit, r: number, rings: number, lift: (x: number, z: number) => number): BufferGeometry {
  const points: number[] = [], index: number[] = [], first = (k: number) => (k ? 1 + 3 * k * (k - 1) : 0), add = (x: number, z: number) => points.push(x, heap(kit, x, z) + lift(x, z), z);
  add(0, 0);
  for (let k = 1; k <= rings; k++) for (let i = 0; i < 6 * k; i++) { const a = (i / (6 * k)) * 2 * Math.PI, q = (r * k) / rings; add(Math.sin(a) * q, Math.cos(a) * q); }
  for (let k = 1; k <= rings; k++) for (let side = 0; side < 6; side++) for (let i = 0; i < k; i++) {
    const outer = (n: number) => first(k) + ((side * k + n) % (6 * k)), inner = (n: number) => (k === 1 ? 0 : first(k - 1) + ((side * (k - 1) + n) % (6 * (k - 1))));
    index.push(inner(i), outer(i), outer(i + 1));
    if (i < k - 1) index.push(inner(i), outer(i + 1), inner(i + 1));
  }
  return finish({ points, index }, { crease: 80 });
}
function powder(kit: Kit): Object3D[] {
  // Drei Schichten: unten das Heißeste, darüber Glut, zuoberst eine kalte Kruste. Was durch die Risse scheint, liegt tiefer.
  const crack = (x: number, z: number, f: number, shift: number) => Math.min(Math.abs(kit.noise(x * f + shift, 1, z * f, 3) - 0.5), Math.abs(kit.noise(x * f + 40 + shift, 1, z * f, 9) - 0.5)) * 2;
  const near = (x: number, z: number, size = 0.014) => Math.exp(-((x - HOT[0]) ** 2 + (z - HOT[1]) ** 2) / size);
  const heart = surface(kit, 0.29, 7, (x, z) => -0.004 - 0.02 * (1 - near(x, z, 0.03))), ember = surface(kit, 0.291, 12, (x, z) => -0.004 + Math.min(0.005, (crack(x, z, 24, 7) - 0.12 - 0.3 * near(x, z, 0.012)) * 0.05));
  const crust = surface(kit, 0.292, 17, (x, z) => Math.min(0.011, (crack(x, z, 21, 0) - 0.075 - 0.3 * near(x, z, 0.012)) * 0.14));
  kit.paint(crust, { tone: -0.5, dirt: 0.5, wear: 0 });
  crust.userData.painted = true;
  // Körner und Brocken: glühend im Krater, dunkel am Rand
  const random = kit.rng("körner"), grain = (r: number) => kit.place(kit.lathe([[0, -r], [r * 0.9, -r * 0.35], [r * 0.8, r * 0.5], [0, r * 0.9]], { segments: 4, bevel: 0 }), { rotate: [random() * 180, random() * 180, 0] });
  const strew = (count: number, size: V2, spread: number, focus = 0.6) => kit.merge(...Array.from({ length: count }, () => { const a = random() * 2 * Math.PI, q = Math.sqrt(random()) * spread, x = Math.sin(a) * q + HOT[0] * focus, z = Math.cos(a) * q + HOT[1] * focus, s = size[0] + (size[1] - size[0]) * random() ** 2; return kit.place(grain(s), { at: [x, heap(kit, x, z) + s * 0.55, z] }); }));
  const dark = strew(54, [0.004, 0.012], 0.2);
  kit.paint(dark, { tone: -0.3, wear: 0.15 }); dark.userData.painted = true;
  return [
    kit.part("pulver-herz", kit.mesh(heart, "leuchten-gold", { castShadow: false })), kit.part("pulver-glut", kit.mesh(ember, "leuchten-orange", { castShadow: false })),
    kit.mesh(crust, "tafel"), kit.mesh(dark, "tafel"),
    kit.part("pulver-koerner", kit.mesh(strew(80, [0.0035, 0.008], 0.13, 0.9), "leuchten-orange", { castShadow: false }), kit.mesh(strew(44, [0.0025, 0.0055], 0.09, 1), "leuchten-flamme", { castShadow: false })),
  ];
}

/** Deckel: vier Bretter auf zwei Leisten, liegt hinten rechts auf dem Rand und vorn auf dem Griff der Schaufel. */
function lid(kit: Kit): Object3D[] {
  const R = 0.327, T = 0.024, planks: BufferGeometry[] = [], widths = [0.15, 0.168, 0.18, 0.156], total = widths.reduce((a, b) => a + b, 0), tone = [0.2, -0.25, 0.1, -0.05];
  let x = -total / 2;
  widths.forEach((w, i) => {
    // Kreisabschnitt zwischen zwei Schnitten: Umriss aus Bogenpunkten
    const a = Math.max(-R, x + 0.0015), b = Math.min(R, x + w - 0.0015), arc = (from: number, to: number, s: number) => Array.from({ length: 6 }, (_, k): V2 => { const q = from + ((to - from) * k) / 5; return [q, s * Math.sqrt(Math.max(1e-6, R * R - q * q))]; });
    const g = kit.place(kit.extrude([...arc(a, b, -1), ...arc(b, a, 1)], { depth: T, bevel: 0.0035, segments: 1, rim: 0 }), { at: [0, 0, 0.0012 * (i % 2)], rotate: [-90, 0, 0] });
    kit.paint(kit.uv(g, "grain", { along: "z", offset: [i * 1.7, i * 0.9] }), { tone: tone[i] });
    planks.push(kit.paint(kit.uv(g, "grain", { along: "z", offset: [i * 1.7, i * 0.9] }), { tone: tone[i] }));
    x += w;
  });
  const boards = kit.merge(...planks);
  kit.paint(boards, { wear: 0.85, where: ([a, y, b], n) => (Math.abs(n[1]) < 0.9 && y > T * 0.4 ? 0.3 + 0.7 * kit.noise(a * 11, 0, b * 11) : 0) });
  boards.userData.painted = true;
  const batten = (z: number, w: number) => kit.place(kit.board(w, 0.02, 0.055, { bevel: 0.004, rim: 0, along: "x" }), { at: [0, T + 0.009, z] });
  const handle = kit.tube([[-0.06, T + 0.018, 0], [-0.052, T + 0.052, 0], [0.052, T + 0.052, 0], [0.06, T + 0.018, 0]], 0.0075, { bend: 0.022, bendSegments: 3, radial: 8 });
  const nails = kit.rivets([-0.24, -0.08, 0.08, 0.24].flatMap((q) => [-0.13, 0.13].map((z): V3 => [q * (Math.abs(q) > 0.2 ? 0.94 : 1), T + 0.019, z])), { radius: 0.0055, up: [0, 1, 0], segments: 6 });
  const g = kit.pivot("deckel", [0, 0, 0],
    kit.mesh(boards, "holz-dunkel"), kit.mesh(kit.merge(batten(-0.13, 0.55), batten(0.13, 0.55)), "holz-dunkel"),
    kit.mesh(handle, "nietenstahl"), kit.mesh(kit.merge(nails, bolts(kit, [[-0.062, T + 0.018, 0], [0.062, T + 0.018, 0]], 0.013, [0, 1, 0], 0.006)), "nietenstahl"));
  return [g];
}

/** Warnraute mit Flamme, auf die Dauben genagelt. */
function warning(kit: Kit): Object3D[] {
  const s = 0.098, diamond = (r: number): V2[] => [[0, -r], [r, 0], [0, r], [-r, 0]], y = 0.36, z = radius(y) + 0.006;
  const flame: V2[] = kit.curve([[0.004, 0.062], [0.03, 0.022], [0.034, -0.012], [0.02, -0.04], [-0.006, -0.05], [-0.03, -0.036], [-0.034, -0.008], [-0.022, 0.012], [-0.016, 0.002], [-0.008, 0.02], [0.004, 0.062]], 3).slice(0, -1);
  const core: V2[] = kit.curve([[0.004, 0.006], [0.013, -0.016], [0.006, -0.036], [-0.01, -0.034], [-0.014, -0.018], [-0.004, -0.012], [0.004, 0.006]], 3).slice(0, -1);
  const bend = (g: BufferGeometry) => kit.deform(g, (p) => { p.z -= p.x * p.x * 1.5; });
  const put = (g: BufferGeometry, dz = 0) => kit.place(bend(g), { at: [0, y, z + dz] });
  return [
    kit.mesh(put(kit.extrude(diamond(s), { depth: 0.004, bevel: 0, round: 0.008 })), "tafel"),
    kit.mesh(kit.paint(put(kit.extrude({ outline: diamond(s + 0.004), holes: [diamond(s - 0.009)] }, { depth: 0.007, bevel: 0.0015, segments: 1, rim: 0 }), -0.001), { wear: 0.6, dirt: 0.15 }), "kupfer"),
    kit.part("fass-flamme", kit.mesh(put(kit.extrude({ outline: flame, holes: [core] }, { depth: 0.003, bevel: 0 }), 0.0035), "leuchten-orange", { castShadow: false })),
    kit.mesh(bolts(kit, [[0, y + s - 0.02, z + 0.004], [0, y - s + 0.02, z + 0.004]], 0.0048), "messing"),
  ];
}

/** Schaufel aus Messing, Spitze nach −Z. Sie steckt senkrecht im Pulver, auf ihrem Griff liegt der Deckel. */
function scoop(kit: Kit): Object3D[] {
  const blade = kit.tube([[0, 0, -0.15], [0, 0, -0.1], [0, 0, 0.02], [0, 0.004, 0.035]], 0, { normal: [0, 1, 0], profile: [[-0.045, 0.024], [-0.034, 0.003], [-0.016, -0.004], [0.016, -0.004], [0.034, 0.003], [0.045, 0.024], [0.0425, 0.024], [0.032, 0.0055], [0.015, -0.0015], [-0.015, -0.0015], [-0.032, 0.0055], [-0.0425, 0.024]], taper: (t) => (t < 0.25 ? 0.8 + t * 0.8 : 1) });
  const neck = kit.tube([[0, 0.006, 0.02], [0, 0.014, 0.06], [0, 0.014, 0.09]], 0.0075, { radial: 8 });
  const grip = kit.place(kit.lathe([[0, 0], [0.012, 0], [0.0125, 0.012], [0.0105, 0.018], [0.0155, 0.05], [0.0145, 0.082], [0.009, 0.1], [0, 0.102]], { segments: 10, bevel: 0 }), { at: [0, 0.014, 0.084], rotate: [90, 0, 0] });
  const g = kit.group(kit.mesh(kit.paint(blade, { wear: 0.8 }), "messing"), kit.mesh(neck, "messing"), kit.mesh(kit.paint(grip, { wear: 0.5 }), "holz"));
  return [g];
}

export default defineAsset({
  id: "fass",
  budget: { triangles: 12000, size: [0.72, 0.94, 0.72] },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.22 });
    const random = kit.rng("dauben"), cover = lid(kit)[0], tool = scoop(kit)[0];
    // Der Deckel kippt um die Kante gegenüber der Öffnung
    const tilt = 15.5, yaw = OPEN, away: V3 = [-Math.sin(yaw * RAD), 0, -Math.cos(yaw * RAD)];
    cover.rotation.set(0, yaw * RAD, 0); cover.rotateX(-tilt * RAD);
    cover.position.set(-away[0] * -0.02, H + 0.004 + Math.sin(tilt * RAD) * 0.292, -away[2] * -0.02);
    // Schaufel: lehnt zur Angelseite hin, das Ende ihres Griffs berührt die Unterseite des Deckels
    const side = (OPEN + 42) * RAD, out = 0.195, lean = (OPEN < 0 ? 24 : -24) * RAD, length = 0.186, x = Math.sin(side) * out, z = Math.cos(side) * out + 0.012, end = x + Math.sin(lean) * length;
    const under = H + 0.004 + Math.tan(tilt * RAD) * (0.292 + end * Math.sin(OPEN * RAD) + z * Math.cos(OPEN * RAD));
    tool.rotation.set(-90 * RAD, 0, 0); tool.rotateY(lean);
    tool.position.set(x, under - Math.cos(lean) * length - 0.004, z);
    return kit.group(
      kit.mesh(kit.merge(...Array.from({ length: STAVES }, (_, i) => stave(kit, i, random))), "holz-dunkel"),
      ...hoops(kit), ...powder(kit), cover, tool, ...warning(kit),
      kit.marker("emit", "fass", [HOT[0], FILL + 0.03, HOT[1]], [Math.sin(OPEN * RAD), 1.6, Math.cos(OPEN * RAD)]),
      kit.marker("light", "fass", [HOT[0] - 0.03, FILL + 0.085, HOT[1] + 0.05]),
      kit.marker("anchor", "fass-griff", [Math.sin(OPEN * RAD) * 0.3, H + 0.02, Math.cos(OPEN * RAD) * 0.3], [0, 1, 0]), kit.marker("anchor", "fass-blick", [0.05, H, 0.1]),
      kit.hotspot("hotspot-fass", kit.place(kit.bevelBox(0.8, 1, 0.8, { bevel: 0 }), { at: [0, 0.5, 0] })),
    );
  },
});
