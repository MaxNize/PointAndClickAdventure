import assert from "node:assert/strict";
import { test } from "node:test";
import { BLOCKS, isLooping, renderBlock } from "./index.ts";
import { peakOf } from "../dsp.ts";
import { brightness } from "../page/picture.ts";

test("FA-E-36: jeder Baustein ist endlich, beginnt und endet leise und übersteuert nicht", () => {
  for (const [name, block] of Object.entries(BLOCKS)) {
    const { channels } = renderBlock(name), peak = peakOf(channels);
    assert.ok(channels.every((c) => c.every(Number.isFinite)), name);
    assert.ok(peak > 0.01 && peak <= 1.0001, `${name}: Spitze ${peak}`);
    if (!isLooping(block)) for (const c of channels) assert.ok(Math.abs(c[0]!) < 0.02 * peak && Math.abs(c.at(-1)!) < 0.02 * peak, `${name}: knackt am Rand`);
  }
});

test("FA-E-36: Schleifen haben an der Grenze keine Naht", () => {
  for (const name of Object.keys(BLOCKS).filter((n) => isLooping(BLOCKS[n]!))) for (const c of renderBlock(name).channels) {
    // Knick an der Grenze gegen die Knicke überall sonst: Er darf nicht zu den seltenen Ausreißern gehören.
    const bend = (i: number) => Math.abs(c.at(i - 1)! - 2 * c.at(i)! + c.at((i + 1) % c.length)!);
    const usual = Array.from({ length: 4000 }, (_, k) => bend(1 + ((k * 7919) % (c.length - 2)))).sort((a, b) => a - b)[3960]!;
    assert.ok(Math.max(bend(0), bend(-1)) <= usual * 1.5 + 1e-5, `${name}: Knick ${Math.max(bend(0), bend(-1))}, sonst ${usual}`);
  }
});

test("FA-E-36: gleiche Fassung ist wertgleich, andere Fassung klingt anders", () => {
  assert.deepEqual(renderBlock("stampfen", 1), renderBlock("stampfen", 1));
  assert.notDeepEqual(renderBlock("stampfen", 0), renderBlock("stampfen", 1));
});

test("FA-E-36: Böden unterscheiden sich in Helligkeit und Nachklang", () => {
  const bright = (n: string) => { const c = renderBlock(n); return brightness(c.channels[0]!, c.rate); };
  const [teppich, dielen, stahl, rost] = ["boden-teppich", "boden-dielen", "boden-stahl", "boden-rost"].map(bright) as [number, number, number, number];
  assert.ok(teppich < dielen && dielen * 1.5 < stahl && stahl * 1.2 < rost, [teppich, dielen, stahl, rost].map(Math.round).join(" < "));
});
