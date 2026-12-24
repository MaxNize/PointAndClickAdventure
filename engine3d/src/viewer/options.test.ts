import assert from "node:assert/strict";
import test from "node:test";
import { readViewer, withCell } from "./options.ts";

test("FA-E-38: Knotennamen mit Doppelpunkt, Achse und Zahl werden von hinten gelesen", () => {
  const o = readViewer("asset=probe&rot=pivot:handrad:z:-45,arm:x:3&move=pivot:stempel:y:-0.2&spin=pivot:rad:12&hide=part:a,part:b");
  assert.deepEqual(o.rotate, [{ node: "pivot:handrad", axis: "z", degrees: -45 }, { node: "arm", axis: "x", degrees: 3 }]);
  assert.deepEqual(o.move, [{ node: "pivot:stempel", axis: "y", meters: -0.2 }]);
  assert.deepEqual([o.spin, o.hide], [[{ node: "pivot:rad", rpm: 12 }], ["part:a", "part:b"]]);
});

test("FA-E-38: Tippfehler brechen ab", () => {
  for (const bad of ["veiw=vorn", "view=front", "light=sonne", "from=1,2", "rot=pivot:a:w:3", "channel=rot", "spin=a", "fluessigkeit=an"]) assert.throws(() => readViewer(bad), bad);
});

test("FA-E-38: Zelle im Kontaktblatt überschreibt nur, was sie nennt", () => {
  const o = readViewer(withCell("asset=probe&light=studio&hide=part:a", "hinten@pivot:handrad;wire=1&zoom=0.5"));
  assert.deepEqual([o.asset, o.view, o.focus, o.light, o.wire, o.zoom, o.hide], ["probe", "hinten", "pivot:handrad", "studio", true, 0.5, ["part:a"]]);
});

test("FA-E-38: Vitas Trank zeigt ohne Schalter den Stand des Spiels, je Zelle umstellbar", () => {
  assert.equal(readViewer("asset=vita").liquid, "neu");
  assert.equal(readViewer(withCell("asset=vita&clip=walk", "links@liquid;fluessigkeit=pendel")).liquid, "pendel");
});
