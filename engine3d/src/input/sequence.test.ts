// Kurzer Druck in den Szenen des Hauptspiels (FA-E-20, FA-E-41), mit echtem Kern und echter Regie, ohne Modelle: Kamera und Figuren
// folgen dort festen Zeiten. Der Druck blendet nur den Satz aus, sonst bliebe die Szene stehen oder jemand spränge.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { GAMES } from "../../tools/lib/games.mjs";
import { direct, HOF, playScenes, point, run, say } from "../features/director/scenes/testScenes.ts";
import { bindSpeech3D } from "../ui/bindSpeech3D.ts";
import { loadGame } from "../world/loadGame.ts";
import { playWorld } from "../world/testPassages.ts";
import { createDismissed } from "./dismissed.ts";
import { sequenceHold } from "./sequence.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), STEP = 1 / 30;
const flag = (name: string) => ({ type: "setFlag", flag: name }), into = (room: string, spawn: string) => ({ type: "changeRoom", room, spawn });
/** Was vorher geschah, damit jeder da ist, der spricht. Ein Raum, der seine Szene beim Betreten selbst beginnt, steht hier mit `into`. */
const BEFORE: Record<string, object[]> = {
  "ankunft": [into("zimmer", "start")],
  "korridor-ankunft": [flag("zimmer.betreten"), flag("zimmer.gutta-draussen"), into("zimmer", "von-korridor"), into("korridor", "von-zimmer")],
  "box-verstecken": [flag("zimmer.betreten"), flag("zimmer.gutta-draussen"), flag("tag.abend"), { type: "addItem", item: "box-der-mutter" }, into("zimmer", "von-korridor")],
  "korridor-abend": [flag("korridor.betreten"), flag("pruefung.begonnen"), flag("tag.abend"), into("pruefungssaal", "von-korridor"), into("korridor", "von-pruefungssaal")],
  "erster-schnitt": [flag("vorplatz.box"), { type: "startCutscene", cutscene: "erster-schnitt" }],
  "splitter": [flag("pruefung.begonnen"), flag("pruefung.bestanden"), into("pruefungssaal", "von-korridor"), { type: "walkTo", x: 1190, y: 660 }, { type: "face", facing: "right" }, { type: "startCutscene", cutscene: "splitter" }],
};
const SCENES = [...worlds].flatMap(([room, { scenes }]) => Object.entries(scenes).filter(([, s]) => s.on === "cutscene").map(([id]) => ({ id, room })));

function fakeBubble() {
  return { hidden: true, textContent: "", style: { setProperty() {} }, dataset: {}, parentElement: null, offsetWidth: 300, offsetHeight: 60, setAttribute() {}, removeAttribute() {} } as unknown as HTMLElement;
}

/** Kurzer Druck und Sprechblase dazu, wie in App3D.tsx */
function pressing<G extends ReturnType<typeof direct>>(t: TestContext, game: G) {
  const dismissed = createDismissed(), bubble = fakeBubble(), use = sequenceHold(game, dismissed);
  t.after(bindSpeech3D(bubble, game.host, { headAt: () => undefined, onFrame: () => () => {}, dismissed }));
  return { ...game, /** `false`: nichts bewirkt, der Hinweis erscheint */ press: use.press!, tap: () => { if (!use.owns()) return false; use.press!(); return use.tap!(); }, /** nach `press` */ lift: use.tap!, shown: () => (bubble.hidden ? undefined : bubble.textContent) };
}

function play(t: TestContext) {
  const game = pressing(t, direct(t, playWorld(t, { content, worlds, assets: new Map(), players: [content.game!.player] }))), { runtime, stage } = game, errors: string[] = [];
  runtime.events.on("error", (e) => errors.push(e.code));
  return { ...game, errors, places: () => [...stage.rooms.values()].flatMap((r) => ["player", ...(r.def.characters ?? []).map((c) => `figur-${c.character}`)].map((key) => game.actors.view(key, r.id)?.root.position.toArray() ?? [])) };
}

/** Spielt die Szene bis zum Ende, je Bild ihr Bild: Kamera und Orte aller Figuren */
function watch(t: TestContext, id: string, clicks: boolean) {
  const game = play(t), pictures: unknown[] = [], said: string[] = [];
  let from: number | undefined, sec: number | undefined, seen = 0;
  game.runtime.events.on("say", (e) => said.push(e.text));
  game.runtime.events.on("cutsceneStarted", (e) => { if (e.cutscene === id) from = game.host.clock; });
  game.runtime.events.on("cutsceneEnded", (e) => { if (e.cutscene === id) sec = Math.round(game.host.clock - from!) / 1000; });
  game.begin(...(BEFORE[id] ?? [{ type: "startCutscene", cutscene: id }]));
  game.travel.finish();
  for (let i = 0; i < 60 / STEP && sec === undefined; i++) {
    game.step(STEP);
    if (clicks) game.tap();
    if (game.shown()) seen++;
    pictures.push([game.pose(), game.places()]);
  }
  return { sec, said, seen, pictures, errors: game.errors };
}

for (const { id, room } of SCENES) test(`FA-E-41: „${id}“ (${room}): So schnell wie möglich geklickt dauert sie gleich lang, und Kamera und Figuren laufen Bild für Bild gleich`, (t) => {
  const whole = watch(t, id, false), clicked = watch(t, id, true), lines = content.cutscenes.get(id)!.steps.flatMap((s) => (s.type === "say" ? [s.text] : []));
  assert.ok(whole.sec !== undefined, "sie endet");
  assert.deepEqual([whole.said, whole.errors, clicked.errors], [lines, [], []], "jeder Satz fällt");
  assert.deepEqual([clicked.sec, clicked.said], [whole.sec, whole.said]);
  assert.deepEqual([whole.seen > 0, clicked.seen], [lines.length > 0, 0], "weggeklickt ist keine Blase mehr zu sehen");
  assert.deepEqual(clicked.pictures, whole.pictures);
});

test("FA-E-41: Mindestens drei Szenen des Hauptspiels sprechen, sonst prüfte der Vergleich nichts", () => {
  assert.ok(SCENES.filter(({ id }) => content.cutscenes.get(id)!.steps.some((s) => s.type === "say")).length >= 3);
});

const near = [{ path: [point(0, [6, 1.5, 6])] }], RUN = run("gruss"), BYE = { id: "weiter", text: "Weiter", end: true };
test("FA-E-41: Ein ausgeblendeter Satz kommt nicht wieder, ein gleichlautender nächster schon. Der zweite Druck zeigt den Hinweis", (t) => {
  const game = pressing(t, playScenes(t, { hof: { gruss: { on: "cutscene", shots: near } }, cutscenes: { gruss: [say("Halt!"), say("Halt!")] } }));
  game.begin(RUN); game.step();
  assert.deepEqual([game.shown(), game.tap(), game.shown(), game.tap()], ["Halt!", true, undefined, false]);
  game.host.hold("fahrt")(); game.wait(1);
  assert.deepEqual([game.shown(), game.runtime.state.speech?.text, game.runtime.state.speaking.size], [undefined, "Halt!", 1], "im Kern läuft er weiter, der Mund auch");
  game.wait(0.6);
  assert.deepEqual([game.shown(), game.tap(), game.shown()], ["Halt!", true, undefined]);
});

test("FA-E-41: Es zählt der Satz beim Drücken: Endet er vor dem Loslassen, bleibt der nächste stehen", (t) => {
  for (const hof of [undefined, { gruss: { on: "cutscene" as const, shots: near } }]) {
    const game = pressing(t, playScenes(t, { ...(hof && { hof }), cutscenes: { gruss: [say("Eins."), say("Zwei.")] } }));
    game.begin(RUN); game.step();
    game.press(); game.wait(1.6);
    assert.deepEqual([game.shown(), game.lift(), game.shown()], ["Zwei.", true, "Zwei."]);
    assert.deepEqual([game.tap(), game.shown()], [true, undefined], "der nächste Druck gilt ihm");
  }
});

test("FA-E-41: Im Gespräch einer solchen Szene blendet der Druck auch nur aus, die Auswahl kommt zu ihrer Zeit und lässt sich bedienen", (t) => {
  const game = pressing(t, playScenes(t, { hof: { gruss: { on: "cutscene", shots: near } }, cutscenes: { gruss: [{ type: "startDialog", dialog: "frage" }] }, dialogs: { frage: { sentences: 1, options: [BYE] } } })), { state } = game.runtime;
  game.begin(RUN); game.step();
  assert.deepEqual([game.tap(), game.shown(), state.dialog?.options.length], [true, undefined, 0]);
  game.wait(1.6);
  assert.deepEqual([state.dialog?.options.length, game.runtime.dispatch({ type: "choose", option: BYE.id }).ok, state.cutscenes], [1, true, []]);
});

test("FA-E-20: Ohne Szene endet der Satz beim kurzen Druck sofort, auch wenn der Raum für ein Gespräch mit demselben Namen eine hat", (t) => {
  for (const hof of [undefined, { gruss: { on: "dialog" as const, shots: near } }]) {
    const game = pressing(t, playScenes(t, { ...(hof && { hof }), cutscenes: { gruss: [say("Eins."), say("Zwei.")] }, dialogs: { gruss: { sentences: 1 } } }));
    assert.equal(game.stage.active.id, HOF);
    game.begin(RUN); game.step();
    assert.deepEqual([game.tap(), game.shown()], [true, "Zwei."]);
  }
});
