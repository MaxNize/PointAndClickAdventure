import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, PointLight } from "three/webgpu";
import { setup } from "./testRoom.ts";

test("FA-E-36: Funken und Blitz kommen genau im Bild des Aufschlags (phaseHit)", () => {
  const s = setup("werkstatt", "sparks", ["werkstatt.presse-repariert"]);
  let shots = 0, last = 0;
  for (let i = 0; i < 60 * 12; i++) {
    s.step(1 / 60);
    const now = s.hits.filter((h) => h.key === "emitters.funken").length, light = s.flash()!.intensity;
    if (now > shots) { assert.ok(s.alive() > 10 && light > last && light > 1, `Schlag ${now} bei ${s.time}: ${s.alive()} Funken, Licht ${light}`); shots = now; }
    else assert.ok(light <= last + 1e-9 || s.time % 1.6 < 0.5, `Licht steigt ohne Schlag bei ${s.time}`);
    last = light;
  }
  assert.equal(shots, 8); // 0,448 s und dann alle 1,6 s
});

test("FA-E-36: verkantete Presse funkt nicht", () => {
  const s = setup("werkstatt", "sparks", []);
  for (let i = 0; i < 240; i++) { s.step(1 / 60); assert.equal(s.alive(), 0); assert.equal(s.flash()!.intensity, 0); }
});

test("FA-E-36: kein Dampf im Stillstand, er läuft an und versiegt", () => {
  const s = setup("maschinenraum", "steam", []);
  for (let i = 0; i < 120; i++) { s.step(1 / 60); assert.equal(s.alive(), 0); }
  s.set(["maschinenraum.laeuft"]);
  s.step(0.2);
  const early = s.alive();
  s.step(3);
  const full = s.alive();
  assert.ok(full > 80 && early < full / 5, `${early} am Anfang, ${full} im Lauf`);
  s.set([]);
  for (let i = 0; i < 230; i++) s.step(1 / 60);
  assert.equal(s.alive(), 0);
});

test("FA-E-36: unsichtbarer Raum rechnet nicht, bei der Rückkehr steht der Dampf schon", () => {
  const s = setup("maschinenraum", "steam", ["maschinenraum.laeuft"]);
  s.step(1);
  const before = s.alive();
  assert.ok(before > 80, `Dampf beim Eintreten: ${before}`);
  s.group.visible = false;
  assert.equal(s.step(20), false);
  assert.equal(s.alive(), 0);
  s.group.visible = true;
  assert.equal(s.step(1 / 60), true);
  assert.ok(Math.abs(s.alive() - before) < before * 0.4, `${s.alive()} statt etwa ${before}`);
});

test("FA-E-36: tauscht jemand die Lichter aus, sind die Blitze danach wieder dabei", () => {
  const s = setup("werkstatt", "sparks", ["werkstatt.presse-repariert"]);
  const sun = new PointLight();
  s.stage.setLights("werkstatt", [sun]);
  s.step(1 / 60);
  assert.deepEqual(s.stage.lights("werkstatt").map((l) => l === sun || l.name), [true, "blitz"]);
  assert.equal(s.stage.lights("shared").filter((l) => l.name === "blitz").length, 1);
});

test("FA-E-36: Tropfen zerspringt auf der Fläche darunter, nicht an dem Teil, an dem er hängt", () => {
  const s = setup("foyer", "drip", [], (group) => {
    const add = (y: number) => { const m = new Mesh(new BoxGeometry(4, 0.02, 4)); m.position.set(6, y - 0.01, 5.3); group.add(m); return m; };
    add(0.7).visible = false; // ausgeblendetes Teil dazwischen
    add(0.92); // Schalenrand dicht unter dem Knoten (0,955 m)
    add(0.425);
  });
  let landed = 0;
  for (let i = 0; i < 240; i++) {
    s.step(1 / 60);
    s.effects.root.traverse((o) => {
      const leg = (o as Mesh).geometry?.getAttribute("aLeg"), motion = (o as Mesh).geometry?.getAttribute("aMotion");
      // Ringe stehen still und sind groß.
      if (leg && motion) for (let k = 0; k < leg.count; k++) if (motion.getW(k) > 0.1) { landed++; assert.ok(Math.abs(leg.getY(k) - 0.425) < 1e-3, `Ring auf ${leg.getY(k)} m`); }
    });
  }
  assert.ok(landed > 0);
});

test("FA-E-36: am Brunnen spritzt es, solange der Strahl läuft", () => {
  const s = setup("foyer", "water", []);
  for (let i = 0; i < 60; i++) s.step(1 / 60);
  assert.ok(s.alive() > 20, `${s.alive()} Tropfen`);
});

test("FA-E-63: Was ein Zeitspiel dünner stellt, dampft wirklich weniger und danach wieder wie vorher", () => {
  const s = setup("maschinenraum", "steam", ["maschinenraum.laeuft"]), { drives, world } = s.room, run = () => { for (let i = 0; i < 300; i++) s.step(1 / 60); return s.alive(); };
  const full = run(), names = Object.keys(world.emitters);
  for (const name of names) drives.thin.set(name, 0.35);
  const thin = run();
  assert.ok(thin > 0 && thin < full * 0.55, `${thin} statt ${full}`);
  drives.thin.clear();
  assert.ok(run() > full * 0.8);
});
