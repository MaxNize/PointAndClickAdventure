import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { layerFactor } from "../../src/render/baked/mixProgram.ts";
import { loadGame } from "../../src/world/loadGame.ts";
import { composePalettes, factorOf, type Rgb } from "../../src/world/palettes.ts";
import { GAMES } from "../lib/games.mjs";
import { bakeRoom } from "./bake.ts";
import { WIDE, type Ambient, type BakeLamp } from "./gather.ts";
import { box, testRoom } from "./testScene.ts";

const { palettes } = composePalettes(loadGame(GAMES.kapitel1).world.files), home = palettes.get("vorlage")!;
const DARK: Ambient = { sky: [0, 0, 0], ground: [0, 0, 0], floor: 0, reach: 2.5 }, BOUNCE = [0.7, 0.5, 0.4];

/** Farbe je Stützstelle, Bildpunkt und Messpunkt eines Raums mit farbigen Wänden, allein im Licht einer ganz gebackenen Sonnenlampe */
async function colorsIn(color: Rgb): Promise<[string, Rgb[]][]> {
  const room = testRoom([{ geometry: box(3, 3, 3), inward: true, albedo: 0.5 }]), lamp: BakeLamp = { name: "sonne", type: "point", position: [0.5, 0.8, 0], target: [0, -1, 0], color: color.map((v, i) => v * 4 * BOUNCE[i]!) as [number, number, number], range: 0, decay: 2, cone: [0, 0], radius: 0.1, full: true, only: false, slot: 1 };
  const { states: [state] } = await bakeRoom(room, [lamp], DARK, { rays: 128, soft: 4, cores: 2, map: [0] }, ["sonne"]);
  return ([["Stützstelle", state!.values], ["Bildpunkt", state!.map!], ["Messpunkt", state!.probes]] as const).map(([what, v]) => [what, Array.from({ length: v.length / WIDE }, (_, i): Rgb => [v[i * WIDE]!, v[i * WIDE + 1]!, v[i * WIDE + 2]!])]);
}

test("FA-E-55: Umgefärbtes Licht ist auf 1,5 % dasselbe, das die Lampe in der anderen Farbwelt gebacken hätte, samt Abprallern", async () => {
  const baked = await colorsIn(home.roles.sonne);
  for (const name of ["nigredo", "albedo"]) {
    const now = palettes.get(name)!, by = factorOf(now, home, "sonne"), direct = await colorsIn(now.roles.sonne);
    baked.forEach(([what, colors], k) => colors.forEach((color, i) => {
      const [x, y, z] = layerFactor(new Vector3(), 1, by).toArray(), got = [color[0] * x, color[1] * y, color[2] * z], want = direct[k]![1][i]!;
      got.forEach((v, c) => assert.ok(Math.abs(v - want[c]!) <= 1e-6 + 0.015 * want[c]!, `${name}, ${what} ${i}, Kanal ${c}: ${v} statt ${want[c]}`));
    }));
  }
});
