// Schattenbilder mit Pfaden, Licht und eigenem Aufbau je Bild (FA-E-79) ohne Browser: Daten, Prüfung, Aufbau, Zeichnung, Bewegung.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import type { ContentIndex } from "@engine/core/content/load.ts";
import type { Shadow } from "@engine/core/epilogs/epilog.ts";
import type { Epilog } from "@engine/core/schema/index.ts";
import { epilogLook, type EpilogLook } from "../../../world/epilogSchema.ts";
import { fromZod } from "../../../world/issues.ts";
import type { ComposedRoom } from "../../../world/room3d.ts";
import { stirAt } from "./breath.ts";
import { checkEpilogs } from "./check.ts";
import { drawMasks, drawOwn, drawPicture, sizeOf } from "./draw.ts";
import { cornersOn, spread } from "./ground.ts";
import { layoutOf, rises, swaying, type Want } from "./layout.ts";
import { pointsOn } from "./path.ts";
import { pen } from "./pen.fixture.ts";

const BOX = "M-0.2 0L0.2 0L0.2 1L-0.2 1Z", HOLE = `${BOX}M-0.1 0.4L0.1 0.4L0.1 0.6L-0.1 0.6Z`, points: [number, number][] = [[0, 0], [0.2, 0.5], [0, 1]];
const person = { shape: "mensch", height: 1.2, color: "#336699" };
const plain = { position: [0, 2, 0], size: [3, 2], camera: "wand", shapes: { mensch: points }, figures: { anna: person, bert: { ...person, color: "#996633" } } };
const light = { color: "#ffb066", at: [0, 0], size: [1.3, 0.8] };
const parse = (more: object): EpilogLook => epilogLook.parse({ ...plain, ...more });
const shadow = (figure: string, as: Shadow["as"], own = false): Shadow => ({ figure, as, own });

test("FA-E-79: Ein Eintrag ohne neue Felder bleibt, wie er war: gleiche Daten, gleiche Zeichnung, füllt ohne Löcher", () => {
  const look = parse({}), { width, height } = sizeOf(look), { c, log } = pen(width, height);
  assert.deepEqual(look, plain);
  drawPicture(c, look, { figures: [shadow("anna", "golden", true), shadow("bert", "outline"), shadow("bert", "filled")], picture: "a" }, true);
  // Aufgenommen mit der Fassung vor `light` und `pictures`. Dazugekommen ist nur, dass `fill` seine Regel nennt.
  assert.equal(createHash("sha1").update(log.join("\n").replaceAll("fill nonzero", "fill")).digest("hex"), "95a0364ca4024fa216d4db7ce2356052bbcab8a2");
});

test("FA-E-79: Ein Pfad ohne light sieht aus wie eine Punktliste, seine Löcher bleiben offen", () => {
  const look = parse({ shapes: { mensch: HOLE } }), { c, log } = pen(1260, 840);
  drawPicture(c, look, { figures: [shadow("anna", "filled")] }, false);
  assert.deepEqual([log.filter((l) => l.startsWith("moveTo")).length, log.includes("fill evenodd"), log.includes("stroke"), log.includes("fillStyle=#1d1916")], [2, true, true, true]);
});

test("FA-E-79: Passt ein Umriss weder als Punktliste noch als Pfad, sagt die Meldung, was erlaubt ist", () => {
  const said = (mensch: unknown) => { const raw = { ...plain, shapes: { mensch } }, { message, path } = fromZod(epilogLook.safeParse(raw).error!.issues[0]!, raw, "szenen.json"); return `${path} ${message}`; };
  assert.match(said(5), /^shapes\.mensch erwartet 3 bis 60 Punkte .* oder einen Pfad/);
  assert.match(said([[0, 0], [9, 1], [0, 1]]), /^shapes\.mensch\[1\]\[0\] erwartet höchstens 1.5/);
});

const def: Epilog = { schemaVersion: 1, id: "probe", pictures: { a: { figures: [{ figure: "anna", shades: [{ as: "filled" }] }, { figure: "bert", shades: [{ as: "outline" }] }] }, b: { figures: [{ figure: "bert", shades: [{ as: "filled" }] }] } }, steps: [{ picture: "a", text: "Text" }], after: [] };
const found = (more: object) => checkEpilogs({ room: { id: "raum", cameras: { wand: {} }, epilogs: { probe: parse(more) } }, origins: new Map() } as unknown as ComposedRoom, { epilogs: new Map([["probe", { def, file: "" }]]) } as Pick<ContentIndex, "epilogs">).map((i) => `${i.code} ${i.path}`);

test("FA-E-79: room3d.epilog-look nennt jede Stelle, an der Pfade, Licht und Bilder nicht passen", () => {
  const at = (path: string) => [`room3d.epilog-look epilogs.probe.${path}`], shapes = { mensch: points, bogen: BOX }, part = { shape: "bogen", at: [0, 0], height: 1 };
  assert.deepEqual(found({ light, shapes, pictures: { a: { set: [part], figures: { anna: { at: [-0.5, 0.1], flip: true } } } } }), []);
  assert.deepEqual(found({ light, pictures: { c: {} } }), at("pictures.c"));
  assert.deepEqual(found({ light, pictures: { b: { figures: { anna: {} } } } }), at("pictures.b.figures.anna"));
  assert.deepEqual(found({ light, pictures: { a: { set: [{ ...part, shape: "fehlt" }] } } }), at("pictures.a.set[0].shape"));
  assert.deepEqual(found({ light, pictures: { a: { figures: { bert: { shape: "fehlt" } } } } }), at("pictures.a.figures.bert.shape"));
  assert.deepEqual(found({ light, shapes }), at("shapes.bogen"));
  assert.deepEqual(found({ shapes: { ...shapes, bogen: points } }), [], "alte Einträge dürfen einen Umriss übrig haben");
  assert.deepEqual(found({ light, shapes, pictures: { a: { set: [{ ...part, at: [1.4, 0] }] } } }), at("pictures.a.set[0]"));
  assert.deepEqual(found({ light, pictures: { a: { figures: { anna: { height: 1.9 } } } } }), at("pictures.a.figures.anna"));
  assert.deepEqual(found({ pictures: { a: {} } }), at("pictures"));
  for (const bad of ["M0 0H1Z", "M0 0L0 1.2L0.1 0Z", `M0 0${"L0.5 0.5".repeat(750)}Z`]) assert.deepEqual(found({ light, shapes: { mensch: bad } }), at("shapes.mensch"), bad.slice(0, 20));
  assert.deepEqual(found({ light, shapes: { mensch: "M0 0C-0.4 -0.004 0.4 1.05 0 0.9L0.1 0Z" } }), [], "nur die Kurve zählt, nicht ihre Griffe");
});

test("FA-E-79: Ein Bild ändert Haltung, Ort und Kulisse, der Rest bleibt wie bei der Figur. at zählt in Metern ab Mitte und Standlinie", () => {
  const look = parse({ light, shapes: { mensch: points, bogen: BOX }, pictures: { a: { light: "#aabbcc", set: [{ shape: "bogen", at: [0.5, -0.1], height: 1 }], figures: { bert: { at: [-1, 0.2], soft: 0.02 } } } } }), figures = [shadow("anna", "filled"), shadow("bert", "filled")];
  const { set, figures: [anna, bert], light: color } = layoutOf(look, { figures, picture: "a" }), other = layoutOf(look, { figures, picture: "b" });
  assert.deepEqual([set, color], [[{ shape: "bogen", x: 0.5, y: -0.1, height: 1, soft: 0.04, flip: false }], "#aabbcc"]);
  assert.deepEqual([bert!.x, bert!.y, bert!.height, bert!.soft, anna!.y, anna!.soft], [-1, 0.2, 1.2, 0.02, 0, 0.005]);
  assert.deepEqual([other.set, other.light, other.figures[0]], [[], light.color, anna]);
  assert.ok(Math.max(...pointsOn(BOX).map((p) => p[1])) === 1 && anna!.x < 0 && Math.abs(anna!.x + other.figures[1]!.x) < 1e-9);
});

test("FA-E-79: Gold steigt nur, wenn die Figur im Bild davor noch nicht golden war, in einer Reihe also einmal", () => {
  const row = (own: string): Want => ({ figures: ["anna", "bert"].map((f) => shadow(f, "golden", f === own)), picture: "a" });
  assert.deepEqual([rises(row("anna"), undefined), rises(row("bert"), row("anna")), rises(row("anna"), { figures: [shadow("anna", "filled"), shadow("bert", "golden")] })], [true, false, true]);
  assert.deepEqual(layoutOf(parse({ light }), row("anna"), { figures: [shadow("bert", "golden")] }).figures.map((f) => f.fresh), [true, false]);
});

test("FA-E-79: Die Masken trennen Kulisse, Figuren und Gold, eigene Farben stehen je Figur in ihrer Farbe", () => {
  const look = parse({ light, shapes: { mensch: points, bogen: BOX }, pictures: { a: { set: [{ shape: "bogen", at: [0, 0], height: 1 }] } } }), want: Want = { picture: "a", figures: [shadow("anna", "golden", true), shadow("bert", "golden", true)] };
  const masks = pen(1800, 1200), own = pen(900, 600), colors = (log: string[]) => log.filter((l) => l.startsWith("fillStyle")).map((l) => l.slice(10));
  drawMasks(masks.c, look, layoutOf(look, want, { figures: [shadow("bert", "golden")] }));
  assert.deepEqual(colors(masks.log), ["#000000", "#00ffff", "#0000ff", "#ff0000"]);
  drawOwn(own.c, look, layoutOf(look, want));
  assert.deepEqual(colors(own.log), ["#336699", "#996633"]);
});

test("FA-E-79: Das Licht atmet höchstens 4 % und 10 % je Sekunde, nichts schwankt schneller als 1 cm je Sekunde, still und ruhig steht alles", () => {
  const DT = 1 / 60, all = Array.from({ length: 60 * 60 }, (_, i) => stirAt(i * DT, false)), lights = all.map((s) => s.light);
  assert.ok(Math.max(...lights) - Math.min(...lights) <= 0.04 && Math.max(...lights) - Math.min(...lights) > 0.02);
  all.slice(1).forEach((s, i) => {
    assert.ok(Math.abs(s.light - all[i]!.light) / DT <= 0.1);
    for (const layer of ["figures", "set"] as const) { const speed = Math.hypot(s[layer][0] - all[i]![layer][0], s[layer][1] - all[i]![layer][1]) / DT; assert.ok(speed < 0.01 && Math.abs(s[layer][0]) <= 0.006, `${layer} ${speed}`); }
  });
  for (let t = 0; t < 60; t += 0.7) assert.deepEqual(stirAt(t, true), { light: 1, figures: [0, 0], set: [0, 0] });
});

test("FA-E-79: Steht eine Figur aus Draht im Bild, schwanken seine Figuren nicht", () => {
  const sways = (...as: Shadow["as"][]) => swaying(layoutOf(parse({ light }), { figures: as.map((a, i) => shadow(i ? "bert" : "anna", a)) }));
  assert.deepEqual([sways("filled", "golden"), sways("filled", "outline")], [true, false]);
});

test("FA-E-79: Mit light deckt die Fläche das ganze Kamerabild mit Rand, auch in 21:9 und schräg, ohne light nur sich selbst", () => {
  for (const [rotationY, position, target] of [[0, [0.4, 1.6, 7], [0.4, 1.6, 0]], [90, [6, 2, 1], [0, 2, 0]]] as const) {
    const look = parse({ rotationY, light: { ...light, ground: true } }), view = { position, target, fov: 30 }, [wide, high] = spread(look, view), corners = cornersOn(look, view, 21 / 9);
    assert.equal(corners.length, 4);
    for (const [x, y] of corners) assert.ok(Math.abs(x) * 1.05 < wide / 2 && Math.abs(y) * 1.05 < high / 2, `${x} ${y} in ${wide} × ${high}`);
    assert.ok(corners.some(([x]) => x > 1) && corners.some(([x]) => x < -1));
    assert.deepEqual(spread(parse({ rotationY }), view), [3, 2]);
  }
});
