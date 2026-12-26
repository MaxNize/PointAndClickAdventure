// Das Ende des Prologs: Regina löscht die Lampe, im Spalt der Schublade bleibt die Linie vom Anfang.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Box3, PerspectiveCamera, Vector3 } from "three";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createKit } from "../../assets-src/kit/index.ts";
import nightstand from "../../assets-src/nachttisch/index.ts";
import { GAP } from "../../assets-src/nachttisch/ablegen.ts";
import { LAMP } from "../../assets-src/regina-aurum-zimmerpartnerin/loeschen.ts";
import { SEAM_GONE } from "../features/sound/blocks/prologende.ts";
import { loadGame } from "./loadGame.ts";
import type { PlayOf } from "./sceneSchema.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), world = worlds.get("zimmer")!, scene = world.scenes["prolog-ende"]!;
const REGINA = "regina-aurum-zimmerpartnerin", EVENING = ["zimmer.betreten", "zimmer.regina-kennengelernt", "tag.abend"];

/** Spielt die Sequenz und merkt sich, wann (ms) was geschah. Mit `skipAt` überspringt jemand. */
function play(skipAt = Infinity) {
  const runtime = createRuntime(content, { room: "zimmer", spawn: "von-korridor" }), { state } = runtime, at: Record<string, number> = {};
  for (const flag of EVENING) state.flags.add(flag);
  runtime.start();
  runtime.runEffects([{ type: "startCutscene", cutscene: "prolog-ende" }]);
  for (let t = 0; t < 40000 && !state.ended; t += 50) {
    if (t === skipAt) runtime.dispatch({ type: "skip" });
    runtime.tick(50);
    for (const flag of ["zimmer.lampe-aus", "prolog.ende"]) if (state.flags.has(flag)) at[flag] ??= t + 50;
    if (state.ended) at.ended = t + 50;
  }
  return { state, at };
}
const seconds = (flag: string) => play().at[flag]! / 1000;

/** Kanten des Lichts im Spalt, wenn die Schublade zu ist, in Metern des Zimmers */
async function slit(): Promise<Box3> {
  const root = await nightstand.build(createKit("nachttisch").kit), { at } = world.assets.find(({ id }) => id === "nachttisch")!;
  root.position.set(at![0]! / 200, 0, at![1]! / 200);
  root.getObjectByName("lade")!.position.z = GAP;
  root.updateMatrixWorld(true);
  return new Box3().setFromObject(root.getObjectByName("pivot:spaltlicht")!);
}

test("FA-E-41: Die Linie im Spalt liegt im Schlussbild genau da, wo im Titel die Linie unter dem Zitat lag", async () => {
  const last = scene.shots.at(-1)!.path, view = (last as Exclude<typeof last, string>).at(-1)!, { min, max } = await slit();
  const camera = new PerspectiveCamera(view.fov, 16 / 9, 0.05, 50), y = (min.y + max.y) / 2;
  camera.position.fromArray(view.position); camera.lookAt(...view.target); camera.updateMatrixWorld(true);
  const [left, right] = [min.x, max.x].map((x) => new Vector3(x, y, max.z).project(camera)).map((p) => ({ x: 50 + 50 * p.x, y: 50 - 50 * p.y })) as [{ x: number; y: number }, { x: number; y: number }];
  assert.ok(Math.abs(left.x - 20) < 1 && Math.abs(right.x - 80) < 1, `Breite ${left.x.toFixed(2)} bis ${right.x.toFixed(2)} %`);
  assert.ok(Math.abs(left.y - 74.5) < 0.5 && Math.abs(right.y - 74.5) < 0.5, `Höhe ${left.y.toFixed(2)} und ${right.y.toFixed(2)} %`);
  assert.ok(Math.abs(Math.atan2((right.y - left.y) * 9, (right.x - left.x) * 16)) < (0.2 * Math.PI) / 180, "nicht waagerecht");
  const css = fs.readFileSync(new URL("../ui/sceneText.css", import.meta.url), "utf8");
  assert.match(css, /scene-text__line \{[^}]*top: 74\.5%/, "Die Linie der Schrift liegt nicht mehr auf 74,5 %");
});
test("FA-E-41: Schrift ohne Linie dunkelt das Bild nicht ab, nur dicht um die Buchstaben liegt ein Hof", () => {
  const rules = [...fs.readFileSync(new URL("../ui/sceneText.css", import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, names]) => names!.includes("[data-plain]")), of = (name: string) => rules.filter(([, names]) => names!.includes(name)).map(([, , body]) => body!.trim());
  assert.deepEqual(of("::before"), ["display: none;"], "ein Band hinter der Schrift träfe auch das Schlussbild");
  const reach = of("__first").flatMap((body) => [...body.matchAll(/0 0 ([\d.]+)em /g)].map(([, em]) => Number(em)));
  assert.ok(reach.length >= 3 && Math.max(...reach) < 1, `Hof ${reach.join(", ")} em`);
});

test("FA-E-41: Erst geht die Lampe aus, dann stehen Linie und Schrift, die Schrift geht, zuletzt erlischt die Linie", () => {
  const { at, state } = play(), text = scene.plays!.find((p) => p.do === "text")!;
  assert.ok(at["zimmer.lampe-aus"]! < at["prolog.ende"]! && at["prolog.ende"]! < at.ended!, JSON.stringify(at));
  assert.ok(state.ended);
  const arrives = scene.shots.at(-1)!.after! + scene.shots.at(-1)!.sec!, written = text.at[0]! + 1.6;
  assert.ok(arrives <= text.at[0]!, "Die Schrift kommt, bevor die Kamera steht");
  assert.ok(text.until! < at["prolog.ende"]! / 1000, "Die Schrift geht vor der Linie, die Linie erlischt als Letztes");
  assert.ok(text.until! - 0.8 - written >= 2, "zu kurz, um Schrift und Linie zusammen zu sehen");
  assert.deepEqual([text.lines, text.line, scene.back], [["Ende des Prologs"], false, "stay"]);
});

test("FA-E-41: Linie, Ton und Spielende passen zusammen, und das Licht im Spalt ist vorher und nachher aus", () => {
  const drive = world.signals.spaltlicht!.drives.find((d) => d.do === "glow")!, { at } = play();
  assert.equal(drive.node, "pivot:spaltlicht");
  assert.equal(drive.off, 0);
  assert.equal(drive.offMs, SEAM_GONE * 1000);
  assert.ok(at.ended! - at["prolog.ende"]! > SEAM_GONE * 1000, "Das Spiel endet, bevor die Linie ganz aus ist");
});

test("FA-E-41: Reginas Hand liegt am Docht, wenn die Lampe ausgeht", () => {
  const moves = scene.plays!.filter((p): p is PlayOf<"figure"> => p.do === "figure" && p.who === REGINA), [name, from, to] = moves.flatMap((p) => p.clips ?? [])[0]!;
  const off = seconds("zimmer.lampe-aus") - from;
  assert.equal(name, "lampe-loeschen");
  assert.ok(off >= LAMP.hold[0] && off < LAMP.hold[1], `${off.toFixed(2)} s im Clip`);
  assert.ok(to - from >= LAMP.seconds - 0.05, "Der Clip bricht ab");
  assert.ok(scene.shots.at(-1)!.after! > from + LAMP.hold[1], "Die Kamera sinkt, bevor die Hand das Rad loslässt");
});

test("FA-E-41: Überspringen führt zu jedem Zeitpunkt zum selben Ende", () => {
  for (let ms = 0; ms < 18000; ms += 1000) {
    const { state } = play(ms);
    assert.deepEqual([state.ended, state.flags.has("zimmer.lampe-aus"), state.flags.has("prolog.ende")], [true, true, true], `${ms} ms`);
  }
});
