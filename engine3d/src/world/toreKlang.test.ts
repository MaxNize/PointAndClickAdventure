// Klang des rollenden Tors: Jeder Schlag sitzt auf der Bewegung des Rads. Die Sollzeiten kommen aus assets-src/tore-rad/roll.ts, dort holt sie auch der Clip.
import assert from "node:assert/strict";
import test from "node:test";
import { HIT, teethAt, WHEEL } from "../../assets-src/tore-rad/roll.ts";
import { renderBlock } from "../features/sound/blocks/index.ts";
import { filter, rmsOf } from "../features/sound/dsp.ts";
import { flowsOf } from "../features/director/scenes/flow.ts";
import { createRoomDrives } from "./drives.ts";
import { content, roomOf, worlds } from "./kapitel1Stage.ts";

const world = worlds.get("tore")!, drive = world.parts["tor-offen"]!.drives!.find((d) => d.do === "clip")!;
const clips = { "tor-rollt": renderBlock("tor-rollt"), "tor-rollt-zu": renderBlock("tor-rollt-zu") } as const;
type Name = keyof typeof clips;
/** Stöße über dem Grollen: nur, was über 250 Hz liegt */
const knocks = Object.fromEntries(Object.entries(clips).map(([name, { rate, channels }]) => [name, filter(channels[0]!.slice(), rate, "high", 250)])) as Record<Name, Float32Array>;
const level = (x: Float32Array, name: Name, from: number, to: number) => rmsOf([x.subarray(Math.round(Math.max(0, from) * clips[name].rate), Math.round(to * clips[name].rate))]);
/** Der lauteste Stoß im Fenster, in Sekunden */
function loudest(name: Name, from: number, to: number): number {
  let best = 0, at = 0;
  for (let t = from; t < to; t += 0.005) { const now = level(knocks[name], name, t, t + 0.02); if (now > best) [best, at] = [now, t]; }
  return at;
}
/** Anteil der Zeiten, zu denen es sofort deutlich lauter wird */
const struck = (name: Name, times: number[]) => times.filter((t) => level(knocks[name], name, t, t + 0.03) > 1.5 * level(knocks[name], name, t - 0.04, t - 0.01)).length / times.length;

test("FA-E-41: Anschlag und Zähne des Tors klingen, wenn das Rad anschlägt und ein Zahn greift, auch auf dem Rückweg", () => {
  assert.ok(drive.do === "clip" && drive.mode === "hold", "Nur dann läuft der Clip mit demselben Tempo zurück");
  assert.ok(Math.abs(loudest("tor-rollt", 6, 10) - HIT) < 0.03, "Anschlag");
  assert.ok(Math.abs(loudest("tor-rollt-zu", 6, 10) - (WHEEL.seconds - 0.42)) < 0.03, "Sitz");
  // Die langsamen Zähne am Anfang und am Ende gehen in Ruck und Anschlag unter.
  const steady = teethAt().filter((t) => t > 2.2 && t < HIT - 0.4), back = steady.map((t) => WHEEL.seconds - t), half = (times: number[]) => times.map((t) => t + 0.14);
  assert.ok(steady.length > 10);
  for (const [name, times] of [["tor-rollt", steady], ["tor-rollt-zu", back]] as const) {
    assert.ok(struck(name, times) > 0.9, `${name}: nur ${(100 * struck(name, times)).toFixed(0)} % der Zähne sind zu hören`);
    assert.ok(struck(name, half(times)) < 0.3, `${name}: Gegenprobe, zwischen den Zähnen ist kein Stoß`);
  }
});

test("FA-E-41: Beim Öffnen und beim Schließen klingt je ein eigener Klang des Tors, sonst keiner", () => {
  const sounding = (...flags: string[]) => { const d = createRoomDrives(world, roomOf("tore")); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return Object.keys(world.sounds).filter((k) => /^tor/.test(k) && d.isOn("sounds", k)); };
  assert.deepEqual([sounding(), sounding("tore.offen"), sounding("tore.offen", "tore.fort"), sounding("tore.fort")], [[], ["tor"], ["tor"], ["tor-zu"]]);
  assert.deepEqual([world.sounds.tor!.sound, world.sounds["tor-zu"]!.sound], ["tor-rollt", "tor-rollt-zu"]);
});

test("FA-E-41: Der Schlag ins Schloss ist verklungen, bevor das Bild schwarz wird", () => {
  const flow = flowsOf(content, "cutscene", "semester1-ende")[0]!, at = (kind: string, name: string) => flow.events.find((e) => e.kind === kind && e.name === name)!.t;
  const rest = at("set", "tore.schwarz") - at("clear", "tore.offen"), { channels: [x] } = clips["tor-rollt-zu"], seat = WHEEL.seconds - 0.42;
  assert.ok(level(x!, "tor-rollt-zu", rest, rest + 0.1) < 0.1 * level(x!, "tor-rollt-zu", seat, seat + 0.1));
});
