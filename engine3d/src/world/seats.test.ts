import assert from "node:assert/strict";
import { test } from "node:test";
import { Mesh, PointLight, type NodeMaterial } from "three/webgpu";
import { createSeats } from "./seats.ts";

test("FA-E-31: Ein Platz bleibt mit Materialien und Lampen für den nächsten Raum derselben Art stehen", () => {
  const seats = createSeats(), first = seats.take("a", "baked"), wood = first.library.get("holz-dunkel");
  first.setLights([new PointLight()]);
  assert.equal(seats.of("a"), first);
  seats.give("a");
  assert.equal(seats.of("a"), undefined);
  assert.notEqual(seats.take("graukasten", "free"), first, "andere Art, andere Programme");
  const next = seats.take("b", "baked");
  assert.deepEqual([next === first, next.library.get("holz-dunkel") === wood, next.lights.length, seats.count], [true, true, 1, 2]);
  assert.throws(() => seats.take("b", "baked"), /seats\.taken/);
  assert.throws(() => seats.give("a"), /seats\.empty/);
});

test("FA-E-31: Der Ersatzplatz entsteht einmal im Voraus und ist beim nächsten Raum dran", () => {
  const seats = createSeats();
  seats.take("a", "baked");
  const spare = seats.spare("baked");
  assert.deepEqual([seats.spare("baked") === spare, seats.count], [true, 2]);
  assert.equal(seats.take("b", "baked"), spare);
});

test("FA-E-31: Der Platz behält die Fassung zum Ausblenden, fremde Materialien vergisst er mit ihrem Raum", () => {
  const seat = createSeats().take("a", "free"), own = seat.library.get("eisen-matt"), foreign = own.clone() as NodeMaterial, mesh = new Mesh(undefined, foreign);
  assert.equal(seat.library.screened(own), seat.library.screened(own));
  assert.notEqual(seat.library.screened(foreign), seat.library.screened(foreign));
  seat.prepare(mesh);
  seat.prepare(new Mesh(undefined, own));
  seat.forget(mesh);
  const before = [foreign.version, own.version];
  seat.setLights([]);
  assert.deepEqual([foreign.version, own.version], [before[0], before[1]! + 1]);
});

test("FA-E-31: Geht ein Raum, vergisst der Platz auch fremdes Material, das nicht mehr in seiner Gruppe hängt", () => {
  const seats = createSeats(), seat = seats.take("a", "free"), own = seat.library.get("eisen-matt"), foreign = own.clone() as NodeMaterial;
  seat.prepare(new Mesh(undefined, own));
  seat.prepare(new Mesh(undefined, foreign));
  seats.give("a");
  const before = [foreign.version, own.version];
  seat.setLights([]);
  assert.deepEqual([foreign.version, own.version], [before[0], before[1]! + 1]);
});
