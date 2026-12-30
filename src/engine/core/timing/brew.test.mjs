// Brauen in der Laufzeit (FA-E-66). Die Rechnung selbst prüft heat.test.mjs, die ruhige Fassung brewCalm.test.mjs.
import assert from "node:assert/strict";
import test from "node:test";
import { brew, ITEMS, pot, ROUNDS, SWAY } from "./testBrewing.mjs";
import { beat, call, lists, OPEN, say, set, start, wait } from "./testTiming.mjs";

const ALL = ["round.1", "round.2", "round.3", "round.4", "solved"];
/** Macht einen Fehler: die Kugel vor ihrer Runde */
const wrong = (g) => { g.wait(() => g.heat().ready); assert.equal(g.drop("kugel"), true); };

test("FA-E-66: Im Bereich wird eine Zutat angenommen, außerhalb zählt sie als 1 Fehler, nach der letzten läuft „geschafft“ genau einmal", () => {
  const g = pot(brew({}, [lists(1), lists(2), lists(3), lists(4)]));
  g.win();
  g.flame(0);
  g.wait(() => g.heat().heat < 0.2);
  assert.deepEqual([g.heat().ready, g.heat().fits], [true, false]);
  g.drop("leim");
  assert.deepEqual([g.sound.join(), g.open().faults, g.open().round], ["solved,miss leim", 1, 1]);
  g.finish();
  assert.deepEqual(g.sound, ["solved", "miss leim", "hit leim", "solved", "hit salbe", "solved", "hit kugel", "solved"]);
  assert.deepEqual([g.count("fertig"), g.count("danach"), g.count("ueber"), g.flags(), g.held()], [1, 1, 0, ALL, ITEMS]);
  g.run(OPEN);
  assert.deepEqual([g.open(), g.count("fertig")], [undefined, 1]);
});

test("FA-E-66: Genau auf der Grenze des Bereichs passt es, knapp daneben nicht", () => {
  const g = pot();
  g.win();
  g.wait(() => g.heat().ready);
  const { heat } = g.heat();
  for (const [from, to, verdict] of [[heat, heat + 0.1, "hit"], [heat - 0.1, heat, "hit"], [heat + 0.001, heat + 0.1, "miss"], [heat - 0.1, heat - 0.001, "miss"]]) {
    const other = pot(brew({ calm: { flames: [heat - 0.05, heat + 0.05, 0.6, 0.9], tauMs: 350 } }, [{}, { from, to }]));
    other.win();
    other.wait(() => other.heat().ready);
    assert.equal(other.heat().heat, heat);
    other.drop("leim");
    assert.equal(other.sound.at(-1), `${verdict} leim`);
  }
});

test("FA-E-66: Über der Höchsthitze kocht es in jeder Runde über, auch während eine Zutat zieht, und alles beginnt mit allen Zutaten von vorn", () => {
  for (let round = 0; round < 5; round++) {
    const g = pot(brew({}, [lists(1), lists(2), lists(3), lists(4)]));
    for (let i = 0; i < Math.min(round, 3); i++) g.win();
    if (round === 4) { g.finish(); continue; }
    if (round === 1) { g.ready(); g.drop("leim"); assert.equal(g.heat().pulls.item, "leim"); }
    g.burn();
    assert.deepEqual([g.sound.at(-1), g.count("ueber"), g.count(`ueber${round + 1}`), g.count("fertig")], ["boiled", 1, 1, 0], `Runde ${round + 1}`);
    assert.deepEqual([g.open().round, g.open().phase, g.heat().heat < 0.12, g.heat().flame, g.heat().pulls, g.heat().used, g.flags(), g.held()], [0, "play", true, 1, undefined, [], ["boiled.1"], ITEMS]);
    g.finish();
    assert.deepEqual([g.count("fertig"), g.flags()], [1, ["boiled.1", ...ALL]]);
  }
});

test("FA-E-66: Kocht es über, während eine Zutat zieht, zieht in der Liste nichts mehr, und der Kessel nimmt nichts an", () => {
  const g = pot(brew({ boiled: [wait(500)] }));
  g.win();
  g.ready();
  g.drop("leim");
  g.burn();
  assert.deepEqual([g.open().phase, g.heat().pulls, g.heat().ready, g.heat().used, g.drop("leim"), g.sound.at(-1)], ["boiled", undefined, false, [], true, "boiled"]);
});

test("FA-E-66: Mit restart round beginnt nach dem Überkochen nur die Runde neu, der Topf ist wieder lauwarm", () => {
  const g = pot(brew({ restart: "round" }));
  g.win();
  g.win();
  g.burn();
  assert.deepEqual([g.open().round, g.heat().heat < 0.12, g.heat().used, g.flags()], [2, true, ["leim"], ["boiled.1", "round.1", "round.2"]]);
});

test("FA-E-66: Gleiche Befehle ergeben bei 8, 33 und 50 ms je Bild gleiche Wertungen und gleiche Hitze, auch wenn die Flamme schwankt", () => {
  const steps = [[2000, "flame", { to: 2 }], [5500, "flame", { to: 1 }], [11_000, "drop", { item: "kugel" }], [13_000, "drop", { item: "leim" }], [14_000, "flame", { to: 2 }], [26_000, "drop", { item: "salbe" }], [30_000, "flame", { to: 1 }], [42_000, "flame", { to: 3 }],
    // Kurz nach dem Überkochen fällt am meisten auf, wenn dabei Zeit verloren geht.
    ...Array.from({ length: 12 }, (_, i) => [43_000 + i * 1000, "recueTiming"])];
  const play = (frame) => {
    const g = pot(brew({ sway: SWAY, foam: 9 }, [{ solved: [wait(470)] }, { from: 0.16, to: 0.8 }, { from: 0.16, to: 0.8 }])), heats = [];
    let now = 0;
    const until = (at) => { for (; now < at; now += Math.min(frame, at - now)) g.rt.tick(Math.min(frame, at - now)); };
    for (const [at, type, extra] of steps) { until(at); heats.push(g.heat().heat); g.send(type, extra); }
    until(60_000);
    return { heats: [...heats, g.heat().heat], sound: g.sound };
  };
  const [a, b, c] = [8, 33, 50].map(play);
  assert.deepEqual([b.sound, c.sound], [a.sound, a.sound]);
  assert.ok(["miss kugel", "hit leim", "hit salbe", "boiled"].every((s) => a.sound.includes(s)), a.sound.join());
  a.heats.forEach((h, i) => { for (const { heats } of [b, c]) assert.ok(Math.abs(h - heats[i]) < 1e-3, `${i}: ${h} ${heats[i]}`); });
});

test("FA-E-66: Fehler bleiben über Runden und Zurücktreten stehen, beim dritten kocht es über und sie sind weg", () => {
  const g = pot();
  g.win();
  wrong(g);
  g.win();
  assert.deepEqual([g.open().round, g.open().faults, g.flags()], [2, 1, ["fault.1", "round.1", "round.2"]]);
  wrong(g);
  assert.equal(g.send("leaveTiming"), true);
  assert.deepEqual([g.open(), g.count("danach"), g.flags()], [undefined, 1, ["fault.1", "fault.2", "round.1", "round.2"]]);
  g.enter();
  assert.deepEqual([g.open().round, g.open().faults], [2, 2]);
  wrong(g);
  assert.deepEqual([g.sound.at(-1), g.open().round, g.open().faults, g.flags()], ["boiled kugel", 0, 0, ["boiled.1"]]);
  const end = pot();
  end.win();
  wrong(end);
  end.finish();
  assert.deepEqual(end.flags(), ALL, "Am Ende stehen dieselben Flags wie ohne Fehler");
});

test("FA-E-66: Nach einem Fehler nimmt der Kessel eine Weile nichts an, ohne weiteren Fehler", () => {
  const g = pot();
  g.win();
  wrong(g);
  g.rest(850);
  assert.deepEqual([g.heat().ready, g.drop("kugel"), g.open().faults], [false, true, 1]);
  g.rest(50);
  assert.deepEqual([g.heat().ready, g.drop("kugel"), g.open().faults], [true, true, 2]);
});

test("FA-E-66: Zurücktreten, während etwas zieht: Runde offen, Zutat im Beutel, Kessel lauwarm, Geschafftes bleibt", () => {
  const g = pot();
  g.win();
  g.win();
  g.ready();
  g.drop("salbe");
  g.rest(500);
  assert.deepEqual([g.heat().pulls.item, g.heat().pulls.left < 1, g.heat().ready, g.heat().used], ["salbe", true, false, ["leim", "salbe"]]);
  g.send("leaveTiming");
  assert.deepEqual([g.open(), g.flags(), g.held(), g.count("fertig"), g.count("danach")], [undefined, ["round.1", "round.2"], ITEMS, 0, 1]);
  g.enter();
  assert.deepEqual([g.open().round, g.heat().heat, g.heat().flame, g.heat().pulls, g.heat().used], [2, 0.1, 1, undefined, ["leim"]]);
  g.finish();
  assert.equal(g.count("fertig"), 1);
});

test("FA-E-66: Eine Zutat zieht nur im Bereich und wartet sonst, das Feuer zählt nur am Stück", () => {
  const g = pot();
  g.wait(() => g.heat().fits);
  g.rest(1000);
  g.flame(0);
  g.wait(() => !g.heat().fits);
  g.flame(2);
  g.wait(() => g.heat().fits);
  g.rest(1400);
  assert.equal(g.open().round, 0, "1,0 s und 1,4 s sind nicht 1,5 s am Stück");
  g.rest(150);
  assert.equal(g.open().round, 1);
  g.ready();
  g.drop("leim");
  g.flame(0);
  g.wait(() => !g.heat().fits);
  const { left } = g.heat().pulls;
  g.rest(5000);
  assert.deepEqual([g.heat().pulls.left, g.open().round], [left, 1]);
});

test("FA-E-66: cools nimmt sofort Hitze, load gilt bis zur nächsten angenommenen Zutat", () => {
  const g = pot();
  g.win();
  g.ready();
  const { heat } = g.heat();
  g.drop("leim");
  assert.ok(Math.abs(g.heat().heat - (heat - 0.1)) < 1e-9);
  g.flame(2);
  g.wait(() => g.open().round === 2);
  g.rest(60_000);
  assert.ok(Math.abs(g.heat().heat - 0.3) < 1e-3, "Stufe 0,6 minus Last 0,3, auch in der nächsten Runde");
  g.drop("salbe");
  g.flame(1);
  g.rest(1000);
  const next = g.heat().heat;
  g.rest(60_000);
  assert.ok(g.heat().heat > next && Math.abs(g.heat().heat - 0.4) < 1e-3, "Stufe 0,3 und Last −0,1");
});

test("FA-E-66: early kostet nichts und setzt Hitze und Runde nicht zurück, ohne early kostet die falsche Reihenfolge einen Fehler", () => {
  const tray = [{ item: "kugel", early: [say("Zuletzt."), set("zu-frueh")] }, { item: "leim" }, { item: "salbe" }], g = pot(brew({ tray }));
  assert.deepEqual([g.drop("kugel"), g.count("say"), g.open().faults, g.heat().ready], [true, 0, 0, false], "Beim Feuer wirkt keine Zutat");
  g.win();
  g.wait(() => g.heat().ready);
  const { run, at } = g.open(), { heat } = g.heat();
  g.drop("kugel");
  assert.deepEqual([g.open().phase, g.heat().ready], ["before", false]);
  g.rt.tick(20);
  g.send("skip");
  assert.deepEqual([g.open().phase, g.open().run, g.at(), g.heat().heat, g.open().faults, g.count("zu-frueh"), g.sound], ["play", run, at, heat, 0, 1, ["solved"]]);
  g.drop("salbe");
  assert.deepEqual([g.sound.at(-1), g.open().faults], ["miss salbe", 1]);
  g.finish();
  assert.equal(g.count("fertig"), 1, "In ihrer eigenen Runde passt sie");
});

test("FA-E-66: Was schon drin ist, noch einmal hineinzugeben bewirkt nichts", () => {
  const g = pot();
  g.win();
  g.win();
  g.ready();
  assert.deepEqual([g.drop("leim"), g.open().faults, g.sound.at(-1)], [true, 0, "solved"]);
});

test("FA-E-66: Gilt leave nach solved, schließt das Spiel, die Liste dahinter läuft, und danach geht es bei der nächsten Runde weiter", () => {
  const leave = { not: { flag: "bleibt" } }, def = (solved) => brew({}, [{}, { leave, solved }]);
  const g = pot(def([set("gut2")]));
  g.win();
  g.win();
  assert.deepEqual([g.open(), g.log.slice(-4), g.count("fertig"), g.flags()], [undefined, ["solved", "gut2", "timingClosed", "danach"], 0, ["round.1", "round.2"]]);
  g.enter();
  assert.deepEqual([g.open().round, g.heat().heat], [2, 0.1]);
  g.finish();
  assert.deepEqual([g.count("fertig"), g.flags()], [1, ALL]);
  // Erst nach der Liste wird gefragt: Was sie setzt, zählt schon.
  const stays = pot(def([set("bleibt")]));
  stays.win();
  stays.win();
  assert.deepEqual([stays.open()?.round, stays.count("danach")], [2, 0]);
});

test("FA-E-66: before kommt bei jedem Beginn wieder, bei Takt und Rufen weiter nur einmal", () => {
  const again = { before: [{ type: "clearFlag", flag: "vor1" }, set("vor1")] }, g = pot(brew({}, [again]));
  g.burn();
  assert.equal(g.count("vor1"), 2);
  for (const make of [beat, call]) { const other = start(make({}, [again])); other.boil(); assert.equal(other.count("vor1"), 1); }
});

test("FA-E-66: Jede wahre Bedingung aus harder verengt den Bereich, das zweite Überkochen macht leichter, auch nach neuem Öffnen", () => {
  const harder = { by: 0.02, when: [{ flag: "a" }, { flag: "b" }] }, width = (g) => { const { from, to } = g.heat().band; return Math.round((to - from) * 1000); };
  assert.deepEqual([[], ["a"], ["a", "b"]].map((flags) => width(pot(brew({ harder }), { flags }))), [220, 180, 140]);
  const g = pot();
  g.burn();
  assert.deepEqual([g.open().easy, width(g)], [false, 220]);
  g.burn();
  assert.deepEqual([g.open().easy, width(g)], [true, 320]);
  g.send("leaveTiming");
  g.enter();
  assert.deepEqual([g.open().easy, width(g)], [true, 320]);
});

test("FA-E-66: Die Flamme schwankt nur, solange die Bedingung gilt, und auch dann gelingt es", () => {
  const wild = pot(brew({ sway: SWAY })), still = pot(brew({ sway: SWAY }), { flags: ["hilfe"] }), most = (g) => { let top = 0; for (let i = 0; i < 100; i++) { g.rt.tick(50); top = Math.max(top, Math.abs(g.heat().sway)); } return top; };
  assert.deepEqual([most(wild) > 0.2, most(still)], [true, 0]);
  wild.finish();
  assert.equal(wild.count("fertig"), 1);
});

test("FA-E-66: Endlose Zeit, recueTiming und eine laufende Liste ändern an Hitze und Runde nichts", () => {
  const g = pot(brew({}, [{ before: [wait(400)] }]));
  g.rt.tick(200);
  assert.deepEqual([g.heat().heat, g.flame(3), g.heat().flame, g.send("leaveTiming"), g.open().phase], [0.1, true, 1, true, "before"], "Vor dem Spielen wirkt kein Befehl");
  g.rest(1200);
  const { run, at } = g.open(), { heat } = g.heat(), same = () => assert.deepEqual([g.open().run, g.at(), g.heat().heat, g.open().phase], [run, at, heat, "play"]);
  g.rt.tick(Infinity);
  same();
  assert.equal(g.send("recueTiming"), true);
  same();
});

test("FA-E-66: Befehle ohne offenes Spiel, der falschen Art oder mit unbekannter Stufe oder Zutat ändern nichts", () => {
  const g = pot(brew(), { items: ["leim"] }), other = start(beat()), none = pot(brew(), { open: false });
  g.win();
  assert.deepEqual([none.flame(1), none.drop("leim"), none.send("leaveTiming")], Array(3).fill("command.timing-closed"));
  assert.deepEqual([other.send("flame", { to: 1 }), other.send("drop", { item: "leim" }), other.send("leaveTiming")], Array(3).fill("timing.kind-mismatch"));
  assert.deepEqual([g.send("hit", { after: 0 }), g.send("call", { call: "halt", after: 0 })], Array(2).fill("timing.kind-mismatch"));
  assert.deepEqual([g.flame(4), g.flame(-1), g.drop("trank"), g.drop("salbe")], ["timing.flame-unknown", "command.invalid", "timing.item-unknown", "item.not-in-inventory"]);
  assert.deepEqual([g.open().faults, g.open().round, other.open().phase], [0, 1, "play"]);
});

test("FA-E-66: Wechselt neuer Inhalt mitten im Spiel die Art, geht es mit der nächsten Runde in der neuen weiter", () => {
  let files;
  const g = pot(brew(), { edit: (f) => { files = f; } });
  files["content/timings/spiel.json"] = beat({}, ROUNDS.map(() => ({})));
  files["content/dialogs/ruhig.json"].nodes.k4.options = [{ id: "weiter", text: "Weiter", end: true }];
  g.rt.replaceContent(g.load());
  g.win();
  assert.deepEqual([g.open().kind, g.open().round, g.open().heat], ["beat", 1, undefined]);
  files["content/timings/spiel.json"] = brew();
  g.rt.replaceContent(g.load());
  while (g.open().round === 1) { const { at, beat: b } = g.open(), next = b.beats.find((x) => x.counts && x.at > at); if (next) g.hit(next.at); else g.rt.tick(50); }
  assert.deepEqual([g.open().kind, g.open().round, g.heat().heat], ["heat", 2, 0.1]);
  // Die Regeln der Art wechseln mit: Beim Takt schließt die ruhige Fassung.
  g.ready();
  g.drop("salbe");
  files["content/timings/spiel.json"] = beat({}, ROUNDS.map(() => ({})));
  g.rt.replaceContent(g.load());
  g.wait(() => g.open().round === 3);
  assert.deepEqual([g.send("calmTiming"), g.open(), g.rt.state.dialog.node], [true, undefined, "k4"]);
});
