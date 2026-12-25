// Jede Zeile der Tabelle „Normale und feine Fassung“ (docs/vertrag/figur.md) an einem Paar, in dem genau das nicht stimmt.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { BufferAttribute, Object3D, type Material, type Mesh } from "three";
import { ROOT } from "../lib/alias.mjs";
import { loadFigure, type Figure } from "./figure.ts";
import { pairErrors } from "./figurePair.ts";

const bytes = fs.readFileSync(path.join(ROOT, "assets-src/statist-pruefer/quelle/statist-pruefer.glb"));
const find = ({ root }: Figure, name: string) => { let hit: Object3D | undefined; root.traverse((o) => { if (o.name === name) hit = o; }); return hit!; };
/** Gutes Paar: dieselbe Figur, in der feinen Fassung hat ein Netz 1.000 Dreiecke mehr. `change` macht etwas daran falsch. */
async function pair(change: (fine: Figure, normal: Figure) => void = () => {}): Promise<string[]> {
  const [normal, fine] = [await loadFigure(bytes), await loadFigure(bytes)], { geometry } = fine.meshes[0]!, index = geometry.index!;
  geometry.setIndex(new BufferAttribute(Uint32Array.from({ length: index.count + 3000 }, (_, i) => index.getX(i % index.count)), 1));
  for (const figure of [normal, fine]) { const anchor = new Object3D(); anchor.name = "anchor:probe"; find(figure, "head").add(anchor); }
  change(fine, normal);
  return pairErrors(normal, fine);
}
const says = async (change: Parameters<typeof pair>[0], ...texts: RegExp[]) => {
  const found = await pair(change);
  assert.equal(found.length, texts.length, found.join("\n") || "keine Meldung");
  texts.forEach((text, i) => { assert.match(found[i]!, /^figure\.fine-mismatch: feine Fassung: /); assert.match(found[i]!, text); });
};

test("FA-DEV-29: Ein gutes Paar meldet nichts, auch mit anderer Reihenfolge der Gelenke und winzigen Abweichungen", async () => {
  assert.deepEqual(await pair(), []);
  assert.deepEqual(await pair((fine) => {
    const hips = find(fine, "hips"); hips.children.reverse(); hips.position.x += 0.00005;
    find(fine, "anchor:probe").position.y += 0.004; fine.clips[0]!.duration += 0.001;
  }), []);
});

test("FA-DEV-29: Gelenk, Anker oder Netz fehlt, ist überzählig oder hängt woanders", async () => {
  await says((fine) => { const jaw = find(fine, "jaw"); jaw.name = jaw.userData.name = "kiefer"; }, /Gelenk jaw fehlt$/, /Gelenk kiefer gibt es nur hier$/);
  await says((fine) => { fine.meshes.find(({ name }) => /plakette/.test(name))!.removeFromParent(); }, /Netz \S+ fehlt$/);
  await says((fine) => { find(fine, "anchor:probe").removeFromParent(); }, /Anker anchor:probe fehlt$/);
  await says((fine) => { find(fine, "neck").add(find(fine, "jaw")); }, /Gelenk jaw hängt an „neck“ statt an „head“$/);
});

test("FA-DEV-29: Ruhelage der Gelenke auf 0,1 mm, dazu Drehung und Skalierung, Anker auf 5 mm", async () => {
  await says((fine) => { find(fine, "hips").position.x += 0.0002; }, /Gelenk hips liegt in Ruhe 0\.2 mm daneben$/);
  await says((fine) => { find(fine, "spine").rotateY(0.01); }, /Gelenk spine ist in Ruhe 0\.6° verdreht$/);
  await says((fine) => { find(fine, "spine").scale.setScalar(1.01); }, /Gelenk spine ist in Ruhe anders skaliert$/);
  await says((fine) => { find(fine, "anchor:probe").position.y += 0.006; }, /Anker anchor:probe liegt in Ruhe 6\.0 mm daneben$/);
});

test("FA-DEV-29: Clips haben denselben Namen, dieselbe Länge und dieselbe Schrittlänge", async () => {
  const clip = (figure: Figure, name: string) => figure.clips.find((c) => c.name === name)!;
  await says((fine) => { clip(fine, "talk").name = "reden"; }, /Clip „talk“ fehlt$/, /Clip „reden“ gibt es nur hier$/);
  await says((fine) => { clip(fine, "idle").duration += 0.003; }, /Clip „idle“ dauert \d\.\d{3} s statt \d\.\d{3}$/);
  await says((fine) => { clip(fine, "walk").userData.stride = 2; }, /Clip „walk“: Schrittlänge, extras\.stride ist 2 statt \d/);
  await says((fine) => { delete clip(fine, "walk").userData.stride; }, /Clip „walk“: Schrittlänge, extras\.stride ist nicht angegeben statt \d/);
});

test("FA-DEV-29: Auch alle übrigen extras der Clips sind gleich, Zeiten auf 2 ms", async () => {
  const both = (edit: (step: number) => Record<string, unknown>) => (fine: Figure, normal: Figure) => [normal, fine].forEach((figure, i) => { Object.assign(figure.clips.find((c) => c.name === "reach")!.userData, edit(i)); });
  await says(both((i) => ({ hold: [0.28, i ? 0.5 : 0.42] })), /Clip „reach“: Haltezeit, extras\.hold ist \[0\.28,0\.5\] statt \[0\.28,0\.42\]$/);
  await says(both((i) => ({ steps: [{ t: 0, foot: i ? "r" : "l" }] })), /Clip „reach“: Aufsetzen der Füße, extras\.steps ist \[.*"r"\}\] statt \[.*"l"\}\]$/);
  await says(both((i) => ({ steps: Array.from({ length: 2 - i }, () => ({ t: 0, foot: "l" })) })), /extras\.steps/);
  await says(both((i) => (i ? { neu: true } : {})), /Clip „reach“: extras\.neu ist true statt nicht angegeben$/);
  assert.deepEqual(await pair(both((i) => ({ hold: [0.28 + i * 0.001, 0.42], steps: [{ t: i * 0.001, foot: "l" }] }))), []);
});

test("FA-DEV-29: Auch die extras der Netze und Gelenke sind gleich, darunter die Stofffamilie", async () => {
  await says((fine, normal) => { normal.meshes[0]!.userData.stoff = "tuch-blau"; fine.meshes[0]!.userData.stoff = "seide-silber"; }, /Netz \S+: Stofffamilie, extras\.stoff ist "seide-silber" statt "tuch-blau"$/);
  await says((fine) => { fine.meshes[0]!.userData.stoff = "tuch-blau"; }, /Netz \S+: Stofffamilie, extras\.stoff ist "tuch-blau" statt nicht angegeben$/);
  await says((fine, normal) => { find(normal, "jaw").userData.tip = [0, -0.1, 0]; find(fine, "jaw").userData.tip = [0, -0.2, 0]; }, /Gelenk jaw: Spitze der Kette, extras\.tip ist \[0,-0\.2,0\] statt \[0,-0\.1,0\]$/);
});

test("FA-DEV-29: Jedes Netz trägt dasselbe Material", () =>
  says((fine) => { const mesh = fine.meshes[1]! as Mesh, other = (mesh.material as Material).clone(); other.name = "filz"; mesh.material = other; }, /Netz \S+ hat das Material filz statt \S+$/));

test("FA-DEV-29: Außenmaße auf 2 cm, in Ruhe und in jedem Clip", async () => {
  const grow = (by: number) => (fine: Figure) => { for (const { geometry } of fine.meshes) { const p = geometry.attributes.position!; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 + by)); } };
  assert.deepEqual(await pair(grow(0.005)), []);
  const found = await pair(grow(0.03));
  assert.match(found[0]!, /Außenmaß y weicht in Ruhe um \d\.\d cm ab, erlaubt sind 2\.0 cm$/);
  // Nur in einem Clip daneben, und dort nur am Ende
  await says((fine) => { const track = fine.clips.find((c) => c.name === "talk")!.tracks.find((t) => t.name === "hips.position")!, last = track.values.length - 3; track.values[last] = track.values[last]! + 0.1; },
    /Außenmaß x weicht in „talk“ bei \d\.\d\d s um \d+\.\d cm ab/);
});

test("FA-DEV-29: Die feine Fassung hat mehr Dreiecke, sonst sind die Dateien vertauscht", async () => {
  await says((fine, normal) => { fine.meshes[0]!.geometry.setIndex(normal.meshes[0]!.geometry.index); }, /Dreiecke, die normale hat [\d.]+\. Sind die Dateien vertauscht\?$/);
});
