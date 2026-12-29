// Aussehen eines Zeitspiels am Kessel (FA-E-63, FA-E-64) im erfundenen Raum: Schaum, Pause und was danach übrig bleibt.
import assert from "node:assert/strict";
import test from "node:test";
import { kitchen, ROUND, sizeOf } from "../../testKitchen.ts";
import { openBeat, openCall } from "../../testTiming.ts";

test("FA-E-63: Der Schaum steigt mit jedem Fehler bis zur Grenze des Spiels, beim Überkochen ganz und sinkt dann", () => {
  const k = kitchen(), after = (now: Parameters<typeof openBeat>[1], sec = 1) => { k.src.open = openBeat(ROUND, now); k.wait(sec); return sizeOf(k); };
  assert.deepEqual(after({}), [0, 0]);
  const sizes = [1, 2, 3].map((faults) => after({ faults }));
  k.src.judge({ timing: "takt", round: 0, verdict: "boiled" });
  sizes.push(after({ faults: 4, phase: "boiled" }, 1.6));
  for (const [n, [top, area]] of sizes.entries()) if (n) assert.ok(top > sizes[n - 1]![0] + 0.01 && area > sizes[n - 1]![1] * 1.02, `Stufe ${n + 1}: ${JSON.stringify(sizes)}`);
  assert.deepEqual(after({ phase: "boiled" }, 3), [0, 0], "zu den Sätzen danach ist er wieder unten");
  const strict = kitchen({ takt: { foam: 2 }, ruf: { foam: 3 } });
  strict.src.open = openBeat(ROUND, { faults: 1 }); strict.wait(1);
  const [half] = sizeOf(strict);
  assert.ok(Math.abs(half - sizes[1]![0]) < 1e-6, "ein Fehler von zweien steht so hoch wie zwei von vieren");
});

test("FA-E-63, FA-E-64: Es kocht auch dann sichtbar über, wenn danach keine Liste läuft", () => {
  for (const again of [openBeat(ROUND, { run: 2 }), openCall({ run: 2 })]) {
    const k = kitchen(), { timing } = again;
    k.src.open = { ...again, run: 1, faults: 2 }; k.wait(1);
    const [before] = sizeOf(k);
    k.src.judge({ timing, round: 0, verdict: "boiled" }); k.src.open = again; k.wait(1.6);
    assert.ok(sizeOf(k)[0] > before + 0.05, `${timing}: ${sizeOf(k)[0]} statt über ${before} m`);
    k.wait(2.5);
    assert.deepEqual(sizeOf(k), [0, 0]);
  }
});

/** Alles, was man vom Spiel sieht: Kamera, Schaum, beide Löffel, Sud und Ringe */
function pictureOf(k: ReturnType<typeof kitchen>): string {
  const { fov, position } = k.pause(1), group = k.pot.getObjectByName("zeitspiel-kessel")!;
  return JSON.stringify([fov, position, sizeOf(k), ...group.children.map((o) => [o.visible, o.position, o.quaternion, o.scale, o.userData.glow])]);
}

test("FA-E-63, FA-E-64: In der Pause steht alles still, danach geht es an derselben Stelle weiter", () => {
  const wrong = { act: "schief", wrong: true, shownAt: 0 };
  const cases: [ReturnType<typeof openBeat>, "hit" | "boiled", number][] = [[openBeat(ROUND, { at: 2000, faults: 2 }), "hit", 0.2], [openBeat(ROUND, { phase: "boiled" }), "boiled", 0.6], [openCall({ call: wrong }), "boiled", 0.6]];
  for (const [open, verdict, sec] of cases) {
    const [k, through] = [kitchen(), kitchen()], what = `${open.timing} ${verdict}`;
    for (const each of [k, through]) { each.src.open = open; each.step(); each.src.judge({ timing: open.timing, round: 0, verdict, beat: 1 }); each.wait(sec); }
    const before = pictureOf(k);
    k.pause();
    assert.equal(pictureOf(k), before, what);
    for (const each of [k, through]) each.wait(1);
    assert.notEqual(pictureOf(k), before, what);
    assert.equal(pictureOf(k), pictureOf(through), `${what}: wie ohne Pause`);
  }
});

test("FA-E-63: Der Schaum des Raums steht nach dem Spiel wieder so da wie davor, auch ohne Antrieb", () => {
  for (const shown of [true, false]) for (const end of ["zu", "abgebaut"]) {
    const k = kitchen(), froth = k.nodes.get("part:haube")!;
    froth.visible = shown;
    k.src.open = openBeat(ROUND, { faults: 1 }); k.wait(0.5);
    assert.equal(froth.visible, false);
    if (end === "zu") { k.src.open = undefined; k.step(); } else k.made!.dispose();
    assert.equal(froth.visible, shown, end);
  }
});
