// Die Dinge, die Kapitel 2 auf den Platz, in den Lehrsaal und ins Professorenzimmer stellt: Jedes hat ein Modell und einen Klickkörper in der
// Größe seines Graukastens. Die Betenden am Platz tragen denselben Mantel.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { type BufferAttribute, Matrix4, type Mesh, type Object3D, Quaternion, Vector3 } from "three";
import type { AssetDef } from "../../assets-src/kit/index.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import { PLACES } from "../../assets-src/platz-mantel-1/coat.ts";
import { shell } from "../../assets-src/professorenzimmer-huelle/box.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { worlds } = loadGame(GAMES.kapitel2), source = (id: string) => new URL(`../../assets-src/${id}/index.ts`, import.meta.url);
/** Raum und Zahl der Dinge, die Kapitel 2 dort hinzustellt */
const ROOMS: Readonly<Record<string, number>> = { platz: 11, lehrsaal: 8, professorenzimmer: 1 };
const thingsOf = (room: string) => {
  const added = JSON.parse(readFileSync(new URL(`../../kapitel2/world3d/${room}/beigabe.json`, import.meta.url), "utf8")) as { assets: { id: string }[] };
  return added.assets.map(({ id }) => worlds.get(room)!.assets.find((asset) => asset.id === id)!);
};
const load = async (id: string) => ((await import(source(id).href)) as { default: AssetDef }).default;

for (const [room, many] of Object.entries(ROOMS)) {
  test(`FA-E-32: Jedes Ding aus Kapitel 2 im Raum „${room}“ hat ein Modell`, () => {
    const things = thingsOf(room);
    assert.equal(things.length, many);
    assert.deepEqual(things.filter(({ id }) => !existsSync(source(id))).map(({ id }) => id), []);
  });
  test(`FA-E-32: Im Raum „${room}“ deckt jeder Klickkörper seinen Graukasten und ist höchstens 8 cm größer`, async () => {
    for (const { id, grey } of thingsOf(room)) for (const { box, at, hotspot } of grey!) {
      if (!hotspot) continue;
      const body = shell(await load(id), `hotspot:${hotspot}`);
      for (const k of [0, 1, 2] as const) {
        const low = at[k] - box[k] / 2 - body.min[k], high = body.max[k] - at[k] - box[k] / 2;
        assert.ok(low >= -1e-6 && high >= -1e-6 && low + high <= 0.08 + 1e-6, `${id}, Achse ${k}: ${low.toFixed(3)} und ${high.toFixed(3)} m`);
      }
    }
  });
}

type Cloth = { material: string; points: number[]; colors: number[] };
/** Netze unter einem Teil, Drehung und Größe des Platzes herausgerechnet */
function coat(root: Object3D, part: string, { turn, size }: (typeof PLACES)[number]): Cloth[] {
  const back = new Matrix4().compose(new Vector3(), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (turn * Math.PI) / 180), new Vector3(size, size, size)).invert(), found: Cloth[] = [];
  root.getObjectByName(part)!.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const { position, color } = mesh.geometry.attributes as Record<string, BufferAttribute>, p = new Vector3(), points: number[] = [];
    for (let i = 0; i < position!.count; i++) points.push(...p.fromBufferAttribute(position!, i).applyMatrix4(back).toArray());
    found.push({ material: (mesh.material as { name: string }).name, points, colors: [...color!.array] });
  });
  return found;
}

/** Größter Abstand zweier Zahlenreihen. Verschieden lange Reihen sind unendlich weit auseinander. */
const gap = (a: readonly number[], b: readonly number[]): number => (a.length === b.length ? a.reduce((most, v, k) => Math.max(most, Math.abs(v - b[k]!)), 0) : Infinity);

test("FA-E-32: Am Platz tragen alle Betenden einer Haltung denselben Mantel, höchstens 4 Grad gedreht und 2 % größer oder kleiner", async () => {
  for (const { turn, size } of PLACES) assert.ok(Math.abs(turn) <= 4 && Math.abs(size - 1) <= 0.02, `${turn} Grad, Größe ${size}`);
  const first = new Map<string, ReturnType<typeof coat>>(), seen = { steht: 0, kniet: 0 };
  for (const [i, place] of PLACES.entries()) {
    const def = await load(`platz-mantel-${i + 1}`), root = def.build(createKit(def.id).kit) as Object3D;
    for (const pose of ["steht", "kniet"] as const) {
      const part = `part:${pose}-${i + 1}`;
      if (!root.getObjectByName(part)) continue;
      const own = coat(root, part, place), other = first.get(pose) ?? own;
      first.set(pose, other); seen[pose]++;
      assert.deepEqual(own.map(({ material }) => material), other.map(({ material }) => material), part);
      own.forEach(({ points, colors }, m) => {
        assert.ok(gap(points, other[m]!.points) < 1e-4, `${part}: andere Form`);
        assert.equal(gap(colors, other[m]!.colors), 0, `${part}: andere Farbe`);
      });
    }
  }
  assert.deepEqual(seen, { steht: 9, kniet: 7 });
});
