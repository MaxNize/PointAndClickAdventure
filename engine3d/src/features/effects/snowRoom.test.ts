// Akzeptanzkriterium des Schneefalls im Testraum: zwei Flächen, ein Flag. Den Raum ändern hier nur Daten, wie in `effekte.json`.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { InstancedBufferGeometry, Mesh } from "three/webgpu";
import type { Emitter } from "../../world/schema.ts";
import { worlds } from "../../world/testWorld.ts";
import { fieldOf, flakeAt, flakeCount, type Seed } from "./snowField.ts";
import { setup } from "./testRoom.ts";

const ROOM = "maschinenraum", FLAG = "probe.schnee";
const fall = (rate: number, area: Emitter["area"]) => ({ effect: "snow" as const, rate, area, top: 3, wind: [0.2, 0.1] as [number, number] });
const AREAS = { hof: fall(1, [[0, 0], [800, 800]]), draussen: fall(2, [[0, -1000], [600, -200]]) };

/** Raum mit beiden Flächen, das Flag schaltet sie zusammen */
function snowy(run: () => void): void {
  const world = worlds.get(ROOM)!, { emitters, signals } = world, { node } = Object.values(emitters)[0]!;
  const drives = Object.keys(AREAS).map((emitter) => ({ do: "emit" as const, emitter }));
  Object.assign(world, { emitters: Object.fromEntries(Object.entries(AREAS).map(([name, e]) => [name, { ...e, node }])), signals: { ...signals, schneit: { when: { flag: FLAG }, drives } } });
  try { run(); } finally { Object.assign(world, { emitters, signals }); }
}

/** Flocken je Fläche: ihr Zufall und wie viele davon zu sehen sind */
function flakes({ group }: ReturnType<typeof setup>): { seeds: Seed[]; falling: number }[] {
  const found: { seeds: Seed[]; falling: number }[] = [];
  group.traverse((o) => {
    if (o.name !== "schnee") return;
    const g = (o as Mesh).geometry as InstancedBufferGeometry, a = g.getAttribute("aFlake");
    found.push({ seeds: Array.from({ length: g.instanceCount }, (_, i): Seed => [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)]), falling: o.visible ? g.instanceCount * (o.userData.level as number) : 0 });
  });
  return found;
}

test("FA-E-60: Zwei Flächen und ein Flag: 8 s nach jedem Wechsel fallen in beiden alle Flocken oder keine, bei 30 und 120 Bildern je Sekunde gleich viele", () => snowy(() => {
  const all = Object.values(AREAS).map((e) => flakeCount(fieldOf(e), e.rate, 1));
  for (const fps of [30, 120]) {
    const room = setup(ROOM, "snow", []), counts = () => flakes(room).map((f) => f.falling), wait = () => { for (let i = 0; i < 8 * fps + 2; i++) room.step(1 / fps); };
    room.step(1 / fps);
    assert.deepEqual(counts(), [0, 0]);
    for (const [flags, want] of [[[FLAG], all], [[], [0, 0]], [[FLAG], all]] as const) {
      room.set([...flags]);
      wait();
      assert.deepEqual(counts(), want, `${fps} Bilder je Sekunde, Flag ${flags.length}`);
    }
  }
}));

test("FA-E-60: Zwei Flächen: 0 Flocken außerhalb, auch nicht im Streifen dazwischen", () => snowy(() => {
  const room = setup(ROOM, "snow", [FLAG]), fields = Object.values(AREAS).map(fieldOf);
  room.step(1 / 30);
  const found = flakes(room);
  assert.equal(found.length, 2);
  found.forEach(({ seeds }, k) => {
    const { min, max } = fields[k]!;
    for (let t = 0; t < 60; t += 0.7) for (const seed of seeds) {
      const { p } = flakeAt(fields[k]!, seed, t);
      assert.ok(p.every((v, i) => v >= min[i]! - 1e-9 && v <= max[i]! + 1e-9), `Fläche ${k}: ${p}`);
    }
  });
}));
