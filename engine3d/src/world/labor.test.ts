// Das Labor im Bild: Licht je Spielstand, Schattenwurf der einen Lampe, freie Rückwand und Bewegung im Becken. Ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import type { Condition } from "@engine/core/schema/index.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { ceilingAt } from "../../assets-src/kit/vault.ts";
import { CLEAR, LAP, VAULT } from "../../assets-src/kellerraum-huelle/index.ts";
import { FLAME } from "../../assets-src/kellerraum-lampe/index.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), room = game.worlds.get("kellerraum")!, signals = room.signals ?? {};
const on = (name: string, ...flags: string[]): boolean => evalCondition(signals[name]!.when as Condition, { flags: new Set(flags), inventory: new Map(), counters: new Map() } as never);
const STATES = ["gespraech", "dunkel", "stein"], K = "k3.r01.";
const lit = (...flags: string[]) => STATES.filter((s) => on(s, ...flags));
const lampAt = room.lights!.lampe!.position!;

test("FA-E-34: Je Spielstand gilt genau einer der drei Lichtzustände, sonst keiner", () => {
  assert.deepEqual([lit(), lit("zeit.s5ferien"), lit("zeit.s6w2"), lit("zeit.s6w2", `${K}licht`)], [[], ["gespraech"], ["dunkel"], ["stein"]]);
});
test("FA-E-34: Eine Lampe wirft den Schatten des Sprechers groß auf die Rückwand, links neben der freien Fläche", () => {
  const [x, y, z] = lampAt, gutta = game.content.rooms.get("kellerraum")!.def.characters!.find((c) => c.character.startsWith("cognitio"))!, gx = gutta.x / 200, gz = gutta.y / 200, far = z / (z - gz), edge = x + (gx + 0.22 - x) * far;
  assert.equal(y, FLAME, "Die Lampe sitzt nicht in ihrer Flamme");
  assert.ok(edge < CLEAR[0] + 0.35 && x + (gx - x) * far > 1, `Der Schatten reicht bis x ${edge.toFixed(2)}`);
  assert.ok(y + (1.85 - y) * far > ceilingAt(VAULT, 2.2, 0), "Er reicht nicht bis unters Gewölbe");
});
test("FA-E-79: Die Rückwand ist hinter den Schattenbildern hoch genug", () => {
  const { position: [cx, cy], size: [w, h] } = room.epilogs!["schattenbild-1"]!;
  for (const x of [cx - w / 2, cx + w / 2]) assert.ok(ceilingAt(VAULT, x, 0) > cy + h / 2, `Bei x ${x} endet die Wand unter dem Bild`);
});
test("FA-E-32: Die Stirnwände reichen bis hinter das Gewölbe, auch zwischen den Punkten ihres Netzes", () => {
  const top = (x: number) => ceilingAt(VAULT, x, 0) + LAP, cell = 0.25;
  for (let x = 0; x < VAULT.w; x += cell) for (const t of [0.1, 0.25, 0.5, 0.75]) assert.ok(top(x) * (1 - t) + top(x + cell) * t > ceilingAt(VAULT, x + cell * t, 0), `Spalt bei x ${(x + cell * t).toFixed(2)}`);
});
test("FA-E-55: Der Leuchtstein hat keine Rolle und behält seine Farbe, alles andere folgt der Farbwelt", () => {
  for (const [name, light] of Object.entries(room.lights!)) assert.equal("role" in light && light.role !== undefined, !name.startsWith("stein"), name);
});
test("FA-E-86: Der Schlamm sinkt je richtigem Griff um eine Stufe, nach einem Fehler steht alles auf Anfang", () => {
  const levels = (...f: string[]) => [1, 2, 3, 4].filter((n) => on(`pegel-${n}`, ...f.map((x) => K + x)));
  assert.deepEqual([levels(), levels("kupfer"), levels("kupfer", "zinn"), levels("kupfer", "zinn", "blei"), levels("geloest")], [[], [1], [1, 2], [1, 2, 3], [1, 2, 3, 4]]);
  const turned = (...f: string[]) => ["silber", "zinn", "messing", "kupfer", "eisen", "blei"].filter((m) => on(`griff-${m}`, ...f.map((x) => K + x))).length;
  assert.deepEqual([turned(), turned("geloest"), turned("splitter", "geloest")], [0, 4, 6]);
});
