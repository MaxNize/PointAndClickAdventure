// Regler `calm`: gerechnet wird der wirkliche Knoten des Shaders, nicht eine Kopie der Formel.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { float, vec3 } from "three/tsl";
import { calmed } from "./fabricLight.ts";
import { fabricFor, fabricLookSchema, setFabricLook } from "./fabrics.ts";
import type { F, V3 } from "./surface.ts";

type Raw = { type?: string; method?: string; node?: Raw; aNode?: Raw; bNode?: Raw; cNode?: Raw; nodes?: Raw[]; value?: unknown };
/** Rechnet Zahlen, Vektoren, `dot` und `mix` aus */
function valueOf(n: Raw): number[] {
  const wide = (v: number[]) => (v.length === 1 ? [v[0]!, v[0]!, v[0]!] : v);
  if (n.method === "dot") { const [a, b] = [wide(valueOf(n.aNode!)), wide(valueOf(n.bNode!))]; return [a.reduce((s, x, i) => s + x * b[i]!, 0)]; }
  if (n.method === "mix") { const [a, b, t] = [wide(valueOf(n.aNode!)), wide(valueOf(n.bNode!)), valueOf(n.cNode!)[0]!]; return a.map((x, i) => x * (1 - t) + b[i]! * t); }
  if (n.nodes) return n.nodes.flatMap(valueOf);
  if (n.node) return valueOf(n.node);
  if (typeof n.value === "number") return [n.value];
  if (n.value && typeof (n.value as { toArray?: unknown }).toArray === "function") return (n.value as { toArray(): number[] }).toArray();
  throw new Error(`Knoten ${n.type} kennt der Test nicht`);
}
const LAMP = [1, 0.55, 0.2] as const, result = (share: number) => valueOf(calmed(vec3(...LAMP) as unknown as V3, float(share) as unknown as F) as unknown as Raw);
const bright = (c: readonly number[]) => c[0]! * 0.2126 + c[1]! * 0.7152 + c[2]! * 0.0722;

test("FA-E-35: `calm` 0 lässt das Raumlicht, wie es ist", () => assert.deepEqual(result(0), [...LAMP]));

test("FA-E-35: `calm` 0,5 halbiert die Tönung bei gleicher Helligkeit", () => {
  const half = result(0.5), grey = bright(LAMP);
  assert.ok(Math.abs(bright(half) - grey) < 1e-6);
  half.forEach((v, i) => assert.ok(Math.abs(v - grey - (LAMP[i]! - grey) / 2) < 1e-6));
});

/** Vitas Familien. Regina hat eigene (kühl, Silber), die ihren Ton ein Stück weit behalten. */
const VITA = ["haut", "haar", "bluse", "tuch", "strumpf", "leder", "metall", "schleier", "stein"] as const;

test("FA-E-35: Vitas Stoffe nehmen das Raumlicht voll an und nennen keine eigene Kantenfarbe", () => {
  const raw = JSON.parse(fs.readFileSync(new URL("../../world3d/figurenlook/stoffe.json", import.meta.url), "utf8")) as { fabrics: Record<string, { calm?: number }> }, names = Object.keys(raw.fabrics);
  setFabricLook(fabricLookSchema.parse({ ...raw, uses: Object.fromEntries(names.map((n) => [n, n])) }));
  for (const name of VITA) {
    const { tone: { x: calm }, sheen } = fabricFor(name)!;
    assert.equal(calm, 0, name);
    for (const v of sheen.toArray()) assert.ok(Math.abs(v - 1) < 1e-6, `${name}: Weiß lässt Flaum, Kante und Glanzband unverändert`);
  }
});

test("FA-E-35: `sheen` färbt, ohne heller zu machen", () => {
  const raw = JSON.parse(fs.readFileSync(new URL("../../world3d/figurenlook/stoffe.json", import.meta.url), "utf8")) as { fabrics: Record<string, object> };
  setFabricLook(fabricLookSchema.parse({ ...raw, fabrics: { ...raw.fabrics, tuch: { ...raw.fabrics.tuch, sheen: "#93a6e6" } }, uses: { tuch: "tuch" } }));
  const c = fabricFor("tuch")!.sheen.toArray();
  assert.ok(Math.abs(bright(c) - 1) < 1e-6);
  assert.ok(c[2]! > c[0]! * 1.5, "Marineblau");
});
