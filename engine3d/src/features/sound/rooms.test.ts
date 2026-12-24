// Sitzen die Klänge auf den Bewegungen? Die Sollzeiten kommen aus world3d, content3d und den Assets, nicht aus sounds.json.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Vector3 } from "three/webgpu";
import { validateContent } from "@engine/core/content/validate.ts";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { ROOT } from "../../../tools/lib/alias.mjs";
import { readWorld } from "../../../tools/world3d/readWorld.mjs";
import { createRoomDrives } from "../../world/drives.ts";
import { doorBetween } from "../../world/doors.ts";
import { composeRooms } from "../../world/room3d.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import type { StageRoom } from "../../world/stage.ts";
import { createSpring } from "../../world/flywheel.ts";
import { renderBlock } from "./blocks/index.ts";
import { interactionNames, passed, planRoom, turnsOf } from "./cues.ts";
import { rmsOf } from "./dsp.ts";
import { brightness } from "./page/picture.ts";
import { hitsOf, NEW, SCENES } from "./page/scenes.ts";
import { createFloorFinder } from "./place.ts";

const { content } = validateContent(readContent(`${ROOT}content3d`).files);
const { rooms } = composeRooms(readWorld(ROOT).files);
const roomOf = (id: string) => rooms.get(id)!.room, defOf = (id: string) => content.rooms.get(id)!.def;
const near = (a: number, b: number, tolerance: number, what: string) => assert.ok(Math.abs(a - b) <= tolerance, `${what}: ${a.toFixed(3)} statt ${b.toFixed(3)}`);

/** Stärkster Anstieg der Hüllkurve im Fenster, in Sekunden */
function onset(name: string, from: number, to: number): number {
  const { rate, channels: [x] } = renderBlock(name), step = Math.round(rate * 0.004), level = (i: number) => rmsOf([x!.subarray(i * step, (i + 1) * step)]);
  let best = 0, at = 0;
  for (let i = Math.max(1, Math.floor((from * rate) / step)); i < (to * rate) / step; i++) { const rise = level(i) - level(i - 1); if (rise > best) [best, at] = [rise, i]; }
  return (at * step) / rate;
}
/** Zeitpunkt, zu dem eine Feder ihr Ziel zum ersten Mal erreicht */
function arrival(room: string, motion: string, share = 1): number {
  const m = roomOf(room).motions[motion]!;
  assert.ok(m.type === "pose");
  const spring = createSpring(m.hz, m.damping, (m.delayMs ?? 0) / 1000);
  spring.set(1, 0);
  for (let t = 0; t < 5; t += 0.001) if (spring.value(t) >= share) return t;
  throw new Error(`${motion} kommt nicht an`);
}

test("FA-E-36: Schläge im Maschinenraum fallen auf die Bewegung", () => {
  near(onset("schalter-schlag", 0.25, 1), 0.33, 0.02, "Hauptschalter");
  assert.ok(onset("schachtklappe", 0, 0.2) < 0.01, "Riegel klickt nicht sofort");
  near(onset("schachtklappe", 0.2, 1), arrival("maschinenraum", "schacht-klappe"), 0.05, "Klappe");
  for (const [block, motion] of [["hebel-rastet-oben", "hebel-a"], ["hebel-rastet-unten", "hebel-a"]] as const) near(onset(block, 0, 0.5), arrival("maschinenraum", motion), 0.03, block);
});

test("FA-E-36: der Kolben kehrt um, wo dampfmaschine.json ihn umkehren lässt", () => {
  const { motions, sounds } = roomOf("maschinenraum"), m = motions.kolben!;
  assert.ok(m.type === "cycle");
  const by = [...m.keys].sort((a, b) => a[1] - b[1]);
  assert.deepEqual(sounds.kolben!.at!.map((x) => x.toFixed(2)), [by.at(-1)![0], by[0]![0]].map((x) => x.toFixed(2)));
});

test("FA-E-36: Raketen folgen einander mit den Versätzen aus room.json, je 2,2 s", () => {
  const { sounds, phases, emitters } = roomOf("foyer"), turn = 60 / phases["klang-feuerwerk"]!.rpm;
  for (const n of [1, 2, 3, 4]) {
    const a = defOf("foyer").animations!.find((x) => x.part === `feuerwerk-${n}`)!, wait = (key: string) => ((sounds[`${key}-${n}`]!.at![0]! - sounds[`${key}-1`]!.at![0]! + 1) % 1) * turn;
    near(turn, a.duration, 0.005, "Takt");
    near(wait("feuerwerk"), a.delay ?? 0, 0.01, `Schlag ${n}`);
    near(wait("rakete"), a.delay ?? 0, 0.01, `Aufstieg ${n}`);
    // Auch in der ersten Runde: erst der Pfiff, 0,3 s später der Start, 0,6 s danach der Schlag.
    const [whistle, start, bang] = [sounds[`rakete-${n}`]!.at![0]!, emitters[`feuerwerk-${n}`]!.burst!.at, sounds[`feuerwerk-${n}`]!.at![0]!];
    near((start - whistle) * turn, 0.3, 0.01, `Start ${n}`);
    near((bang - start) * turn, 0.6, 0.01, `Blüte ${n}`);
  }
});

test("FA-E-36: der Vogel rastet mit seinem Clip, auch nach erneutem Betreten mitten im Lauf", () => {
  const world = roomOf("werkstatt"), drives = createRoomDrives(world, defOf("werkstatt"), undefined, () => 4), state = { flags: new Set<string>(), inventory: new Map() };
  const at = world.sounds["vogel-rast"]!.at!, heard: number[] = [];
  drives.sync(state, { snap: true });
  const run = (seconds: number) => {
    let before = turnsOf({ drives, world }, "zucken");
    for (let i = 0; i < seconds * 60; i++) {
      drives.update(1 / 60);
      const now = turnsOf({ drives, world }, "zucken");
      if (at.some((x) => passed(before, now, x))) heard.push(drives.clips.find((c) => c.clip === "zucken")!.time);
      before = now;
    }
  };
  run(1.3);
  drives.sync(state, { snap: true });
  heard.length = 0;
  run(8);
  assert.equal(heard.length, 16);
  [0.3, 0.42, 0.54, 1.5, 2.3, 2.42, 2.54, 2.66].forEach((t, i) => { near(heard[i]!, t, 0.02, `Raste ${i + 1}`); near(heard[i + 8]!, t, 0.02, `Raste ${i + 1}, zweite Runde`); });
});

test("FA-E-36: auf Podest und Treppe klingen Bretter, im Saal Teppich", () => {
  const world = roomOf("buehne"), frame = createRoomFrame(world.frame), room = { world, frame } as unknown as StageRoom, find = createFloorFinder(), { floors } = planRoom(world);
  const at = (x: number, y: number) => find(room, floors, frame.toWorld([x, y]) as Vector3)?.def.sound;
  assert.deepEqual([at(960, 400), at(450, 600), at(960, 1150)], ["boden-buehne", "boden-buehne", "boden-teppich"]);
});

test("FA-E-36: jeder Raum hat Hall und Schritte, die Rotunde hallt am längsten, die Galerie ist trocken und still", () => {
  /** Sekunden, bis der Nachhall auf −30 dB gefallen ist */
  const tail = (name: string) => { const { rate, channels: [x] } = renderBlock(name), n = rate / 20, first = rmsOf([x!.subarray(n, 2 * n)]); for (let i = 2; ; i++) if (rmsOf([x!.subarray(i * n, (i + 1) * n)]) < first * 0.0316) return i / 20; };
  const halls = new Map([...rooms.keys()].map((id) => { const cues = planRoom(roomOf(id)); assert.ok(cues.hall && cues.floors.length, id); return [id, tail(cues.hall.def.sound)] as const; }));
  assert.equal(Math.max(...halls.values()), halls.get("foyer"));
  assert.ok(halls.get("galerie")! < 0.5 && halls.get("foyer")! > 3 * halls.get("galerie")!, JSON.stringify([...halls]));
  assert.equal(planRoom(roomOf("galerie")).music, undefined);
  assert.equal(doorBetween(new Map([...rooms].map(([id, r]) => [id, r.room])), "foyer", "galerie")!.open, true, "offener Durchgang, deshalb ohne Türgeräusch");
});

test("FA-E-36: Fliese ist heller als Stein, Stein heller als Bretter", () => {
  const [tile, stone, boards] = ["boden-fliese", "boden-stein", "boden-buehne"].map((n) => { const c = renderBlock(n); return brightness(c.channels[0]!, c.rate); }) as [number, number, number];
  assert.ok(tile > stone * 1.15 && stone > boards * 1.5, [tile, stone, boards].map(Math.round).join(" > "));
});

test("FA-E-36: der Applaus füllt beide Seiten mit verschiedenen Händen", () => {
  const [l, r] = renderBlock("applaus-saal").channels as [Float32Array, Float32Array];
  let both = 0;
  l.forEach((v, i) => { both += v * r[i]!; });
  assert.ok(Math.abs(both / l.length / (rmsOf([l]) * rmsOf([r]))) < 0.2);
  near(rmsOf([l]) / rmsOf([r]), 1, 0.4, "Ausgleich der Seiten");
});

test("FA-E-36: ein voller Beutel hat ein eigenes Geräusch", () => {
  assert.deepEqual(interactionNames("spender", "use", true), ["spender-use-voll", "spender-use", "spender"]);
  assert.deepEqual(interactionNames("spender", "use"), [undefined, "spender-use", "spender"]);
});

test("FA-E-36: die Abläufe der Hörprobenseite nennen nur, was es gibt", () => {
  for (const s of SCENES) assert.ok(hitsOf(s, roomOf(s.room), planRoom(roomOf(s.room))).length > 1, s.title);
  for (const n of NEW) assert.ok(renderBlock(n), n);
});
