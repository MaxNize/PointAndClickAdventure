// Klang der Waage im Zimmer: Jedes Ding klingt beim Auflegen genau einmal, der Ton zum Gleichstand kommt erst, wenn der Balken wirklich ruht.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { readGauge } from "@engine/core/state/gauges.ts";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { renderBlock } from "../features/sound/blocks/index.ts";
import { LANDS_AT, SWING, TIPS_AT } from "../features/sound/blocks/waage.ts";
import { planRoom } from "../features/sound/cues.ts";
import { filter, rmsOf } from "../features/sound/dsp.ts";
import { createSwitches } from "../features/sound/switched.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

type Step = { flags: string[]; inventory: Record<string, number> };
const game = loadGame(GAMES.kapitel1!), room = game.worlds.get("zimmer")!, { def } = game.content.rooms.get("zimmer")!;
const switched = planRoom(room).switched.filter((c) => c.key.startsWith("waage-")), TONE = "waage-gleich", BEAM = "pivot:waage-balken";
const stateOf = ({ flags, inventory }: Step) => ({ flags: new Set(flags), inventory: new Map(Object.entries(inventory)) });

/** Der Raum mit seinen Klängen, ohne Browser: gleiche Rechnung wie features/sound. `after`: für Gegenproben */
function listen(first: Step, after?: number) {
  const drives = createRoomDrives(room, def, undefined, undefined, undefined, (name, state) => readGauge(game.content, state, name)), due = createSwitches(), tilt = () => Math.abs(((drives.offsets.get(BEAM)?.rz ?? 0) * 180) / Math.PI);
  const frame = (fresh = false) => switched.filter((c) => due(c.key, drives.isOn("sounds", c.key), drives.time, { after: after ?? c.block.after, fresh })).map((c) => ({ key: c.key, tilt: tilt() }));
  drives.sync(stateOf(first), { snap: true });
  frame(true);
  const wait = (seconds: number) => { const out: { key: string; tilt: number }[] = []; for (let t = 0; t < seconds; t += 1 / 30) { drives.update(1 / 30); out.push(...frame()); } return out; };
  return { drives, wait, to: (step: Step, seconds: number) => { drives.sync(stateOf(step)); return wait(seconds); } };
}

const ways = readWays(path.join(ROOT, "kapitel1/wege")).filter(({ name }) => name.startsWith("r08-")).map(({ name, way }) => {
  const from = way.from as unknown as { flags: string[]; inventory: { item: string; count: number }[] };
  const steps: Step[] = [{ flags: from.flags, inventory: Object.fromEntries(from.inventory.map((i) => [i.item, i.count])) }];
  playWay(game, way, ({ flags, inventory }: Step) => { if (flags.includes("zeit.s2w3")) steps.push({ flags: [...flags], inventory: { ...inventory } }); });
  return { name, steps };
});
const LAID = { pruefungspreis: "medaille", wolltuch: "tuch", alchemiebuch: "buch", haarspange: "spange" }, onScale = (item: string) => `scale.schuld.on.${item}`;
const laid = ({ flags }: Step) => Object.entries(LAID).filter(([item]) => flags.includes(onScale(item))).map(([, part]) => `waage-legt-${part}`), level = ({ flags }: Step) => flags.includes("scale.schuld.equal");

test("FA-E-41: Jedes Ding klingt beim Auflegen genau einmal, der Gleichstand nur, wenn die Waage gerade zur Ruhe kam", () => {
  const seen = new Set<string>();
  assert.ok(ways.length >= 6);
  for (const { name, steps } of ways) {
    const ear = listen(steps[0]!);
    for (const [i, step] of steps.entries()) {
      if (!i) continue;
      const before = steps[i - 1]!, wanted = [...laid(step).filter((k) => !laid(before).includes(k)), ...(level(step) && !level(before) ? [TONE] : [])], heard = ear.to(step, 6);
      assert.deepEqual(heard.map((h) => h.key), wanted, `${name}, Schritt ${i}`);
      for (const h of heard) { seen.add(h.key); if (h.key === TONE) assert.ok(h.tilt < 1, `${name}, Schritt ${i}: der Balken steht noch ${h.tilt.toFixed(1)} Grad schief`); }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(room.sounds).filter((k) => k.startsWith("waage-")).sort(), "kommt auf keinem Weg vor");
});

const EMPTY: Step = { flags: ["kapitel1.begonnen", "zeit.s2w3"], inventory: {} }, FULL: Step = { ...EMPTY, flags: [...EMPTY.flags, onScale("pruefungspreis"), "scale.schuld.equal"] };
test("FA-E-41: Wer das Ding gleich wieder herunternimmt, hört keinen Gleichstand, und beim nächsten Mal zählt die Zeit von vorn", () => {
  const ear = listen(EMPTY);
  assert.deepEqual([...ear.to(FULL, 2), ...ear.to(EMPTY, 6)].map((h) => h.key), ["waage-legt-medaille"]);
  assert.deepEqual([...ear.to(FULL, 2), ...ear.to(EMPTY, 1), ...ear.to(FULL, 3)].map((h) => h.key), ["waage-legt-medaille", "waage-legt-medaille"]);
  assert.deepEqual(ear.wait(3).map((h) => h.key), [TONE]);
  assert.ok(listen(EMPTY, 0).to(FULL, 1).find((h) => h.key === TONE)!.tilt > 10, "Gegenprobe: sofort gespielt stünde der Balken noch schief");
});

test("FA-E-41: Wer zu einer belegten Waage kommt oder lädt, hört nichts", () => {
  for (const { name, steps } of ways) for (const [i, step] of steps.entries()) assert.deepEqual(listen(step).wait(6), [], `${name}, Schritt ${i}`);
});

test("FA-E-41: Die Ketten klirren im Takt des Balkens", () => {
  const springs = Object.entries(room.motions).filter(([, m]) => m.node === BEAM);
  assert.equal(springs.length, 1);
  for (const [name, m] of springs) assert.ok(m.type === "gauge" && m.hz === SWING, `${name}: andere Schwingung als in blocks/waage.ts`);
  assert.equal(TIPS_AT, -LANDS_AT, "der Balken kippt sofort, das Ding setzt erst später auf");
});

/** Anteile je Oktave ab 60 Hz in dB, gemessen an den angenommenen Hörproben */
const ACCEPTED = { "waage-legt-auf-a": [-15.6, -7.5, -13.1, -10.1, -17.5, -11.3, -14.9], "waage-gleich-a": [-62, -41.6, -20.9, -9.1, -5, -17.6, -29.8] };
test("FA-E-41: Die Klänge der Waage haben die Klangfarbe der angenommenen Hörproben", () => {
  const edges = [60, 125, 250, 500, 1000, 2000, 4000, 8000];
  for (const [name, wanted] of Object.entries(ACCEPTED)) {
    const { rate, channels } = renderBlock(name), all = rmsOf(channels);
    const heard = edges.slice(1).map((high, i) => 20 * Math.log10(rmsOf(channels.map((c) => [0, 1].reduce<Float32Array>((x) => filter(filter(x, rate, "high", edges[i]!), rate, "low", high), c.slice()))) / all + 1e-9));
    assert.ok(Math.max(...wanted.map((v, i) => Math.abs(v - heard[i]!))) < 1, `${name}: ${heard.map((v) => v.toFixed(1)).join(", ")}`);
  }
});
