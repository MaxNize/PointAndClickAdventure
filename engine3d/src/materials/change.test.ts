// Verwandlung: wie weit die Linie bei welchem Stand ist, und was die zweite Fassung eines Materials kostet.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix4, Object3D, Vector3, Vector4 } from "three";
import type { Node, NodeMaterial } from "three/webgpu";
import type { ChangeLook } from "../world/effects.ts";
import { createRun, frontOf, markChange, ORIGINS, readChange } from "./changeState.ts";
import { createLibrary } from "./library.ts";
import type { MaterialName } from "./names.ts";

const LOOK: ChangeLook = { color: "#ffd27a", dark: "#7a3a14", rough: 0.2, metal: 1, grain: { scale: 5, strength: 0.2 }, keep: 0.4, edge: { color: "#ff9a3c", strength: 6, width: 0.01 }, ragged: 0.05 };
const run = (at: number, limited = false) => Object.assign(createRun(LOOK, { origins: [new Vector3(1, 2, 3)] }), { at, start: 0.2, end: 1, limited });

test("FA-E-32: Verwandlung: Stand 0 ist genau alt, Stand 1 genau neu, beide ohne Kante, dazwischen läuft die Linie nur vorwärts", () => {
  const none = frontOf(run(0)), all = frontOf(run(1));
  assert.deepEqual([none.any, none.all, none.heat], [0, 0, 0]);
  assert.deepEqual([all.any, all.all, all.heat], [1, 1, 0]);
  const steps = Array.from({ length: 101 }, (_, i) => frontOf(run(i / 100)));
  for (const [i, s] of steps.entries()) assert.ok(i === 0 || s.line >= steps[i - 1]!.line, `Stand ${i} %`);
  assert.equal(steps[50]!.heat, 1);
  // Auch die weiteste Zacke beginnt vor der ersten Stelle
  assert.ok(steps[0]!.line + LOOK.ragged + LOOK.edge.width <= 0.2 + 1e-9);
});

test("FA-E-32: Verwandlung: Mit Reichweite bleibt die Linie dort stehen, und das Material gilt nicht überall", () => {
  const end = frontOf(run(1, true));
  assert.equal(end.all, 0);
  assert.equal(end.heat, 0);
  assert.ok(Math.abs(end.line - 1) < 1e-9);
  assert.ok(Math.abs(frontOf(run(0.95, true)).line - 1) < 1e-9);
});

test("FA-E-32: Verwandlung: Ein bis vier Ausgangspunkte, freie Plätze wiederholen den ersten, eine Richtung ersetzt sie", () => {
  const two = createRun(LOOK, { origins: [new Vector3(1, 0, 0), new Vector3(0, 1, 0)] });
  assert.equal(two.origins.length, ORIGINS);
  assert.deepEqual(two.origins.map((o) => o.toArray()), [[1, 0, 0], [0, 1, 0], [1, 0, 0], [1, 0, 0]]);
  assert.equal(two.axis.length(), 0);
  assert.equal(createRun(LOOK, { axis: new Vector4(0, -1, 0, 2) }).axis.w, 2);
});

test("FA-E-32: Verwandlung: Eine Kopie des Netzes zeigt auf denselben Lauf, statt auf seinem Stand einzufrieren", () => {
  const mesh = new Object3D(), state = { run: run(0), toRoom: new Matrix4() }, undo = markChange(mesh, state), copy = mesh.clone();
  state.run.at = 0.7;
  assert.equal(readChange(copy).run.at, 0.7);
  undo();
  assert.equal(readChange(mesh).run.at, 0);
  assert.equal(readChange(null).run.at, 0);
});

/** Griffe ins Rauschen und wie viele davon in einer Verzweigung stehen */
function fetches(material: NodeMaterial): { all: number; optional: number } {
  const seen = new Set<Node>(), all = new Set<Node>(), optional = new Set<Node>();
  const visit = (node: Node) => {
    if (seen.has(node)) return;
    seen.add(node);
    if ((node as { isTextureNode?: boolean }).isTextureNode) all.add(node);
    const inside = (node as { ifNode?: Node & { isTextureNode?: boolean } }).ifNode;
    if (inside?.isTextureNode) optional.add(inside);
    for (const child of node.getChildren()) visit(child as Node);
  };
  for (const value of Object.values(material)) if ((value as Node | null)?.isNode) visit(value as Node);
  return { all: all.size, optional: optional.size };
}

test("FA-E-32: Verwandlung: höchstens vier Griffe, die zwei neuen nur, wo sich etwas verwandelt, und das Ausgangsmaterial bleibt, wie es ist", () => {
  const library = createLibrary();
  for (const name of ["stein", "gold", "messing", "kupfer", "holz-dunkel", "nietenstahl", "wachs", "samt"] as MaterialName[]) {
    const before = fetches(library.get(name)), after = fetches(library.changing(name));
    assert.deepEqual(fetches(library.get(name)), before, name);
    assert.ok(after.all <= 4, `${name}: ${after.all} Griffe`);
    assert.deepEqual([after.all - before.all, after.optional - before.optional], [2, 2], name);
    assert.equal(library.changing(name), library.changing(name));
    assert.notEqual(library.changing(name), library.get(name));
  }
  for (const name of ["glas", "leuchten-gold", "wasser", "figur", "bild"] as MaterialName[]) assert.throws(() => library.changing(name), /change\.stays/);
});
