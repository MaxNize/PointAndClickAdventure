// Klang des Schwefels in der Prüfung: Er köchelt genau dann, wenn man ihn warm und weich in der Schale sieht.
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { renderBlock } from "../features/sound/blocks/index.ts";
import { planRoom } from "../features/sound/cues.ts";
import { filter, peakOf, rmsOf } from "../features/sound/dsp.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const KEY = "schwefel-weich", game = loadGame(GAMES.kapitel1!), room = game.worlds.get("pruefungssaal")!, { def } = game.content.rooms.get("pruefungssaal")!;

test("FA-E-41: Der Schwefel köchelt auf jedem Weg genau so lange, wie er warm und weich zu sehen ist", () => {
  const ways = readWays(path.join(ROOT, "kapitel1/wege")).filter(({ name }) => name.startsWith("r05-")), drives = createRoomDrives(room, def), count = { still: 0, warm: 0 };
  assert.ok(ways.length >= 6);
  assert.ok(planRoom(room).loops.some((c) => c.key === KEY), "läuft durch, statt nur einmal zu erklingen");
  for (const { name, way } of ways) playWay(game, way, ({ flags }: { flags: string[] }, step: number) => {
    drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true });
    const seen = drives.shown.get("part:r05-weich")! > 0, melted = flags.includes("k1.r05.warm") && !["klumpen", "geloest", "fertig", "gold"].some((f) => flags.includes(`k1.r05.${f}`));
    assert.deepEqual([drives.isOn("sounds", KEY), seen], [melted, melted], `${name}, Schritt ${step + 1}`);
    count[melted ? "warm" : "still"]++;
  });
  assert.ok(count.warm > 5 && count.still > 5, JSON.stringify(count));
});

/** Anteile je Oktave ab 60 Hz in dB, gemessen an der angenommenen Hörprobe */
const ACCEPTED = [-20.1, -8.3, -5.7, -13.7, -25.6, -37, -46.7];
test("FA-E-41: Der Schwefel hat die Klangfarbe der angenommenen Hörprobe, und seine Blasen ragen heraus", () => {
  const { rate, channels } = renderBlock("schwefel-koechelt-a"), all = rmsOf(channels), edges = [60, 125, 250, 500, 1000, 2000, 4000, 8000];
  const heard = edges.slice(1).map((high, i) => 20 * Math.log10(rmsOf(channels.map((c) => [0, 1].reduce<Float32Array>((x) => filter(filter(x, rate, "high", edges[i]!), rate, "low", high), c.slice()))) / all + 1e-9));
  assert.ok(Math.max(...ACCEPTED.map((v, i) => Math.abs(v - heard[i]!))) < 1, heard.map((v) => v.toFixed(1)).join(", "));
  assert.ok(peakOf(channels) / all > 8, `${(peakOf(channels) / all).toFixed(1)}: Mit der üblichen Grenze von 7 klängen die Blasen platt`);
});
