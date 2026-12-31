// Schaum als Anzeige (FA-E-63): Derselbe Schaumberg wie im Raum, aber Kugel für Kugel. Bei einem und zwei Fehlern wächst nur ein Kranz an der
// Wand, damit man die Blasen weiter sieht. Beim dritten schließt er sich und läuft über den Rand. Zwischen den Stufen steht er still.
import { MathUtils, Mesh, SphereGeometry, type BufferAttribute, type BufferGeometry } from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LEVEL } from "./level.ts";
import { dress } from "./surface.ts";

type Ball = { at: [number, number, number]; r: number; /** Stufe, ab der sie wächst */ from: number; tongue: boolean };
/** Netz einer Kugel, fein genug für die nahe Ansicht: die des Assets sind für die Totale gebaut. */
const ROUND = [20, 12] as const, CORNERS = (ROUND[0] + 1) * (ROUND[1] + 1);
/** Halbmesser des Schaumbergs (m), darüber beginnen die Zungen am Rand */
const WIDE = 0.3, OUTSIDE = 0.32;
/** So weit reicht der Schaum, solange er unter dem Rand steht (m). Darüber schaute er durch die Wand. */
const WALL = 0.312;
const { smoothstep, smootherstep, clamp, lerp } = MathUtils;

/** Zusammenhängende Teile des Netzes: Ecken am selben Ort gehören zusammen, ebenso die eines Dreiecks. */
function partsOf(geometry: BufferGeometry): number[][] {
  const p = geometry.getAttribute("position"), index = geometry.getIndex()!, up = Array.from({ length: p.count }, (_, i) => i), seen = new Map<string, number>();
  const find = (i: number): number => { let r = i; while (up[r] !== r) r = up[r]!; up[i] = r; return r; };
  for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(5)).join(), first = seen.get(key); if (first === undefined) seen.set(key, i); else up[find(i)] = find(first); }
  for (let i = 0; i < index.count; i += 3) { const a = find(index.getX(i)); up[find(index.getX(i + 1))] = a; up[find(index.getX(i + 2))] = a; }
  return [...Map.groupBy(up.keys(), find).values()];
}

/** Ab welcher Stufe eine Kugel wächst: außen zuerst, dann die Mitte, zuletzt die Zungen von oben nach unten */
export function startOf(radius: number, height: number): number {
  if (radius > OUTSIDE) return 2.55 + 0.35 * clamp((1.035 - height) / 0.2, 0, 1);
  const q = radius / WIDE;
  if (q > 0.84) return (1 - q) * 3;
  return q > 0.76 ? 1.1 + (0.84 - q) * 4 : 2 + (0.76 - q) * 0.7;
}
/** Wie hoch der Berg in dieser Stufe steht, Anteil */
const heightAt = (level: number) => (level <= 1 ? 0.3 : lerp(0.3, level <= 2 ? 0.62 : 1, level <= 2 ? level - 1 : smoothstep(level, 2, 2.8)) + (level > 2 ? 0.32 * (1 - smoothstep(level, 2, 2.8)) : 0));

/** Kugeln des Schaumbergs, dazu zu jeder eine kleine daneben: So wirkt er wie Schaum und nicht wie Perlen. */
function ballsOf(geometry: BufferGeometry): Ball[] {
  const p = geometry.getAttribute("position");
  return partsOf(geometry).flatMap((verts, n): Ball[] => {
    const at = verts.reduce((m, v) => [m[0]! + p.getX(v), m[1]! + p.getY(v), m[2]! + p.getZ(v)], [0, 0, 0]).map((v) => v / verts.length) as Ball["at"], r = 0.94 * Math.max(...verts.map((v) => Math.hypot(p.getX(v) - at[0], p.getY(v) - at[1], p.getZ(v) - at[2])));
    const radius = Math.hypot(at[0], at[2]), a = n * 2.4, small: Ball["at"] = [at[0] + Math.cos(a) * r * 0.9, at[1] + r * 0.25, at[2] + Math.sin(a) * r * 0.9], ball = { at, r, from: startOf(radius, at[1]), tongue: radius > OUTSIDE };
    return [ball, { ...ball, at: small, r: r * (0.3 + 0.2 * Math.abs(Math.sin(n * 7.3))), from: ball.from + 0.1 }];
  });
}

export function* creatingFoam(model: Mesh) {
  const balls = ballsOf(model.geometry);
  yield "Schaum: Kugeln";
  const spheres = balls.map(({ r }) => new SphereGeometry(r, ...ROUND));
  yield "Schaum: Netz";
  const geometry = dress(mergeGeometries(spheres), model.geometry), at = geometry.getAttribute("position") as BufferAttribute, from = at.clone();
  const mesh = new Mesh(geometry, model.material);
  mesh.name = "zeitspiel-schaum"; mesh.userData.glow = 0.42; mesh.castShadow = false;
  let level = 0, way = { from: 0, to: 0, t: 1, sec: 1 }, drawn = -1;
  const shape = () => {
    const high = heightAt(level), over = smoothstep(level, 2, 2.6);
    for (const [n, { at: [cx, y, cz], r, from: start, tongue }] of balls.entries()) {
      const inside = tongue ? 1 : lerp(Math.min(1, Math.max(0, WALL - r) / Math.hypot(cx, cz)), 1, over), x = cx * inside, z = cz * inside;
      const size = smoothstep(level, start, start + 0.45), lift = tongue ? 0 : (y - LEVEL) * (high - 1);
      for (let v = n * CORNERS; v < (n + 1) * CORNERS; v++) at.setXYZ(v, x + from.getX(v) * size, y + lift + from.getY(v) * size, z + from.getZ(v) * size);
    }
    at.needsUpdate = true;
  };
  mesh.frustumCulled = false;
  return {
    mesh,
    get level() { return level; },
    to(next: number, sec: number) { if (next !== way.to) way = { from: level, to: next, t: 0, sec }; },
    update(dt: number) {
      way.t += dt;
      level = lerp(way.from, way.to, smootherstep(way.t, 0, way.sec));
      mesh.visible = level > 0.01;
      if (level !== drawn) { drawn = level; shape(); }
    },
    dispose() { geometry.dispose(); mesh.removeFromParent(); },
  };
}
