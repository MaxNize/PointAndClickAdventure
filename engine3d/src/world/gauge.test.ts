// Bewegung `gauge` ohne Browser: Ein Balken folgt der Summe auf einer Waage, seine Schalen hängen dabei senkrecht.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyContentIndex } from "@engine/core/content/load.ts";
import type { Room, Scale } from "@engine/core/schema/index.ts";
import { readGauge } from "@engine/core/state/gauges.ts";
import { createRoomDrives } from "./drives.ts";
import { poseAt, type ReadGauge } from "./gauge.ts";
import { checkGauges } from "./motionChecks.ts";
import type { Pose } from "./motionSchema.ts";
import { REST } from "./motions.ts";
import { composeRooms } from "./room3d.ts";
import { checkRoom } from "./roomChecks.ts";

const RAD = Math.PI / 180, FILE = "world3d/stube/waage.json", DEF = { hotspots: {}, parts: { da: {} } } as unknown as Room;
type Stops = [number, Pose][];
const BEAM: Stops = [[0, { rz: 20 }], [6, { rz: 8 }], [10, {}], [20, { rz: -10 }]], PAN = BEAM.map(([at, { rz }]): Stops[number] => [at, rz === undefined ? {} : { rz: -rz }]);
const SWING = { hz: 0.9, damping: 0.2 };
const gauge = (node: string, stops: unknown = BEAM, more: object = SWING, read = "scale.probe") => ({ type: "gauge", node, read, stops, ...more });
const TRIO = { balken: gauge("pivot:balken"), links: gauge("pivot:links", PAN), rechts: gauge("pivot:rechts", PAN) };

const content = emptyContentIndex();
content.scales.set("probe", { def: { schemaVersion: 1, id: "probe", target: 10, values: { kugel: 6, wuerfel: 4, kegel: 7 }, balanced: [], tooMuch: [] } satisfies Scale, file: "probe" });
const on = (...items: string[]) => ({ flags: new Set(items.map((i) => `scale.probe.on.${i}`)), inventory: new Map<string, number>() });

function compose(motions: object, more: object = {}) {
  const base = { schemaVersion: 1, id: "stube", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "waage" }], cameras: { standard: { position: [0, 1, 5], target: [0, 1, 0], fov: 30 } } };
  const { rooms, issues } = composeRooms({ "world3d/stube/base.json": base, [FILE]: { schemaVersion: 1, motions, ...more } });
  return { composed: rooms.get("stube"), issues };
}
const found = (motions: object, more?: object) => {
  const { composed, issues } = compose(motions, more);
  return [...issues, ...(composed ? [...checkRoom(composed, DEF).filter((i) => i.code !== "room3d.asset-missing" && i.code !== "room3d.part-missing"), ...checkGauges(composed, content)] : [])].map((i) => `${i.code} ${i.file} ${i.path}`);
};
/** Antriebe eines Raums. `turn`: Drehung eines Knotens in Grad */
function drive(motions: object = TRIO, { calm = () => false, read = (name, state) => readGauge(content, state, name) }: { calm?: () => boolean; read?: ReadGauge } = {}) {
  const drives = createRoomDrives(compose(motions).composed!.room, DEF, undefined, undefined, calm, read);
  return { drives, turn: (node: string) => drives.offsets.get(`pivot:${node}`)!.rz / RAD };
}
const near = (a: number, b: number, eps: number, what = "") => assert.ok(Math.abs(a - b) <= eps, `${what} ${a} statt ${b}`);
/** Ausschläge des Balkens in `sec` Sekunden, 60 Bilder je Sekunde */
const swing = ({ drives, turn }: ReturnType<typeof drive>, sec: number) => Array.from({ length: sec * 60 }, () => { drives.update(1 / 60); return turn("balken"); });

test("FA-E-67: An jeder Stufe steht genau ihre Lage, dazwischen gerade, außerhalb die letzte", () => {
  for (const [at, pose] of BEAM) assert.equal(poseAt(BEAM, at).rz ?? 0, pose.rz ?? 0, `Wert ${at}`);
  assert.deepEqual([3, 8, 15, -5, 99].map((v) => poseAt(BEAM, v).rz), [14, 4, -5, 20, -10]);
  // Ein Kanal, den nur eine Stufe nennt, geht vom Ruhewert aus: 1 bei den Faktoren, sonst 0.
  assert.deepEqual(poseAt([[0, { sy: 0.5, y: 0.2 }], [1, { rx: 10 }]], 0.5), { sy: 0.75, y: 0.1, rx: 5 });
});

test("FA-E-67: Beim Betreten steht der Balken sofort, danach schwingt er sich genau auf die neue Lage ein", () => {
  const scale = drive(), { drives, turn } = scale;
  drives.sync(on("kugel"), { snap: true });
  assert.equal(turn("balken"), 8);
  drives.sync(on("kugel", "wuerfel"));
  assert.equal(turn("balken"), 8, "ohne `snap` springt er nicht");
  const path = swing(scale, 3);
  assert.ok(Math.min(...path) < -2, "er schwingt über das Ziel hinaus, auch dort, wo die Stufen einen Knick haben");
  swing(scale, 30);
  near(turn("balken"), 0, 1e-9);
});

test("FA-E-67: Der Balken schwingt auch an den Enden nach, dort wo es keine Stufe mehr gibt", () => {
  const scale = drive();
  scale.drives.sync(on("kugel"), { snap: true });
  scale.drives.sync(on());
  assert.ok(Math.max(...swing(scale, 3)) > 22);
});

test("FA-E-67: Beide Schalen hängen in jedem Augenblick senkrecht, auch wenn mitten im Schwung etwas dazukommt", () => {
  const { drives, turn } = drive();
  let widest = 0;
  drives.sync(on(), { snap: true });
  for (const items of [[], ["kugel"], ["kugel", "kegel"], ["kugel", "wuerfel"], []]) {
    drives.sync(on(...items));
    for (let i = 0; i < 25; i++) {
      drives.update(1 / 30);
      widest = Math.max(widest, Math.abs(turn("balken")));
      for (const pan of ["links", "rechts"]) near(turn("balken") + turn(pan), 0, 1e-9, `${items.join()} ${pan}`);
    }
  }
  assert.ok(widest > 15);
});

test("FA-E-67: Bei „Bewegung verringern“ schwingt nichts nach, das Ziel bleibt dasselbe", () => {
  const scale = drive(TRIO, { calm: () => true });
  scale.drives.sync(on(), { snap: true });
  scale.drives.sync(on("kugel", "wuerfel"));
  const path = swing(scale, 20);
  assert.ok(path[5]! > 10, "es geht weich ans Ziel und springt nicht");
  assert.ok(path.every((v, i) => v >= -1e-9 && v <= (path[i - 1] ?? 20) + 1e-9));
  near(path.at(-1)!, 0, 1e-9);
});

test("FA-E-67: Ohne `hz` folgt der Knoten dem Wert direkt, auch zwischen zwei Abgleichen", () => {
  let rest = 1;
  const { drives } = drive({ sand: gauge("pivot:sand", [[0, { sy: 0.1 }], [1, {}]], {}, "lauf") }, { read: () => rest }), height = () => drives.offsets.get("pivot:sand")!.sy;
  drives.sync(on(), { snap: true });
  assert.equal(height(), 1);
  rest = 0.5; drives.update(1 / 60); near(height(), 0.55, 1e-12);
  rest = 0; drives.sync(on()); near(height(), 0.1, 1e-12);
});

test("FA-E-67: Zwei Bewegungen am selben Knoten addieren sich, und ohne bekannten Wert bleibt er in Ruhe", () => {
  const both = drive({ balken: gauge("pivot:balken"), schief: { type: "pose", node: "pivot:balken", a: { rz: 5 }, b: {}, hz: 1, damping: 1 } });
  both.drives.sync(on("kugel"), { snap: true });
  near(both.turn("balken"), 13, 1e-9);
  for (const more of [SWING, {}]) {
    const { drives } = drive({ balken: gauge("pivot:balken", BEAM, more, "clock.probe") });
    drives.sync(on("kugel"), { snap: true }); drives.update(1);
    assert.deepEqual({ ...drives.offsets.get("pivot:balken") }, { ...REST });
  }
});

test("FA-E-67: Ein `gauge` in Ordnung meldet nichts, ein unbekannter Wert ist `room3d.gauge-unknown`", () => {
  assert.deepEqual(found(TRIO), []);
  const bad = (read: string) => found({ balken: gauge("pivot:balken", BEAM, SWING, read) });
  for (const read of ["scale.prob", "counter.probe", "clock.probe", "probe"]) assert.deepEqual(bad(read), [`room3d.gauge-unknown ${FILE} motions.balken.read`], read);
  assert.match(checkGauges(compose({ balken: gauge("pivot:balken", BEAM, SWING, "scale.prob") }).composed!, content)[0]!.message, /Meintest du „scale\.probe“/);
});

test("FA-E-67: Stufen wachsen und sind mindestens zwei, sonst `room3d.gauge-stops`", () => {
  const bad = (...values: number[]) => found({ balken: gauge("pivot:balken", values.map((v) => [v, {}])) });
  for (const values of [[], [1], [0, 6, 6], [0, 10, 6]]) assert.deepEqual(bad(...values), [`room3d.gauge-stops ${FILE} motions.balken.stops`], values.join());
});

test("FA-E-67: `hz` und `damping` gibt es nur zusammen, und die Feder kommt zur Ruhe", () => {
  for (const [more, path] of [[{ hz: 1 }, "motions.balken"], [{ damping: 1 }, "motions.balken"], [{ hz: 1, damping: 1.5 }, "motions.balken.damping"]] as const) assert.deepEqual(found({ balken: gauge("pivot:balken", BEAM, more) }), [`room3d.invalid ${FILE} ${path}`]);
});

test("FA-E-67: Ein `gauge` braucht keinen Antrieb, einer wäre wirkungslos und ist `room3d.drive-type`", () => {
  for (const type of ["motion", "pose"]) assert.deepEqual(found(TRIO, { parts: { da: { drives: [{ do: type, motion: "balken" }] } } }), [`room3d.drive-type ${FILE} parts.da.drives[0]`]);
});
