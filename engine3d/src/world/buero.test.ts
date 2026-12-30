// Büro: Was die Bilder nicht zeigen, wenn sich Sonne, Lampe, Tür oder Kamera um ein paar Zentimeter verschiebt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DOOR, ROOM, WINDOW } from "../../assets-src/buero-huelle/measures.ts";

type V3 = [number, number, number];
type Cond = { flag?: string; not?: Cond; all?: Cond[]; any?: Cond[] };
type Signals = Record<string, { when: Cond; drives: { do: string; light?: string }[] }>;
type Asset = { id: string; at: [number, number]; grey: { box: V3; at: V3 }[] };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
const world = (file: string) => read(`kapitel2/world3d/buero/${file}.json`);
const base = world("base"), { lights } = world("lights"), signals = world("licht").signals as Signals, { cameras } = world("cameras"), { scenes } = world("szenen");
const later = read("kapitel3/world3d/buero/effekte.json").inheritedSignals as Record<string, { when: Cond }>;

const holds = (c: Cond, on: ReadonlySet<string>): boolean =>
  c.flag ? on.has(c.flag) : c.not ? !holds(c.not, on) : c.all ? c.all.every((d) => holds(d, on)) : (c.any ?? []).some((d) => holds(d, on));
const asset = (id: string) => (base.assets as Asset[]).find((a) => a.id === id)!;
/** Punkt auf dem Strahl von `from` durch `to`, wo er die Ebene `axis` = `at` schneidet */
const meets = (from: V3, to: V3, axis: 0 | 1 | 2, at: number): V3 => {
  const t = (at - from[axis]) / (to[axis] - from[axis]);
  return from.map((v, i) => v + (to[i]! - v) * t) as V3;
};
/** Der Strahl fällt durch die ganze Tiefe der Laibung */
const throughWindow = ({ position, target }: { position: V3; target: V3 }) => [ROOM.w, ROOM.w + WINDOW.deep].every((x) => {
  const [, y, z] = meets(position, target, 0, x);
  return Math.abs(z - WINDOW.z) < WINDOW.half && y > WINDOW.low && y < WINDOW.top;
});

test("FA-E-34 Der Mittelstrahl der Sonne geht durch die Fenstermitte auf das Pult, die Tür liegt im Schatten", () => {
  const { position, target } = lights.sonne, [, y, z] = meets(position, target, 0, ROOM.w), desk = asset("buero-pult"), top = desk.grey[0]!;
  assert.ok(Math.abs(z - WINDOW.z) < 0.05 && Math.abs(y - (WINDOW.low + WINDOW.top) / 2) < 0.05, `Fenster bei ${y.toFixed(2)}/${z.toFixed(2)}`);
  const [px, , pz] = meets(position, target, 1, top.at[1] + top.box[1] / 2);
  assert.ok(Math.abs(px - desk.at[0] / 200) < top.box[0] / 2 && Math.abs(pz - desk.at[1] / 200) < top.box[2] / 2, `Pult bei ${px.toFixed(2)}/${pz.toFixed(2)}`);
  // Zur Tür zurückgerechnet: Von keinem Punkt des Blatts kommt man in Sonnenrichtung durch das Fenster hinaus.
  for (const side of [-1, 0, 1]) for (const high of [0.02, 1, DOOR.height]) {
    const at: V3 = [0.05, high, DOOR.z + side * DOOR.half];
    assert.ok(!throughWindow({ target: at, position: at.map((v, i) => v + position[i] - target[i]) as V3 }), `Sonne auf der Tür bei ${at}`);
  }
});

test("FA-E-34 Die Abendsonne trifft durch das Fenster nur die Lücke im Regal", () => {
  const { position, target } = lights.abendsonne, shelf = asset("buero-regal"), row = shelf.grey.filter((g) => Math.abs(g.at[1] - 0.68) < 0.01).sort((a, b) => a.at[0] - b.at[0]);
  assert.ok(throughWindow(lights.abendsonne));
  const [x, y] = meets(position, target, 2, shelf.at[1] / 200 + 0.16), gap = [row[0]!.at[0] + row[0]!.box[0] / 2, row[1]!.at[0] - row[1]!.box[0] / 2].map((v) => v + shelf.at[0] / 200);
  assert.ok(x > gap[0]! && x < gap[1]! && Math.abs(y - row[0]!.at[1]) < row[0]!.box[1] / 2, `Regal bei ${x.toFixed(2)}/${y.toFixed(2)}`);
});

test("FA-E-34 Das Ganglicht reicht durch den Spalt auf den Boden, aber nicht bis zum Pult", () => {
  const [x, y] = lights.ganglicht.position as V3, reach = (DOOR.gap * -x) / (y - DOOR.gap);
  assert.ok(reach > 0.25 && reach < 0.6, `${reach.toFixed(2)} m`);
});

test("FA-E-55 In jedem Kapitel steht genau eine Sonne, Pultlampe und Abend gehören zusammen", () => {
  const stands = (light: string) => Object.entries(signals).filter(([, s]) => s.drives.some((d) => d.light === light)).map(([name]) => name);
  const on = (names: string[], when: (name: string) => Cond, flags: string[]) => names.some((n) => holds(when(n), new Set(flags)));
  for (const flags of [[], ["zeit.s4w19"]]) {
    const is = (light: string) => on(stands(light), (n) => signals[n]!.when, flags);
    assert.deepEqual(["sonne", "abendsonne", "pultlampe"].map(is), [true, false, false], `Kapitel 2 ${flags}`);
  }
  assert.deepEqual(Object.keys(later).sort(), Object.keys(signals).sort());
  for (const evening of [false, true]) {
    const is = (light: string) => on(stands(light), (n) => later[n]!.when, evening ? ["zeit.s5w10"] : []);
    assert.deepEqual(["sonne", "abendsonne", "pultlampe"].map(is), [!evening, evening, evening], `Kapitel 3 ${evening}`);
  }
});

test("FA-E-37 Bei offener Tür verdeckt das Blatt in jeder Einstellung die Stelle, an der die Lampe im Gang fehlt", () => {
  const lamp = lights.ganglicht.position as V3, hinge = DOOR.z - DOOR.half, { a, b } = base.motions["buero-tuerblatt"];
  const first = (path: string | { position: V3 }[]) => (typeof path === "string" ? cameras[path].position : path[0]!.position) as V3;
  const slit = scenes["s4w19-gutta-geht"].shots[1].path;
  for (const eye of ["tuer-offen", "gespraech-s4w19-gutta-cognitio-gutta-professor", slit].map(first)) {
    for (let deg = a.ry; deg <= b.ry; deg += 2) {
      const r = (deg * Math.PI) / 180, side = (x: number, z: number) => z - meets(eye, lamp, 0, x)[2];
      const from = side(0, hinge), to = side(2 * DOOR.half * Math.sin(r), hinge + 2 * DOOR.half * Math.cos(r));
      assert.ok(from < 0 && to > 0, `Kamera ${eye}, Blatt ${deg}°: ${from.toFixed(2)} bis ${to.toFixed(2)}`);
    }
  }
});

test("FA-E-37 Geht Gutta hinaus, steht das Blatt bis zum Schnitt noch vor der Stelle ohne Lampe", () => {
  const { x, y } = read("kapitel2/content/cutscenes/s4w19-gutta-geht.json").steps[0], { characters } = read("kapitel2/content/rooms/buero/room.json");
  const from = characters.find((c: { character: string; facing: string }) => c.character === "cognitio-gutta-professor" && c.facing === "left"), { speed } = read("hauptspiel/content/characters/cognitio-gutta-professor/character.json");
  const { marks, shots } = scenes["s4w19-gutta-geht"], { a, b, hz } = base.motions["buero-tuerblatt"], w = 2 * Math.PI * hz * (Math.hypot(x - from.x, y - from.y) / speed - marks.auf);
  assert.ok(w > 0.8, "die Tür ist beim Schnitt noch zu");
  const r = ((a.ry + (b.ry - a.ry) * (1 - (1 + w) * Math.exp(-w))) * Math.PI) / 180, tip = 2 * DOOR.half;
  assert.ok(DOOR.z - DOOR.half + tip * Math.cos(r) > meets(shots[0].path[0].position, lights.ganglicht.position, 0, tip * Math.sin(r))[2]);
});

test("FA-E-37 Die Schuhe rücken erst, wenn die Kamera schon unter der Tür steht, und bleiben danach im Bild", () => {
  const steps = read("kapitel2/content/cutscenes/s4w19-schatten.json").steps as { type: string; flag?: string; ms?: number }[], at = steps.findIndex((s) => s.flag === "k2.w19.gebetstag");
  const ms = (list: typeof steps) => list.reduce((sum, s) => sum + (s.ms ?? 0), 0);
  assert.ok(ms(steps.slice(0, at)) >= 800 && ms(steps.slice(at)) >= 1500);
  assert.equal(scenes["s4w19-schatten"].shots[0].how, "schnitt");
  const talk = JSON.stringify(read("kapitel2/content/dialogs/s4w19-beweise.json").nodes.gebetstag);
  assert.ok(talk.includes('"cutscene":"s4w19-schatten"') && !talk.includes('"setFlag"'), "das Gespräch rückt die Schuhe vor dem Schnitt");
});
