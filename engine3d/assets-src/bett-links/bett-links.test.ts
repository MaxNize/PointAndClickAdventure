import assert from "node:assert/strict";
import { test } from "node:test";
import { type Mesh, type Object3D, Vector3 } from "three";
import { paintAOTree } from "../kit/ao.ts";
import { createKit } from "../kit/index.ts";
import bed from "./index.ts";

const inside = (node: Object3D | null, name: string): boolean => !!node && (node.name === name || inside(node.parent, name));
const session = createKit("bett-links"), model = await bed.build(session.kit);
model.updateMatrixWorld(true);
/** Netze unter einem der Knoten, ohne Namen alles Feste: Gestell und Matratze */
function under(...names: string[]): Mesh[] {
  const out: Mesh[] = [], own = ["pivot:decke", "pivot:leinen", "part:wolltuch"];
  model.traverse((node) => { if ((node as Mesh).isMesh && (names.length ? names.some((n) => inside(node, n)) : !own.some((n) => inside(node, n)))) out.push(node as Mesh); });
  return out;
}

/** Ein Feld paralleler Strahlen im Abstand von 1 cm. `u` und `v` spannen es auf, die Strahlen kommen aus der dritten Achse. */
type Field = { u: "x"; v: "y" | "z"; from: "y" | "z"; at: [number, number]; size: [number, number] };
const STEP = 0.01;
/** Von oben auf die Liegefläche: vom Fußende bis unter das Laken bei x = 0,5, dahinter liegt die Matratze offen */
const ABOVE: Field = { u: "x", v: "z", from: "y", at: [-0.77, -0.4], size: [127, 81] };
/** Von vorn auf das, was über die Kante hängt */
const FRONT: Field = { u: "x", v: "y", from: "z", at: [-0.77, 0.1], size: [127, 33] };

/** Wie weit P rechts der Kante AB liegt, mal deren Länge */
const side = (a: Vector3, b: Vector3, { u: p, v: q }: Field, x: number, z: number): number => (b[p] - a[p]) * (z - a[q]) - (b[q] - a[q]) * (x - a[p]);

/** Trägt je Strahl ein, wo er das Dreieck trifft, wenn es das vorderste ist */
function drop([a, b, c]: Vector3[], f: Field, first: Float64Array): void {
  const area = side(a, b, f, c[f.u], c[f.v]);
  if (Math.abs(area) < 1e-12) return;
  const cells = (axis: "x" | "y" | "z", k: 0 | 1): [number, number] => { const v = [a[axis], b[axis], c[axis]]; return [Math.max(0, Math.ceil((Math.min(...v) - f.at[k]) / STEP)), Math.min(f.size[k] - 1, Math.floor((Math.max(...v) - f.at[k]) / STEP))]; };
  const [i0, i1] = cells(f.u, 0), [k0, k1] = cells(f.v, 1);
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
    const x = f.at[0] + i * STEP, z = f.at[1] + k * STEP, wa = side(b, c, f, x, z) / area, wb = side(c, a, f, x, z) / area, wc = 1 - wa - wb, slot = i * f.size[1] + k;
    if (Math.min(wa, wb, wc) >= -1e-9) first[slot] = Math.max(first[slot], wa * a[f.from] + wb * b[f.from] + wc * c[f.from]);
  }
}

function hits(meshes: Mesh[], f: Field): Float64Array {
  const first = new Float64Array(f.size[0] * f.size[1]).fill(-Infinity);
  for (const { geometry, matrixWorld } of meshes) {
    const { position } = geometry.attributes, index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) drop([0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(matrixWorld)), f, first);
  }
  return first;
}

/** Wo `upper` liegt, liegt es mindestens `gap` vor `lower`. `least`: So viele Strahlen müssen `upper` wenigstens treffen. */
function covers(upper: Mesh[], lower: Mesh[], f: Field, { gap = 0.002, least }: { gap?: number; least: number }): void {
  const top = hits(upper, f), low = hits(lower, f), bare: string[] = [];
  const hit = top.filter(Number.isFinite).length;
  assert.ok(hit >= least, `nur ${hit} Strahlen treffen den Stoff`);
  top.forEach((y, i) => { if (Number.isFinite(y) && y < low[i] + gap) bare.push(`${(f.at[0] + Math.floor(i / f.size[1]) * STEP).toFixed(2)}/${(f.at[1] + (i % f.size[1]) * STEP).toFixed(2)}`); });
  assert.equal(bare.length, 0, `${bare.length} von ${hit} Stellen offen: ${bare.slice(0, 6).join(" ")}`);
}

const cover = under("pivot:decke", "pivot:leinen"), shawl = under("part:wolltuch");

test("FA-E-40: Von oben liegt über Vitas Matratze überall Decke, Laken oder Kissen", () => {
  covers(cover, under(), ABOVE, { gap: 0.003, least: ABOVE.size[0] * ABOVE.size[1] });
});

test("FA-E-40: Vorn ragt kein Holz des Gestells durch Decke oder Laken", () => {
  covers(cover, under(), FRONT, { least: 2500 });
});

test("FA-E-40: Das umgeschlagene Laken liegt überall über der Decke, oben und an der Seite", () => {
  covers(under("pivot:leinen"), under("pivot:decke"), ABOVE, { least: 1500 });
  covers(under("pivot:leinen"), under("pivot:decke"), FRONT, { least: 200 });
});

test("FA-E-40: Das Wolltuch liegt überall über der Decke, oben und an der Seite", () => {
  covers(shawl, cover, ABOVE, { least: 2500 });
  covers(shawl, cover, FRONT, { least: 700 });
});

test("FA-E-40: Das Wolltuch ist hinten so hell wie vorn, nicht schwarz wie in einer Wand", () => {
  paintAOTree(model, session.ambient() || {});
  const half = [0, 0], count = [0, 0];
  for (const { geometry: { attributes: { position, color } } } of shawl) for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0.44) continue;
    const back = position.getZ(i) < 0 ? 1 : 0;
    half[back] += color.getX(i); count[back] += 1;
  }
  const [front, back] = half.map((sum, i) => sum / count[i]);
  assert.ok(back > front * 0.85, `hinten ${back}, vorn ${front}`);
});
