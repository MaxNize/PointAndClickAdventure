import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Bone, Matrix4, Object3D } from "three";
import { counted, thinned, type Plan } from "./density.ts";
import { limitFor } from "./limits.ts";
import { strayed } from "./tint.ts";
import type { SourcePart } from "../import/read.ts";

test("FA-E-35: über ihrer Grenze an Dreiecken wird eine Figur nicht gebaut (figure.triangles)", () => {
  const part = (triangles: number) => ({ index: new Uint32Array(triangles * 3) }), plan = { figure: "Cura", role: "wichtig" } as const;
  assert.equal(counted(plan, [part(40_000), part(60_000)], "normal"), 100_000);
  assert.throws(() => counted(plan, [part(40_000), part(60_001)], "normal"), /figure\.triangles: 100\.001 Dreiecke, als wichtige Figur sind 100\.000 erlaubt \(Cura, normal\)/);
  assert.equal(counted(plan, [part(250_000)], "fein"), 250_000);
});

test("FA-E-35: wer ein Teil kürzt, das es nicht gibt, erfährt die bekannten (figure.part-unknown)", async () => {
  const plan = { figure: "Cura", role: "neben" as const, share: { normal: { hut: 5 }, fein: {} }, poses: [] };
  await assert.rejects(thinned(plan, new Map([["rock", { index: [], position: [] } as never]]), { root: new Object3D(), bones: [], inverses: [], clips: [] } as never, () => new Float32Array(), "normal"), /figure\.part-unknown.*hut.*rock/);
});

test("FA-E-44: Ohne gültige Rolle wird nicht gebaut, auch nicht unter der kleinsten Grenze (figure.role-missing)", async () => {
  // So sieht der Plan einer Figur aus, die nach Reginas alter Vorlage begonnen wurde
  const old = { figure: "Cura", limit: { normal: 100_000, fein: 250_000 }, share: { normal: {}, fein: {} }, poses: [] } as unknown as Plan, says = /^Error: figure\.role-missing: Cura: role fehlt\. .*„limit“ streichen.*role: "wichtig" eintragen.*world3d\/figuren\/<id>\.json$/;
  assert.throws(() => counted(old, [{ index: new Uint32Array(3) }], "normal"), says);
  await assert.rejects(thinned(old, new Map(), { root: new Object3D(), bones: [], inverses: [], clips: [] } as never, () => new Float32Array(), "normal"), says);
  assert.throws(() => counted({ ...old, role: "hauptfigur" as never }, [], "normal"), /figure\.role-missing: Cura: Die Rolle „hauptfigur“ gibt es nicht/);
  // `budget` in index.ts liest die Grenze schon beim Laden der Datei
  assert.throws(() => limitFor("hauptfigur" as never), /figure\.role-missing: .*„hauptfigur“/);
});

/** Iris wie in einer Lieferung: flache Scheibe aus Ringen, Pupille und Rand dunkel, dazwischen blau. Nur Punktfarben, keine Kante im Netz. */
function iris(): SourcePart {
  const turns = 56, rings = [0, 0.2, 0.33, 0.35, 0.45, 0.6, 0.75, 0.87, 0.9, 1], position: number[] = [], color: number[] = [], index: number[] = [];
  rings.forEach((r) => { for (let i = 0; i <= turns; i++) { const a = (i / turns) * 2 * Math.PI; position.push(0.02 * r * Math.cos(a), 0.025 * r * Math.sin(a), 0.004 * Math.sqrt(1.2 - r * r)); color.push(...(r < 0.34 || r > 0.88 ? [0.01, 0.015, 0.02] : [0.2, 0.3, 0.5])); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < turns; i++) { const a = j * (turns + 1) + i, b = a + turns + 1; if (j) index.push(a, b, a + 1); index.push(a + 1, b, b + 1); }
  const count = position.length / 3;
  return { name: "iris", position: Float32Array.from(position), color: Float32Array.from(color), index: Uint32Array.from(index), normal: Float32Array.from({ length: count * 3 }, (_, i) => (i % 3 === 2 ? 1 : 0)), uv: new Float32Array(count * 2), joint: new Uint16Array(count * 4), weight: Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)) };
}
/** Ein Gelenk, das sich nie bewegt */
const still = () => { const bone = new Bone(), root = new Object3D(); root.add(bone); return { root, bones: [bone], inverses: [new Matrix4()], clips: [] } as never; };
const shrink = (triangles: number, part = iris()) => thinned({ figure: "Cura", role: "neben", share: { normal: { iris: triangles }, fein: {} }, poses: [] }, new Map([["iris", part]]), still(), (p) => new Float32Array(p.position.length / 3).fill(1), "normal");

test("FA-E-35: Eine gemalte Pupille bleibt beim Kürzen rund, auch wenn sie im Netz keine Kante hat", async () => {
  const part = iris(), { index, keep } = (await shrink(480, part)).get("iris")!;
  assert.ok(index.length / 3 <= 480 && index.length < part.index.length / 1.9, `${index.length / 3} Dreiecke`);
  assert.ok(strayed(part, index.map((v) => keep[v]!)) < 0.005);
});

test("FA-E-35: Reichen die Dreiecke für eine gemalte Pupille nicht, bricht der Bau ab und nennt Teil und Datei (figure.color-frayed)", async () => {
  await assert.rejects(shrink(60), /^Error: figure\.color-frayed: Cura, normal: Das Teil „iris“ .* falsche Farbe.*density\.ts mehr als 60 Dreiecke/);
  // Dieselbe Scheibe in einer Farbe darf beliebig grob werden
  const plain = iris(); plain.color.fill(0.3);
  assert.ok((await shrink(60, plain)).get("iris")!.index.length / 3 <= 60);
});

test("FA-E-35: der Bausatz für Figuren hängt an keiner einzelnen Figur", () => {
  const kit = path.resolve(import.meta.dirname, ".."), assets = path.dirname(kit), outside = (file: string) => !file.startsWith(kit + path.sep) && file.startsWith(assets + path.sep);
  const files = ["figur", "import"].flatMap((dir) => fs.readdirSync(path.join(kit, dir)).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => path.join(kit, dir, f)));
  const importsOf = (file: string) => [...fs.readFileSync(file, "utf8").matchAll(/(?:from|import\()\s*"(\.[^"]+)"/g)].map(([, to]) => path.resolve(path.dirname(file), to!));
  assert.ok(files.length > 30 && files.flatMap(importsOf).length > 60, "die Suche findet Dateien und Verweise");
  assert.deepEqual(files.flatMap((file) => importsOf(file).filter(outside).map((to) => `${path.relative(assets, file)} → ${path.relative(assets, to)}`)), []);
});
