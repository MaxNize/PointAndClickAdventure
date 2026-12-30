// Bläschen auf dem Sud (FA-E-66): Am Rand reihen sie sich zum Ring, darüber steigen Perlen auf und wandern zur Mitte. Jedes ist ein eigenes Netz,
// damit die Kantenglättung seine Bewegung kennt. Sie wachsen und bleiben stehen, statt zu flimmern.
import { MathUtils, Mesh, SphereGeometry, type BufferGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LEVEL } from "./level.ts";
import { dress } from "./surface.ts";
import type { HeatLook } from "./heatLook.ts";

const { smoothstep, damp } = MathUtils;
/** Glieder des Rings, sein Halbmesser (m) und wie weit er vor jeder Schaumstufe nach innen weicht, sonst deckte der Schaum ihn zu, Perlen und ihr Weg nach innen (m) */
const LINKS = 26, RING = 0.252, INSIDE = [0, 0.05, 0.08] as const, PEARLS = 18, INNER = 0.05;
const part = (n: number) => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
/** Halbe Kugel (m), etwas flacher: So liegt eine Blase auf dem Sud. */
const dome = (r: number) => new SphereGeometry(r, 16, 8, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.8, 1);
/** Drei Bläschen nebeneinander auf dem Bogen des Rings, verschieden groß. So schließt er sich ohne Lücke. */
function link(i: number): BufferGeometry {
  const step = (2 * Math.PI) / LINKS;
  return mergeGeometries([-1, 0, 1].map((k) => { const a = (k * step) / 3, r = 0.0105 + 0.005 * part(i * 3 + k), q = RING + 0.008 * (part(i * 5 + k + 50) - 0.5); return dome(r).translate(q * Math.cos(a) - RING, 0, q * Math.sin(a)); }));
}
type Pearl = { mesh: Mesh; age: number; life: number; turn: number };

/** `pale`: Schlieren des Assets, von ihnen kommen Material und Bemalung */
export function createBubbles(pale: Mesh) {
  const make = (g: BufferGeometry, glow: number) => { const m = new Mesh(dress(g, pale.geometry), pale.material); m.castShadow = false; m.visible = false; m.userData.glow = glow; return m; };
  const links = Array.from({ length: LINKS }, (_, i) => {
    const mesh = make(link(i), 1), a = (2 * Math.PI * i) / LINKS;
    mesh.rotation.y = -a;
    // Reihenfolge, in der die Glieder kommen: gestreut, damit überall Lücken bleiben und nicht ein halber Ring steht
    return { mesh, turn: a, from: ((i * 11) % LINKS) / LINKS, size: 0 };
  });
  const ball = dome(0.016), pearls = Array.from({ length: PEARLS }, (_, i): Pearl => ({ mesh: make(ball, 0.8), age: part(i + 9), life: 1.6 + 0.9 * part(i + 30), turn: part(i + 60) * 2 * Math.PI }));
  let radius: number = RING;
  const now = { ring: 0, still: 0, pearls: 0, roll: 0 };
  const ring = (dt: number) => {
    for (const l of links) {
      l.size = damp(l.size, smoothstep(now.ring, l.from * 0.94, l.from * 0.94 + 0.06), 9, dt);
      l.mesh.visible = l.size > 0.03; l.mesh.scale.setScalar(Math.max(0.03, l.size)); l.mesh.position.set(radius * Math.cos(l.turn), LEVEL + 0.004, radius * Math.sin(l.turn)); l.mesh.userData.glow = 0.55 + 0.75 * now.still;
    }
  };
  const float = (dt: number) => {
    for (const [i, p] of pearls.entries()) {
      p.age += (dt / p.life) * (1 + 0.5 * now.roll);
      if (p.age >= 1) { p.age %= 1; p.turn += 2.4 + part(i + 90); }
      const on = i / PEARLS < now.pearls, q = MathUtils.lerp(radius - 0.03, INNER + 0.13 * part(i + 120), smoothstep(p.age, 0, 0.8));
      // Wächst, wandert und zergeht im Sud
      const size = (0.55 + 0.6 * part(i + 150) + 1.9 * now.roll * part(i + 180)) * smoothstep(p.age, 0, 0.3) * (1 - smoothstep(p.age, 0.86, 1));
      p.mesh.visible = on && size > 0.02; p.mesh.scale.setScalar(Math.max(0.02, size)); p.mesh.position.set(q * Math.cos(p.turn), LEVEL + 0.003, q * Math.sin(p.turn));
    }
  };
  return {
    meshes: [...links.map((l) => l.mesh), ...pearls.map((p) => p.mesh)],
    /** Folgt dem Aussehen in rund einer Viertelsekunde. Ohne `look` gehen alle weg. `foam`: Stufe des Schaums, 0 bis 2 */
    update(dt: number, look: HeatLook | undefined, foam: number) {
      radius = damp(radius, RING - INSIDE[foam]!, 6, dt);
      for (const key of ["ring", "still", "pearls", "roll"] as const) now[key] = damp(now[key], look?.[key] ?? 0, 8, dt);
      ring(dt); float(dt);
    },
    /** Sofort weg, auch wenn die Uhr steht */
    rest() {
      radius = RING;
      for (const key of ["ring", "still", "pearls", "roll"] as const) now[key] = 0;
      for (const l of links) { l.size = 0; l.mesh.visible = false; }
      for (const p of pearls) p.mesh.visible = false;
    },
    dispose() { for (const m of this.meshes) { m.geometry.dispose(); m.removeFromParent(); } },
  };
}
