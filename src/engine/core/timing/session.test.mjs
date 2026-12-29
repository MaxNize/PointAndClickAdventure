// Ablauf der Zeitspiele in der Laufzeit (FA-E-63, FA-E-64). Die Wertung selbst prüfen beat.test.mjs und call.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { beat, call, lists, OPEN, say, set, start, wait } from "./testTiming.mjs";
import { FRAMES, randomFrom } from "./play.fixture.mjs";

test("FA-E-63: 299 ms daneben ist ein Treffer, 301 ms ein Fehler, Auslassung und Pause zählen je 1, beim 3. Fehler kocht es über, am Ende einmal geschafft", () => {
  const g = start(beat({}, [lists(1)]));
  assert.deepEqual([g.hit(5299), g.verdicts()], [true, "hit"]);
  g.hit(6301);
  assert.deepEqual([g.verdicts(), g.open().faults], ["hit miss", 1]);
  g.hit(8000);
  assert.deepEqual([g.verdicts(), g.open().faults], ["hit miss miss", 2]);
  g.until(9400);
  assert.equal(g.open().faults, 2);
  g.rt.tick(50);
  assert.deepEqual([g.verdicts(), g.count("ueber"), g.count("ueber1"), g.count("fertig")], ["hit miss miss boiled", 1, 1, 0]);
  g.win();
  assert.deepEqual([g.count("solved"), g.count("gut1"), g.count("fertig"), g.count("danach"), g.open()], [1, 1, 1, 1, undefined]);
  assert.deepEqual(g.flags(), ["boiled.1", "round.1", "solved"]);
  g.run(OPEN);
  assert.deepEqual([g.open(), g.count("fertig")], [undefined, 1], "Ein geschafftes öffnet nicht mehr");
});

test("FA-E-64: Ruf 2,9 s nach dem Fehler trifft, nach 3,1 s nicht, falscher und verpasster Ruf zählen je 1, beim 3. Fehler kocht es über", () => {
  const one = () => start(call({}, [lists(1)]));
  const good = one(), late = one(), g = one();
  good.shout(3150 + 2900);
  assert.deepEqual([good.verdicts(), good.count("fertig")], ["hit solved", 1]);
  late.shout(3150 + 3080);
  assert.equal(late.verdicts(), "miss");
  g.shout(3000);
  assert.equal(g.verdicts(), "", "Vor dem Fehler zählt kein Ruf");
  g.shout(3200, "halt");
  assert.equal(g.verdicts(), "miss");
  g.until(g.open().call.shownAt + 3000 + 101);
  assert.deepEqual([g.verdicts(), g.open().faults], ["miss miss", 2]);
  g.boil();
  assert.deepEqual([g.verdicts(), g.count("ueber1"), g.count("fertig")], ["miss miss boiled", 1, 0]);
});

test("FA-E-63: Gleiche Klicks ergeben bei jeder Bildfolge gleich viele Treffer und Fehler, gemessen mit after", () => {
  const clicks = [5290, 5700, 6000, 8720, 10280, 12050], random = randomFrom(3);
  const play = (frame) => {
    const g = start(beat({ foam: 9 }, [{}], 3)), todo = [...clicks];
    while (g.open()) {
      const dt = frame(random), { at } = g.open();
      while (todo.length && todo[0] < at + dt) g.send("hit", { after: Math.min(300, todo.shift() - at) });
      g.rt.tick(dt);
    }
    return [g.count("hit"), g.count("miss"), g.judged.filter((e) => e.verdict === "hit").map((e) => e.beat).join()];
  };
  const all = Object.values(FRAMES).map(play);
  assert.deepEqual(all, all.map(() => [4, 3, "2,3,4,5"]));
});

test("FA-E-64: Der Satz aus solved kommt nach dem richtigen Ruf und vor der nächsten Runde, bei falschem Ruf nie", () => {
  const spoken = (n) => ({ before: [set(`vor${n}`)], solved: [say(`Runde ${n}`), set(`gut${n}`)] });
  const g = start(call({}, [spoken(1), spoken(2), spoken(3)]));
  g.shout(3200, "halt");
  assert.equal(g.count("say"), 0);
  g.win();
  assert.deepEqual([g.open().phase, g.open().round, g.count("say"), g.count("gut1")], ["solved", 0, 1, 0]);
  const { at } = g.open();
  g.rt.tick(20);
  assert.equal(g.at(), at, "In einer Liste steht die Zeit der Runde");
  assert.deepEqual([g.send("call", { call: "halt", after: 0 }), g.open().faults], [true, 0], "und kein Ruf zählt");
  g.send("skip");
  assert.deepEqual([g.open().phase, g.open().round, g.open().at, g.log.slice(-4)], ["play", 1, 0, ["solved", "say", "gut1", "vor2"]]);
});

test("FA-E-63, FA-E-64: before läuft nur vor dem ersten Versuch, übrige Zeit der Liste geht in die Runde", () => {
  const g = start(beat({ boiled: [wait(500)] }, [{ before: [wait(200), set("vor1")] }]));
  assert.equal(g.open().phase, "before");
  g.rt.tick(250);
  assert.deepEqual([g.open().phase, g.at()], ["play", 50]);
  g.boil();
  assert.equal(g.open().phase, "boiled");
  g.rt.tick(520);
  assert.deepEqual([g.open().phase, g.at(), g.count("vor1")], ["play", 20, 1]);
});

test("FA-E-63, FA-E-64: Das zweite Überkochen macht leichter, auch in einer anderen Runde, und die Liste weiß es schon", () => {
  const boiled = [{ type: "if", cond: { flag: "timing.spiel.boiled.2" }, then: [set("zweimal")], else: [set("einmal")] }];
  for (const make of [beat, call]) {
    const g = start(make({ boiled }));
    g.boil();
    assert.deepEqual([g.open().easy, g.count("einmal"), g.count("zweimal"), g.open().faults], [false, 1, 0, 0]);
    g.win();
    g.boil();
    assert.deepEqual([g.open().round, g.open().easy, g.count("zweimal")], [1, true, 1]);
    if (make === beat) assert.deepEqual(g.open().beat.beats[0], { at: 2000, counts: false });
    g.boil();
    assert.deepEqual(g.flags(), ["boiled.1", "boiled.2", "round.1"], "Mehr zählt der Stand nicht");
    if (make === call) { g.shout(3150 + 5900); assert.equal(g.log.at(-2), "fertig"); }
  }
});

test("FA-E-63: Nach dem Überkochen beginnt mit restart round die Runde neu, mit all alles", () => {
  for (const [restart, round, flags] of [["round", 1, ["boiled.1", "round.1"]], ["all", 0, ["boiled.1"]]]) {
    const g = start(beat({ restart }, [lists(1), lists(2)]));
    g.win();
    g.boil();
    assert.deepEqual([g.open().round, g.flags(), g.count("vor1")], [round, flags, 1]);
    while (g.open()) g.win();
    assert.deepEqual([g.count("fertig"), g.flags()], [1, ["boiled.1", "round.1", "round.2", "solved"]]);
  }
});

test("FA-E-63: Eine geschaffte Runde leert den Schaum, run zählt jeden Beginn, der Schlag eines Treffers zählt das Zuhören mit", () => {
  const g = start(beat());
  g.hit(1000);
  g.hit(5000);
  g.hit(6000);
  assert.deepEqual([g.judged.map((e) => e.beat), g.judged[0]], [[0, 2, 3], { timing: "spiel", round: 0, verdict: "hit", beat: 0 }]);
  const { run } = g.open();
  assert.deepEqual([g.at(), g.open().beat.pass], [6000, 1.5]);
  g.hit(9000);
  g.until(12000);
  assert.deepEqual([g.open().round, g.open().faults, g.open().run], [1, 0, run + 1]);
});

test("FA-E-64: Vorspulen mit offenem Spiel hält an und endet, gelöst wird nichts", () => {
  const steps = [OPEN, set("nach-spiel")], edit = (files) => { files["content/cutscenes/szene.json"] = { schemaVersion: 1, id: "szene", steps }; };
  for (const make of [beat, call]) {
    const g = start(make({}, [{ before: [say("Hör zu."), wait(5000)] }]), { edit, open: false });
    g.run({ type: "startCutscene", cutscene: "szene" });
    g.send("skip");
    assert.deepEqual([g.open().phase, g.at(), g.verdicts(), g.count("nach-spiel")], ["play", 0, "", 0]);
    g.send("skip");
    g.win();
    assert.equal(g.count("nach-spiel"), 1);
  }
});

test("FA-E-63: Oben solved läuft bei geschlossenem Spiel, auch mit Gespräch und Raumwechsel", () => {
  const solved = [{ type: "startDialog", dialog: "ruhig" }, { type: "changeRoom", room: "nebenraum", spawn: "start" }];
  const g = start(beat({ solved }, [{}]), { edit: (files) => { solved[1].spawn = Object.keys(files["content/rooms/nebenraum/room.json"].spawns)[0]; } });
  g.win();
  assert.deepEqual([g.log.slice(-4), g.open()], [["solved", "timingClosed", "dialogOpened", "say"], undefined]);
  g.send("skip");
  g.send("choose", { option: "weiter" });
  assert.deepEqual([g.rt.state.room, g.count("danach")], ["nebenraum", 1]);
});

test("FA-E-63, FA-E-64: Befehle ohne offenes Spiel, der falschen Art oder mit unbekanntem Ruf ändern nichts", () => {
  const b = start(beat()), c = start(call()), none = start(beat(), { open: false });
  assert.equal(none.send("hit", { after: 0 }), "command.timing-closed");
  assert.equal(b.send("call", { call: "halt", after: 0 }), "timing.kind-mismatch");
  assert.equal(c.send("hit", { after: 0 }), "timing.kind-mismatch");
  assert.equal(c.send("call", { call: "lauter", after: 0 }), "timing.call-unknown");
  for (const after of [-251, 301, undefined]) assert.equal(b.send("hit", { after }), "command.invalid");
  assert.equal(b.send("walkTo", { point: [500, 900] }), "command.busy");
  assert.deepEqual([b.verdicts(), c.verdicts()], ["", ""]);
});

test("FA-E-63: Unbekanntes und zweites Zeitspiel melden ihren Fehler, die Liste läuft weiter", () => {
  const g = start(beat(), { open: false });
  g.run({ type: "startTiming", timing: "weg" }, set("weiter"));
  assert.deepEqual(g.log, ["effect.timing-missing", "weiter"]);
  const two = start(beat({}, [{ before: [OPEN] }]));
  assert.deepEqual([two.count("effect.timing-open"), two.open().phase], [1, "play"]);
});

test("FA-E-63: Neuer Inhalt gilt ab dem nächsten Versuch, ohne die Datei schließt das Spiel ungelöst, nach dem Spielende ebenso", () => {
  let files;
  const g = start(beat({}, [{}, {}]), { edit: (f) => { files = f; } });
  files["content/timings/spiel.json"] = beat({ foam: 1 }, [{}, { times: 1 }]);
  g.rt.replaceContent(g.load());
  g.hit(3990);
  g.hit(4400);
  assert.equal(g.open().faults, 1, "Die laufende Runde behält ihre Grenze");
  g.win();
  assert.equal(g.open().beat.beats.length, 4);
  delete files["content/timings/spiel.json"];
  g.rt.replaceContent(g.load());
  g.rt.tick(50);
  assert.deepEqual([g.open(), g.count("fertig"), g.count("danach"), g.flags()], [undefined, 0, 1, ["round.1"]]);
  const end = start(beat({}, [{ before: [wait(10), { type: "endGame" }] }]));
  end.rt.tick(50);
  assert.deepEqual([end.open(), end.count("timingClosed")], [undefined, 1]);
});

test("FA-E-63: Ein langes Bild kocht nur einmal über, der Rest seiner Fehler verfällt", () => {
  const g = start(beat({ foam: 2 }, [{}]));
  g.rt.tick(12000);
  assert.deepEqual([g.verdicts(), g.open().faults, g.flags()], ["miss boiled", 0, ["boiled.1"]]);
});

test("FA-E-63: Die Folgen laufen nur einmal, auch wenn startTiming noch einmal kommt", () => {
  const g = start(beat({ solved: [say("Geschafft.")] }, [{}]));
  g.win();
  g.send("skip");
  g.run(OPEN);
  assert.deepEqual([g.count("say"), g.rt.busy], [1, false]);
});

test("FA-E-63, FA-E-64: Jedes Überkochen kommt als Ereignis, auch wenn seine Effektlisten leer sind oder fehlen", () => {
  for (const make of [beat, call]) for (const restart of ["round", "all"]) {
    const g = start(make({ boiled: [], restart }, [{}]));
    for (let i = 0; i < 4; i++) g.boil();
    assert.deepEqual([g.verdicts(), g.open().phase], [Array(4).fill("miss miss boiled").join(" "), "play"]);
  }
});
