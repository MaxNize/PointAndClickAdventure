// Zutaten fallen in den Sud (FA-E-66), ohne Hand und ohne Gefäß. Was passt, taucht ein, treibt und vergeht, solange es zieht. Was nicht passt,
// schwebt wieder nach oben hinaus. Netze aus dem Code, bis es eigene gibt. In welcher Form eine Zutat fällt, sagt der Raum (`brew.drops`).
import { CylinderGeometry, Group, MathUtils, Mesh, SphereGeometry, TubeGeometry, CatmullRomCurve3, Vector3, type BufferGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Library, MaterialName } from "../../../../materials/library.ts";
import type { DropForm } from "../../../../world/timingSchema.ts";
import { FALL, LEVEL } from "./level.ts";

export type DropKind = "in" | "back";
type Bit = { mesh: Mesh; x: number; z: number; after: number };
/** `left`: wie viel vom Ziehen noch übrig ist, 1 bis 0. Danach vergeht, was noch treibt. */
type Fall = { item: string; bits: Bit[]; kind: DropKind; age: number; gone: number; left: number; size: number; wet: boolean[] };
const { clamp, damp, lerp, smoothstep } = MathUtils;
/** Höhe, in der eine Zutat ins Bild kommt (m über dem Sud), Dauer des Wegs zurück und der Pause davor (s) */
const HIGH = 0.95, RISE = 0.7, HANG = 0.25;

const ball = (r: number, y = 1) => new SphereGeometry(r, 18, 12).scale(1, y, 1);
const mushroom = () => mergeGeometries([new SphereGeometry(0.026, 20, 10, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.75, 1), new CylinderGeometry(0.0085, 0.011, 0.034, 12).translate(0, -0.016, 0), new CylinderGeometry(0.0255, 0.012, 0.006, 20).translate(0, -0.003, 0)]);
/** Zweig mit gegenständigen Blättern */
function sprig(): BufferGeometry {
  const stem = new CatmullRomCurve3([new Vector3(-0.085, 0, 0), new Vector3(-0.03, 0.007, 0.007), new Vector3(0.035, 0.005, -0.005), new Vector3(0.09, 0.012, 0.005)]);
  const leaves = Array.from({ length: 12 }, (_, i) => { const at = stem.getPoint(0.28 + 0.06 * i), side = i % 2 ? 1 : -1; return ball(0.021 - 0.0008 * i, 0.16).scale(1, 1, 0.42).translate(0.017, 0, 0).rotateY(side * -0.85).translate(at.x, at.y, at.z); });
  return mergeGeometries([new TubeGeometry(stem, 20, 0.0026, 7), ...leaves]);
}
type Spec = { of(): BufferGeometry; material: MaterialName; glow: number; /** Wann jedes Stück fällt (s nach dem ersten) */ after: readonly number[]; wide: number };
/** So fallen Pilze und Tau, wie ihre Klänge es vorgeben (`MUSHROOMS_AT`, `DEW_AT` in sound/blocks/brauen.ts). Ein Test vergleicht beide. */
export const MUSHROOMS = [0, 0.15, 0.27, 0.46, 0.59] as const, DEW = [0, 0.17, 0.31, 0.5, 0.62, 0.83, 1.06] as const;
const SPECS: Readonly<Record<DropForm, Spec>> = {
  // Dichte Tropfen hintereinander, im Fall lang gezogen: ein dünner Strahl
  stream: { of: () => ball(0.011, 3.2), material: "leuchten-glut", glow: 0.9, after: Array.from({ length: 14 }, (_, i) => i * 0.045), wide: 0.012 },
  mushrooms: { of: mushroom, material: "leuchten-eisen", glow: 0.34, after: MUSHROOMS, wide: 0.11 },
  dew: { of: () => ball(0.0125, 1.25), material: "leuchten-mond", glow: 1.1, after: DEW, wide: 0.09 },
  sprig: { of: sprig, material: "leuchten-gruen", glow: 0.55, after: [0], wide: 0 },
};
/** Wo die Zutaten landen (m um die Mitte), links vorn neben dem Löffel */
const AT = { x: -0.05, z: 0.03 } as const;

/** `splash`: Eine Zutat trifft den Sud. */
export function createDrops(library: Library, splash: (x: number, z: number) => void) {
  const group = new Group(), falls = new Set<Fall>(), nets = new Map<DropForm, BufferGeometry>();
  group.name = "zeitspiel-zutaten";
  const netOf = (form: DropForm) => { let g = nets.get(form); if (!g) nets.set(form, (g = SPECS[form].of())); return g; };
  const land = (fall: Fall, i: number, { x, z }: Bit) => { if (fall.wet[i]) return; fall.wet[i] = true; if (i % 4 === 0 || fall.bits.length < 10) splash(x, z); };
  /** Höhe über dem Sud: fällt, taucht ein, schwebt bei `back` wieder hinaus */
  const heightOf = ({ kind }: Fall, t: number, calm: boolean) => {
    if (t < FALL) return calm ? 0 : HIGH * (1 - (t / FALL) ** 2);
    if (kind === "in") return -0.03 * Math.sin(Math.PI * clamp((t - FALL) / 0.45, 0, 1));
    return 0.03 + HIGH * smoothstep(t, FALL + HANG, FALL + HANG + RISE) ** 2;
  };
  const place = (fall: Fall, calm: boolean) => {
    for (const [i, bit] of fall.bits.entries()) {
      const t = fall.age - bit.after, { mesh } = bit, melted = fall.kind === "in" ? 1 - fall.gone : 1;
      mesh.visible = t > (calm ? FALL * 0.6 : 0) && melted > 0.03;
      if (!mesh.visible) continue;
      const y = heightOf(fall, t, calm), spin = 0.25 * Math.max(0, t - FALL);
      if (t >= FALL) land(fall, i, bit);
      const c = Math.cos(spin), s = Math.sin(spin);
      mesh.position.set(bit.x * c - bit.z * s, LEVEL + 0.008 + y, bit.x * s + bit.z * c);
      mesh.rotation.set(0.5 * Math.sin(i * 3 + Math.min(t, FALL) * 7), i * 2.1 + spin, 0.4 * Math.cos(i * 5 + Math.min(t, FALL) * 6));
      mesh.scale.setScalar(Math.max(0.03, melted * fall.size));
    }
  };
  const drop = (fall: Fall) => { for (const { mesh } of fall.bits) mesh.removeFromParent(); falls.delete(fall); };
  const age = (fall: Fall, dt: number, left: number, calm: boolean) => {
    fall.age += dt; fall.left = Math.min(fall.left, left);
    const since = fall.age - fall.bits.at(-1)!.after - FALL;
    if (fall.kind === "in" && since > 0.6) { fall.size = damp(fall.size, lerp(0.75, 1, fall.left), 6, dt); if (fall.left <= 0) fall.gone += dt / 1.2; }
    place(fall, calm);
    if (fall.gone >= 1 || (fall.kind === "back" && since > HANG + RISE)) drop(fall);
  };
  return {
    group,
    fall(item: string, form: DropForm, kind: DropKind) {
      const { after, material, glow, wide } = SPECS[form], bits = after.map((late, i): Bit => {
        const mesh = new Mesh(netOf(form), library.get(material)), a = i * 2.4, q = wide * Math.sqrt((i + 0.4) / after.length);
        mesh.userData.glow = glow; mesh.castShadow = false; mesh.visible = false; group.add(mesh);
        return { mesh, x: AT.x + q * Math.cos(a), z: AT.z + q * Math.sin(a), after: late };
      });
      falls.add({ item, bits, kind, age: 0, gone: 0, left: 1, size: 1, wet: [] });
    },
    /** `pulls`: Zutat, die gerade zieht. Jede andere ist fertig, auch wenn schon die nächste zieht. */
    update(dt: number, pulls: { readonly item: string; readonly left: number } | undefined, calm: boolean) {
      for (const fall of falls) age(fall, dt, pulls?.item === fall.item ? pulls.left : 0, calm);
    },
    clear() { for (const fall of [...falls]) drop(fall); },
    dispose() { this.clear(); for (const g of nets.values()) g.dispose(); group.removeFromParent(); },
  };
}
