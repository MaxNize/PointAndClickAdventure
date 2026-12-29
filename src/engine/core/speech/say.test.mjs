// Tests des Sprechtexts (FA-E-18): Dauer nach der Formel aus game.json, eine Uhr für Blocker, Zustand `talk` und
// Ende des Sprechtexts, Befehl `skip`, Sprecher außerhalb des Raums. Ohne Browser, deterministisch mit `tick`.
import test from "node:test";
import assert from "node:assert/strict";
import { actorActivity, createRuntime, PLAYER } from "../runtime/runtime.ts";
import { speechDurationMs, speechPoint } from "./speech.ts";

const TEXT = { minMs: 1500, msPerChar: 70 };

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 700, scale: 0.5 }, near: { y: 1060, scale: 1 } },
    spawns: { start: { x: 300, y: 1060, facing: "right" } },
    characters: [
      { character: "figur-b", x: 1400, y: 700, facing: "left" },
      { character: "figur-c", x: 700, y: 1000, facing: "front", visibleIf: { flag: "kiste-offen" } },
    ],
  };
  const character = (id, height, textColor) => [id, { def: { id, speed: 300, height, textColor }, file: "" }];
  return {
    game: { player: "figur-a", text: TEXT },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([character("figur-a", 300, "#ffffff"), character("figur-b", 320, "#ffd84a"), character("figur-c", 300, "#00ff00"), character("figur-x", 300, "#000000")]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit im Testraum. `log` sammelt Sprechtext-, Zustands-, Flag- und Fehlerereignisse in ihrer Reihenfolge. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("say", (e) => log.push(`say ${e.actor} ${e.text} ${e.durationMs}`));
  rt.events.on("sayEnded", (e) => log.push(`end ${e.actor}`));
  rt.events.on("actorActivityChanged", (e) => log.push(`${e.actor}:${e.activity}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

const say = (text, speaker) => ({ type: "say", text, ...(speaker ? { speaker } : {}) });
const set = (flag) => ({ type: "setFlag", flag });
const text = (chars) => "x".repeat(chars);

test("FA-E-18: Sprechdauer = max(minMs, Zeichenzahl × msPerChar)", () => {
  assert.equal(speechDurationMs("Hallo.", TEXT), 1500, "kurzer Text: minMs");
  assert.equal(speechDurationMs(text(21), TEXT), 1500, "21 × 70 = 1470 < 1500");
  assert.equal(speechDurationMs(text(22), TEXT), 1540);
  assert.equal(speechDurationMs("Äpfel 🍎", { minMs: 1, msPerChar: 10 }), 70, "Unicode-Zeichen, nicht UTF-16-Einheiten");
  assert.equal(speechDurationMs(text(100)), 7000, "ohne game.json die Startwerte des Vertrags");
});

test("FA-E-18: say meldet Text und Dauer, blockiert genau die Dauer, talk und Ende im selben Tick", () => {
  for (const steps of [[2799, 1], [16, 2784], [2800], [100_000]]) {
    const { rt, log } = setup();
    rt.runEffects([say(text(40)), set("danach")]);
    assert.deepEqual(log, [`say player ${text(40)} 2800`, "player:talk"]);
    assert.deepEqual(rt.state.speech?.actor, PLAYER);
    for (const [i, ms] of steps.entries()) {
      rt.tick(ms);
      const last = i === steps.length - 1;
      assert.equal(rt.busy, !last, `busy nach Schritt ${i} von ${steps}`);
      assert.equal(actorActivity(rt.state, PLAYER), last ? "idle" : "talk");
      assert.equal(rt.state.speech === undefined, last);
    }
    assert.deepEqual(log.slice(2), ["end player", "+danach", "player:idle"], `Schritte ${steps}`);
  }
});

test("FA-E-18: say nach wait im selben Tick bekommt die übrige Zeit, auch in einem großen Tick", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "wait", ms: 100 }, say("Hallo."), set("danach")]);
  rt.tick(150);
  assert.deepEqual(log, ["say player Hallo. 1500", "player:talk"], "talk nach dem Abgleich im selben Tick");
  assert.equal(rt.state.speaking.get(PLAYER), 1450, "state.speaking zeigt die Restdauer des Blockers");
  rt.tick(1449);
  assert.equal(rt.busy, true);
  assert.equal(actorActivity(rt.state, PLAYER), "talk");
  rt.tick(1);
  assert.equal(rt.busy, false);
  assert.deepEqual(log.slice(2), ["end player", "+danach", "player:idle"]);
});

test("FA-E-18: zwei say hintereinander, die Blase wechselt ohne Lücke, ein großer Tick läuft beide durch", () => {
  const { rt, log } = setup();
  rt.runEffects([say("Eins."), say(text(30), "figur-b"), set("danach")]);
  rt.tick(1500);
  assert.deepEqual(log, [
    "say player Eins. 1500", "player:talk", "end player", `say figur-figur-b ${text(30)} 2100`, "player:idle", "figur-figur-b:talk",
  ]);
  assert.equal(rt.state.speech?.actor, "figur-figur-b");

  const big = setup();
  big.rt.runEffects([say("Eins."), say("Zwei."), set("danach")]);
  big.rt.tick(3000);
  assert.deepEqual(big.log, [
    "say player Eins. 1500", "player:talk", "end player", "say player Zwei. 1500", "end player", "+danach", "player:idle",
  ]);
  assert.equal(big.rt.busy, false);
});

test("FA-E-18: skip beendet den Sprechtext sofort, die Liste läuft weiter, ohne Sprechtext tut skip nichts", () => {
  const { rt, log } = setup();
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true }, "ohne Sprechtext kein Fehler");
  rt.runEffects([say("Hallo."), set("danach"), say("Noch was.")]);
  rt.tick(500);
  assert.deepEqual(rt.dispatch({ type: "skip" }), { ok: true });
  assert.deepEqual(log, [
    "say player Hallo. 1500", "player:talk", "end player", "+danach", "say player Noch was. 1500",
  ], "talk bleibt, weil gleich der nächste Text kommt");
  assert.equal(rt.state.speaking.get(PLAYER), 1500, "der nächste Text bekommt seine volle Dauer");
  rt.dispatch({ type: "skip" });
  assert.equal(rt.busy, false);
  assert.equal(rt.state.speech, undefined);
  assert.deepEqual(log.slice(5), ["end player", "player:idle"]);
  rt.tick(5000);
  assert.deepEqual(log.slice(7), [], "nach skip kein zweites Ende");
});

test("FA-E-18: skip überspringt nur Sprechtext, kein wait und kein Sprechen über speak", () => {
  const { rt, log } = setup();
  rt.speak(PLAYER, 1000);
  rt.runEffects([{ type: "wait", ms: 500 }, set("danach")]);
  rt.dispatch({ type: "skip" });
  assert.equal(rt.busy, true);
  assert.equal(actorActivity(rt.state, PLAYER), "talk");
  assert.deepEqual(log, ["player:talk"]);
});

test("FA-E-18: Sprecher gibt es nicht oder ist nicht im Raum: effect.speaker-missing, die Liste läuft weiter", () => {
  const { rt, log } = setup();
  const messages = [];
  rt.events.on("error", (e) => messages.push(e.message));
  rt.runEffects([say("Hallo?", "geist"), say("Hallo?", "figur-x"), say("Hallo?", "figur-c"), set("danach")]);
  assert.deepEqual(log, ["effect.speaker-missing", "effect.speaker-missing", "effect.speaker-missing", "+danach"]);
  assert.match(messages[0], /„geist“ gibt es nicht/);
  assert.match(messages[1], /„figur-x“ ist nicht im Raum „r“/);
  assert.equal(rt.busy, false);

  rt.setFlag("kiste-offen");
  rt.runEffects([say("Jetzt schon.", "figur-c")]);
  assert.equal(rt.state.speech?.actor, "figur-figur-c", "nach visibleIf sichtbar, also im Raum");
  assert.equal(rt.state.speech?.textColor, "#00ff00");
});

test("FA-E-18: die Spielfigur spricht auch, wenn speaker ihre Figur-ID nennt", () => {
  const { rt, log } = setup();
  rt.runEffects([say("Ich.", "figur-a")]);
  assert.deepEqual(log, ["say player Ich. 1500", "player:talk"]);
});

test("FA-E-18: Punkt für die Textblase liegt über dem Kopf: Fußpunkt minus Höhe mal Tiefenskalierung", () => {
  const { rt } = setup();
  const c = content();
  assert.deepEqual(speechPoint(c, rt.state, { actor: PLAYER, character: "figur-a" }), [300, 1060 - 300]);
  assert.deepEqual(speechPoint(c, rt.state, { actor: "figur-figur-b", character: "figur-b" }), [1400, 700 - 320 * 0.5]);
  rt.dispatch({ type: "walkTo", point: [1000, 880] });
  rt.tick(100_000);
  const [x, y] = speechPoint(c, rt.state, { actor: PLAYER, character: "figur-a" });
  assert.ok(Math.abs(x - 1000) < 1e-9 && Math.abs(y - (880 - 300 * 0.75)) < 1e-9, `folgt der Spielfigur: ${x}, ${y}`);
  assert.equal(speechPoint(c, rt.state, { actor: "figur-figur-q", character: "figur-q" }), undefined);
});
