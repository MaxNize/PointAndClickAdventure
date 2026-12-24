import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { Node, NodeMaterial } from "three/webgpu";
import { createLibrary } from "./library.ts";
import { MATERIAL_NAMES, type MaterialName } from "./names.ts";
import { readPatterns, setPatterns } from "./patterns.ts";

function nodesOf(material: NodeMaterial): Set<Node> {
  const seen = new Set<Node>();
  const visit = (node: Node) => { if (seen.has(node)) return; seen.add(node); for (const child of node.getChildren()) visit(child as Node); };
  for (const value of Object.values(material)) if ((value as Node | null)?.isNode) visit(value as Node);
  return seen;
}
const reads = (name: MaterialName) => [...nodesOf(createLibrary().get(name))].some((node) => (node as { isTextureNode?: boolean }).isTextureNode);
const size = (name: MaterialName) => nodesOf(createLibrary().get(name)).size;

afterEach(() => setPatterns());

test("FA-E-32: muster=aus: kein Material greift ins Rauschen, und die Rechnung daneben ist auch weg", () => {
  const before = size("ziegel");
  setPatterns(readPatterns("aus"));
  assert.deepEqual(MATERIAL_NAMES.filter(reads), []);
  assert.ok(size("ziegel") < before / 2, `${size("ziegel")} von ${before} Knoten`);
});

test("FA-E-32: muster=aus:ziegel,dielen trifft nur die genannten", () => {
  setPatterns(readPatterns("aus:ziegel,dielen"));
  assert.deepEqual((["ziegel", "dielen", "holz", "messing"] as const).map(reads), [false, false, true, true]);
});

test("FA-E-32: muster=ohne-griffe: kein Griff, die Rechnung bleibt", () => {
  setPatterns(readPatterns("aus"));
  const flat = size("ziegel");
  setPatterns(readPatterns("ohne-griffe"));
  assert.deepEqual(MATERIAL_NAMES.filter(reads), []);
  assert.ok(size("ziegel") > flat * 2);
});

test("FA-E-32: ein falscher Name ist ein Fehler, sonst misst man unbemerkt nichts", () => {
  for (const bad of ["an", "aus:", "aus:mauer", "aus:ziegel,", ""]) assert.throws(() => readPatterns(bad), /Unbekanntes Muster/, bad);
});
