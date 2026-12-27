// Guttas Tür im Lehrgang: Das Licht im Spalt gehört zu dem, was man dahinter hört. Schuhe und Blatt haben Platz.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, MathUtils, type Mesh, type Object3D } from "three";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { paintAOTree } from "../../assets-src/kit/ao.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import gutta from "../../assets-src/guttas-tuer/index.ts";
import { LEAF } from "../../assets-src/guttas-tuer/leaf.ts";
import { GUTTA } from "../../assets-src/lehrgang-huelle/measures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { worlds } = loadGame(GAMES.kapitel1!), world = worlds.get("lehrgang")!, { motions, signals, lights } = world;
const FLAGS = ["zeit.s1w1", "zeit.s1w2", "zeit.s1w4", "zeit.s1w6", "zeit.s1w19", "zeit.s1w20", "zeit.s1w20-morgen", "zeit.s2w1", "zeit.s2w14"];
const EXTRA = ["tag.abend", "k1.r03.vorbei", "k1.r09.begonnen", "k1.r09.geloest", "vorlesung.vorbei", "gebet.gesprochen", "gutta.tuer-offen", "k1.w20.abend"];
const holds = (name: string, flags: string[]) => evalCondition(signals[name]!.when, { flags: new Set(flags), inventory: new Map() } as never);

test("FA-E-41: Unter Guttas Tür ist genau dann Licht, wenn er pfeift oder es Abend in Woche 2 ist, und nie bei offener Tür", () => {
  let on = 0;
  for (const time of FLAGS) for (let bits = 0; bits < 2 ** EXTRA.length; bits++) {
    const flags = [time, ...EXTRA.filter((_, i) => bits & (1 << i))], has = (f: string) => flags.includes(f), evening = has("zeit.s1w2") && (has("tag.abend") || has("k1.r03.vorbei"));
    const want = !has("gutta.tuer-offen") && (holds("klang-gutta", flags) || evening);
    assert.equal(holds("guttas-licht", flags), want, flags.join(" "));
    if (want) on++;
  }
  assert.ok(on > 100, `nur ${on} Stände mit Licht`);
});

test("FA-E-41: Die Schuhe hinter Guttas Tür bleiben im Türloch und treten einander nie auf die Füße", async () => {
  const root = await gutta.build(createKit("guttas-tuer").kit), at = (name: string, t: number): number => {
    const m = motions[name]!;
    assert.ok(m.type === "cycle" && m.channel === "x");
    const i = m.keys.findIndex((k) => k[0] >= t), [t1, v1] = m.keys[i]!, [t0, v0] = m.keys[Math.max(0, i - 1)]!, u = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
    return root.getObjectByName(m.node)!.position.x + v0 + (v1 - v0) * (m.keys[i]![2] === "inOut" ? u * u * (3 - 2 * u) : u);
  };
  for (let t = 0; t <= 1; t += 0.002) {
    const left = at("schuh-links", t), right = at("schuh-rechts", t);
    assert.ok(right - left > 0.08, `${t.toFixed(3)}: Abstand ${(right - left).toFixed(3)}`);
    assert.ok(left > -LEAF.x + 0.06 && right < LEAF.x - 0.06, `${t.toFixed(3)}: ${left.toFixed(2)} bis ${right.toFixed(2)}`);
  }
});

test("FA-E-41: Der Blick durch Guttas offene Tür liegt hinter der Lampe, das Blatt schlägt vor Treppe und Laufweg nicht an", async () => {
  const root = await gutta.build(createKit("guttas-tuer").kit), box = (o: Object3D) => new Box3().setFromObject(o, true), swing = motions["guttas-blatt"]!;
  assert.ok(box(root.getObjectByName("pivot:tiefe")!).max.z < lights.guttaschein!.position![2] - 0.02);
  assert.ok(box(root).min.z > -GUTTA.deep);
  assert.ok(swing.type === "pose");
  const leaf = root.getObjectByName(swing.node)!;
  assert.ok(box(leaf).min.y > 0.03, "Spalt unter dem Blatt");
  leaf.rotation.y = MathUtils.degToRad(swing.a.ry!);
  root.updateMatrixWorld(true);
  const open = box(leaf), treppe = (world.assets.find((a) => a.id === "treppe")?.at?.[0] ?? 0) / 200;
  assert.ok(open.min.z > -0.02 && open.min.x > 0.2, `Blatt steht in der Öffnung: ${open.min.x.toFixed(2)}`);
  assert.ok(open.max.x + GUTTA.x < treppe - 0.1, `Blatt reicht bis x ${(open.max.x + GUTTA.x).toFixed(2)}`);
});

test("FA-E-40: Kein Holz an Guttas Blatt gilt als vergraben, auch nicht auf der Rückseite", async () => {
  const root = await gutta.build(createKit("guttas-tuer").kit);
  paintAOTree(root, { distance: 0.25, growth: 0.05, detail: 0.15, ground: true, wall: false }, new Set(["pivot:guttas-blatt"]));
  const wood: Mesh[] = [];
  root.getObjectByName("pivot:guttas-blatt")!.traverse((o) => { if ((o as Mesh).isMesh && ((o as Mesh).material as { name: string }).name.endsWith("dielen")) wood.push(o as Mesh); });
  const { position, normal, color } = wood[0]!.geometry.attributes;
  let dark = 0, open = 0;
  for (let i = 0; i < position!.count; i++) if (position!.getZ(i) < LEAF.back + 0.001 && normal!.getZ(i) < -0.95) if ((color!.array[i * 4] ?? 0) < 120) dark++; else open++;
  assert.ok(open > 40 && dark < open * 0.05, `${dark} dunkel, ${open} hell`);
});
