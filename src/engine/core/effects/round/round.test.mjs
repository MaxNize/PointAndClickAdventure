// Schrittrunde zur Laufzeit (FA-E-71, FA-E-72): Schritte, Plätze, Folgen, Sichern und Laden.
import test from "node:test";
import assert from "node:assert/strict";
import { placementOf } from "../../scene/placement.ts";
import { flag, post, RESET, start, STEP, task, walk } from "./testRound.mjs";

const steps = (g, n) => { for (let i = 0; i < n; i++) g.act(STEP); };

test("FA-E-72: mit allen drei Störungen kommt die Figur bei Schritt 11 zu spät, ohne die dritte bei 8 pünktlich, die Folgen laufen genau einmal", () => {
  const late = start(walk());
  late.run(task("a"), task("b"), task("c"));
  steps(late, 10);
  assert.deepEqual([late.log, late.x("gast")], [["a.fertig", "glocke"], 900]);
  steps(late, 3);
  assert.deepEqual([late.log, late.x("gast"), late.jumps], [["a.fertig", "glocke", "verspaetet"], 1000, []]);
  assert.ok(late.flags().includes("round.runde.late"), "zu spät bleibt zu spät");
  const onTime = start(walk());
  onTime.run(task("a"), task("b"));
  steps(onTime, 7);
  assert.equal(onTime.count("rechtzeitig"), 0);
  steps(onTime, 6);
  assert.deepEqual(onTime.log, ["a.fertig", "rechtzeitig"]);
});

test("FA-E-72: nach jedem Schritt sichern und laden ergibt denselben Rest des Laufs, die Figur steht an ihrem Punkt", () => {
  const all = [task("a"), task("c")], straight = start(walk());
  straight.run(...all);
  let g = start(walk());
  g.run(...all);
  for (let i = 0; i < 10; i++) {
    straight.act(STEP);
    g.act(STEP);
    assert.deepEqual(g.rt.dispatch({ type: "save" }), { ok: true });
    g = start(walk(), { store: g.store });
    assert.deepEqual(g.rt.dispatch({ type: "load" }), { ok: true });
    assert.deepEqual([g.flags(), g.x("gast")], [straight.flags(), straight.x("gast")], `Schritt ${i + 1}`);
  }
});

test("FA-E-71: der nähere Wächter geht, sein Posten ist leer, danach ist die Aufgabe fertig, und er steht wieder dort", () => {
  const g = start(post());
  g.run(task("nah"));
  const seen = [];
  for (let i = 0; i < 4; i++) { g.act(STEP); seen.push([g.x("links"), g.x("rechts"), g.flags().includes("round.runde.task.nah")]); }
  assert.deepEqual([seen, g.flags(), g.jumps], [[[900, 1400, true], [900, 1400, false], [600, 1400, false], [600, 1400, false]], [], []]);
});

test("FA-E-72: Die Folgen laufen nach den Flags: resetRound in onTime lässt nichts vom Lauf übrig", () => {
  const g = start(walk({ tasks: {}, onTime: [flag("rechtzeitig"), RESET] }));
  steps(g, 5);
  assert.deepEqual([g.log, g.flags(), g.x("gast")], [["rechtzeitig"], [], 500]);
});

test("FA-E-71: Die Folgen warten auf den letzten, auch wenn ein anderer schon da ist", () => {
  const def = post();
  def.tasks.fern.x = 1880;
  const g = start(def);
  g.run(task("nah"), task("fern"));
  g.rt.runEffects([STEP, flag("danach")]);
  while (g.x("links") < 900) g.rt.tick(20);
  assert.deepEqual([g.x("rechts") < 1880, g.log], [true, []]);
  g.settle();
  assert.deepEqual([g.x("rechts"), g.log], [1880, ["danach"]]);
});

test("FA-E-71: zwei Wächter gehen zugleich, und vorgespult stehen beide am Ziel", () => {
  const g = start(post(), { edit: (files) => { files["content/cutscenes/szene.json"] = { schemaVersion: 1, id: "szene", steps: [STEP] }; } });
  g.run(task("nah"), task("fern"));
  g.rt.runEffects([{ type: "startCutscene", cutscene: "szene" }]);
  g.rt.tick(20);
  assert.ok(g.x("links") > 600 && g.x("rechts") > 1400);
  g.rt.dispatch({ type: "skip" });
  assert.deepEqual([g.rt.busy, g.x("links"), g.x("rechts")], [false, 900, 1700]);
});

test("FA-E-71: resetRound stellt alle sofort an den Ausgangsplatz und löscht jedes Flag der Runde, auch aus älterem Inhalt", () => {
  const g = start(post());
  g.run(flag("round.runde.at.links.weg"), flag("round.anders.seen"), task("nah"), STEP);
  g.rt.runEffects([RESET]);
  assert.deepEqual([g.rt.busy, g.flags(), g.x("links")], [false, ["round.anders.seen"], 600]);
});

test("FA-E-71, FA-E-72: Punkte, die der Inhalt nicht mehr kennt, zählen nicht: Die Figur steht am Ausgangsplatz und geht von dort weiter", () => {
  for (const [def, who, home, next] of [[walk(), "gast", 500, 600], [post(), "links", 600, 900]]) {
    const g = start(def);
    g.rt.setFlag(`round.runde.at.${who}.weg`);
    assert.equal(g.x(who), home);
    if (who === "links") g.run(task("nah"));
    g.run(STEP);
    assert.deepEqual([g.x(who), g.flags().filter((f) => f.endsWith(".weg"))], [next, []]);
  }
});

test("FA-E-71: ein eigener walkTo eines Punkts gilt, sonst verschiebt er sich mit der Figur. Eine Bedingung der Figur gilt an jedem Platz", () => {
  const def = walk();
  def.path[1].walkTo = { x: 720, y: 720 };
  const g = start(def, { edit: (files) => { files["content/rooms/saal/room.json"].characters[0].visibleIf = { flag: "da" }; } });
  const places = g.rt.content.rooms.get("saal").def.characters;
  assert.deepEqual([places.slice(0, 3).map((p) => p.character), places.length, places[3].walkTo, places[4].walkTo], [["gast", "links", "rechts"], 8, { x: 550, y: 850 }, { x: 720, y: 720 }]);
  g.run(STEP);
  assert.deepEqual([g.flags().includes("round.runde.at.gast.p1"), g.log], [true, []]);
  assert.equal(placementOf(g.rt.content.rooms.get("saal").def, "gast", g.rt.state), undefined);
  g.rt.setFlag("da");
  assert.equal(g.x("gast"), 600);
});

test("FA-E-71: Schritt aus einem anderen Raum und ein Punkt ohne Weg: Die Flags fallen trotzdem", () => {
  // Dieselbe Figur steht auch dort. Sie gehört nicht zur Runde und bleibt stehen.
  const away = start(walk(), { edit: (files) => { files["content/rooms/flur/room.json"].characters = [files["content/rooms/saal/room.json"].characters[0]]; } });
  away.run({ type: "changeRoom", room: "flur", spawn: "start" }, STEP);
  assert.deepEqual([away.flags(), away.log], [["round.runde.at.gast.p1", "round.runde.step.1"], []]);
  assert.equal(away.rt.state.figures.size, 0);
  const walled = start(walk(), { edit: (files) => { files["content/rooms/saal/room.json"].walkable.holes = [[[540, 690], [560, 690], [560, 1010], [540, 1010]]]; } });
  walled.run(STEP);
  assert.deepEqual([walled.x("gast"), walled.log.map((code) => code.split(".")[0])], [600, ["path"]]);
});

test("FA-E-71, FA-E-72: unbekannte Runde und unbekannte Aufgabe melden ihren Code, der Stand bleibt", () => {
  const g = start(walk()), other = { round: "fehlt" };
  g.run({ type: "stepRound", ...other }, { type: "resetRound", ...other }, { type: "startTask", ...other, task: "a" }, task("fehlt"));
  assert.deepEqual([g.log, g.flags()], [["effect.round-missing", "effect.round-missing", "effect.round-missing", "round.task-unknown"], []]);
});

/** Zufall mit festem Startwert, damit jeder Lauf gleich ist */
const dice = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;

test("FA-E-71, FA-E-72: 60 Zufallsläufe, mit und ohne Sichern und Laden mittendrin, enden gleich, und jede Figur hat immer genau einen Platz", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const roll = dice(seed * 7919), def = seed % 2 ? walk() : post({ figures: post().figures.map((f) => ({ ...f, zone: { ...f.zone, x: 1800, radius: 1 } })) });
    const names = Object.keys(def.tasks), plain = start(def);
    let saved = start(def);
    for (let i = 0; i < 16; i++) {
      const r = roll(), effects = r < 0.35 ? [task(names[Math.floor(roll() * names.length)])] : r > 0.97 ? [RESET] : [STEP];
      plain.act(...effects);
      saved.act(...effects);
      assert.deepEqual(saved.jumps, []);
      if (roll() < 0.4) {
        saved.rt.dispatch({ type: "save" });
        saved = start(def, { store: saved.store });
        saved.rt.dispatch({ type: "load" });
      }
      for (const who of ["gast", "links", "rechts"]) assert.equal(saved.x(who), plain.x(who), `${seed} ${i} ${who}`);
      assert.deepEqual(saved.flags(), plain.flags(), `${seed} ${i}`);
    }
    assert.deepEqual(plain.jumps, []);
  }
});
