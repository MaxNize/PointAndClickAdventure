// Klänge der zweiten Hälfte des Prologs (blocks/prologende.ts) als Rechnung, gegen Reginas Clip, die Lampe und den Klang der Schrift.
import assert from "node:assert/strict";
import test from "node:test";
import { LAMP } from "../../../assets-src/regina-aurum-zimmerpartnerin/loeschen.ts";
import { GAMES } from "../../../tools/lib/games.mjs";
import { BLOCKS, renderBlock } from "../../features/sound/blocks/index.ts";
import { LANDS_AT, LAST_BREATH, POCKET_AT, SEAM_GONE, SHUT_AT, WICK_TURNS } from "../../features/sound/blocks/prologende.ts";
import { peakOf, rmsOf } from "../../features/sound/dsp.ts";
import { spectrum } from "../../features/sound/page/picture.ts";
import { createRoomDrives } from "../../world/drives.ts";
import { loadGame } from "../../world/loadGame.ts";

const { worlds, content } = loadGame(GAMES.hauptspiel!), zimmer = worlds.get("zimmer")!;
/** Mittelwert je Kanal von Sekunde `from` bis `to` */
const levels = (name: string, from: number, to: number) => { const { rate, channels } = renderBlock(name); return channels.map((c) => rmsOf([c.subarray(Math.round(from * rate), Math.round(to * rate))])); };
const level = (name: string, from: number, to: number) => rmsOf(levels(name, from, to).map((v) => Float32Array.of(v)));
/** In dieser Sekunde des Clips setzt die Szene `zimmer.lampe-aus`. Dann beginnt die Hand zu drehen. */
const TURN = 1.3;

test("FA-E-36: Der Splitter klingt einmal und lange aus: kein Anschwellen, kein Puls, auf keiner Seite", () => {
  // Jedes Zehntel muss leiser sein als das davor. Ein Puls oder eine langsame Schwebung hebt mindestens eines wieder an.
  let before = levels("splitter-klingt", 0.12, 0.22);
  for (let s = 0.22; s < 7.7; s += 0.1) {
    const now = levels("splitter-klingt", s, s + 0.1);
    now.forEach((v, side) => assert.ok(v < before[side]!, `Seite ${side} wird bei ${s.toFixed(2)} s lauter`));
    before = now;
  }
  assert.ok(level("splitter-klingt", 3, 3.5) > 0.1 * level("splitter-klingt", 0.1, 0.6), "nach 3 s ist er schon fort");
  assert.ok(level("splitter-klingt", 0, 0.01) < 0.1 * level("splitter-klingt", 0.1, 0.6), "er schlägt an, statt angestrichen zu werden");
});

test("FA-E-36: Im Handschuh und in der Tasche klingt der Splitter nur dumpf, genau wenn er aufkommt", () => {
  for (const [name, at] of [["splitter-in-handschuh", LANDS_AT], ["splitter-eingesteckt", POCKET_AT], ["splitter-eingesteckt", SHUT_AT]] as const) {
    assert.ok(level(name, at, at + 0.02) > 2 * level(name, at - 0.03, at - 0.005), `${name}: bei ${at} s kommt nichts auf`);
    assert.ok(peakOf(renderBlock(name).channels) < BLOCKS.nehmen!.level, `${name}: lauter als ein gewöhnlicher Griff`);
  }
  // 0,1 s nach dem Stein darf nichts mehr klingen, die Finger schließen sich erst danach.
  assert.ok(level("splitter-eingesteckt", POCKET_AT + 0.15, POCKET_AT + 0.2) < 0.02 * level("splitter-eingesteckt", POCKET_AT, POCKET_AT + 0.05), "der Stein klingt nach");
});

test("FA-E-36: Das Rad rastet, solange Reginas Hand daran liegt, und die Flamme geht mit ihrem Glühen", () => {
  const [from, to] = LAMP.hold;
  for (const turn of WICK_TURNS) {
    assert.ok(TURN + turn.from >= from && TURN + turn.to <= to, `Zug von ${turn.from} bis ${turn.to} s ohne Hand am Rad`);
    assert.ok(level("docht-dreht", turn.from, turn.to) > 5 * level("docht-dreht", WICK_TURNS[0].to + 0.06, WICK_TURNS[1].from - 0.02), "zwischen den Zügen steht das Rad");
  }
  const flame = zimmer.signals.lampe!.drives.find((d) => d.do === "glow" && d.node === "pivot:flamme");
  assert.ok(flame?.do === "glow");
  assert.equal(LAST_BREATH * 1000, flame.offMs);
  assert.ok(level("flamme-erlischt", LAST_BREATH + 0.3, 2.6) < 0.15 * level("flamme-erlischt", 0.4, 1.2), "nach dem letzten Hauch ist es still");
});
test("FA-E-36: Mit „zimmer.lampe-aus“ schweigt die Flamme, Rad und letzter Hauch beginnen", () => {
  const on = (...flags: string[]) => { const d = createRoomDrives(zimmer, content.rooms.get("zimmer")!.def); d.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); return Object.keys(zimmer.sounds).filter((k) => k.startsWith("tischlampe") && d.isOn("sounds", k)); };
  assert.deepEqual([on("tag.abend"), on("tag.abend", "zimmer.lampe-aus")], [["tischlampe-brennt"], ["tischlampe-docht", "tischlampe-erlischt"]]);
});

test("FA-E-36: Die Naht klingt mit den Tönen der Schrift, viel leiser, und bricht mit dem Licht ab", () => {
  const size = 32768, tops = (name: string, from: number, share: number) => {
    const { rate, channels: [x] } = renderBlock(name), s = spectrum(x!, Math.round(from * rate), size), floor = Math.max(...s) * share;
    return [...s.keys()].filter((i) => i > 1 && s[i]! > floor && s[i]! >= s[i - 1]! && s[i]! > s[i + 1]!).map((i) => (i * rate) / size);
  };
  const seam = tops("naht-verklingt", 0.3, 0.03), script = tops("schrift-waechst", 4.7, 0.003);
  assert.equal(seam.length, 5, seam.join(", "));
  for (const hz of seam) assert.ok(script.some((v) => Math.abs(hz - v) < 3), `${hz.toFixed(1)} Hz gibt es unter der Schrift nicht: ${script.join(", ")}`);
  assert.ok(BLOCKS["naht-verklingt"]!.level < 0.3 * BLOCKS["schrift-waechst"]!.level);
  const last = level("naht-verklingt", SEAM_GONE - 0.15, SEAM_GONE - 0.03);
  assert.ok(last > 0.3 * level("naht-verklingt", 0.5, 0.8), "er verklingt, statt abzubrechen");
  assert.ok(level("naht-verklingt", SEAM_GONE, 2) < 0.01 * last, "nach der Naht klingt noch etwas");
});
