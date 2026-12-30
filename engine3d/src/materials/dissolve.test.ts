import assert from "node:assert/strict";
import { test } from "node:test";
import { BackSide, DoubleSide, FrontSide, Matrix4, Mesh, Vector3, Vector4, type Node, type NodeMaterial } from "three/webgpu";
import { float, vec2, vec3, vec4 } from "three/tsl";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { dissolving, goneAt, markAt, staysAt, tiredAt, wayAt } from "./dissolve.ts";
import { createDissolve, FRONT_MARK, frontAt, levelAt, markDissolve, readDissolve, showGone, wayOf, type DissolveLook } from "./dissolveState.ts";
import { createLibrary } from "./library.ts";
import { FIGURE_COLORS, FIGURE_GLOW } from "./names.ts";
import { setSheen } from "./switches.ts";
import type { F, V3, V4 } from "./surface.ts";

const LOOK: DissolveLook = { color: "#9a9186", dark: "#3b3630", cracks: { scale: 14, ahead: 0.4 }, edge: { width: 0.03, ragged: 0.05, plates: 1 } };
const run = () => Object.assign(createDissolve(LOOK, { axis: new Vector4(0, -1, 0, 1.7) }), { end: 1.7 });
const f = (x: number) => float(x) as unknown as F, near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} statt ${b}`);
/** Fehlt die Stelle mit diesem Weg? `torn`: Ausfransen, -1 bis 1 */
const gone = (level: number, way: number, torn = 0) => { const r = Object.assign(run(), { level }), { line, any, all } = frontAt(r); return evalNode(goneAt(f(line - way + torn * LOOK.edge.ragged), f(any), f(all)) as unknown as Node)[0] === 1; };

test("FA-E-91: Die Front erreicht jede Stelle genau bei dem Stand, den die Krümel für sie rechnen", () => {
  const r = run();
  for (const way of [0, 0.3, 0.85, 1.7]) { r.level = levelAt(r, way); near(frontAt(r).line, way); }
  assert.ok(levelAt(r, 0) > 0.05 && levelAt(r, 1.7 + LOOK.edge.ragged) <= 1 + 1e-9);
  near(wayOf(r, new Vector3(3, 0.5, 1)), 1.2);
  near(wayOf(createDissolve(LOOK, { origins: [new Vector3(1, 0, 0), new Vector3(0, 2, 0)] }), new Vector3(0, 0, 0)), 1);
});

test("FA-E-91: Ein Arm geht von seinem Ende her, an derselben Stelle steht der Rumpf noch. Shader und Krümel rechnen denselben Weg", () => {
  const hung = Object.assign(run(), { limb: { tip: new Vector3(0.17, 0.8, 0), up: new Vector4(-0.1, 1, 0, 0).normalize().setW(0.25) } }), way = (x: number, y: number, arm = true) => wayOf(hung, new Vector3(x, y, 0), arm);
  const [tip, wrist, elbow, shoulder] = [way(0.17, 0.8), way(-0.155, 0.95), way(0.13, 1.2), way(-0.11, 1.4)] as [number, number, number, number];
  assert.ok(tip < wrist && wrist < elbow && elbow < shoulder, [tip, wrist, elbow, shoulder].join(" "));
  // Der Mantel liegt genau dort, wo der Arm hängt, und geht trotzdem erst mit seiner Höhe
  for (const y of [0.5, 0.8, 1, 1.3]) near(way(0.17, y, false), 1.95 - y);
  assert.ok(way(0.17, 0.8, false) > shoulder && way(0, 1.7, false) < elbow);
  near(way(0.1, 1.65), way(0.1, 1.65, false));
  const v3 = (p: Vector3) => vec3(p.x, p.y, p.z) as unknown as V3, v4 = (p: { x: number; y: number; z: number }, w: number) => vec4(p.x, p.y, p.z, w) as unknown as V4;
  for (const arm of [true, false]) for (const r of [hung, createDissolve(LOOK, { origins: [new Vector3(0.1, 1, 0), new Vector3(0, 0.2, 0.3)] })]) for (const p of [[0.17, 0.8, 0], [-0.13, 1.2, 0.05], [0.2, 0.5, 0], [0, 1.6, 0.1]] as const) {
    const at = new Vector3(...p);
    near(evalNode(wayAt(v3(at), { axis: v4(r.axis, r.axis.w), tip: v4(r.limb.tip, arm ? 1 : 0), up: v4(r.limb.up, r.limb.up.w), origins: r.origins.map(v3) }) as unknown as Node)[0]!, wayOf(r, at, arm));
  }
});

test("FA-E-91: Bei Stand 0 fehlt kein Bildpunkt, ab dem Ziel fehlen alle, dazwischen nur die hinter der Front", () => {
  for (const way of [-1, 0, 0.8, 1.7]) for (const torn of [-1, 0, 1]) {
    assert.equal(gone(0, way, torn), false, `heil ${way} ${torn}`);
    assert.equal(gone(1, way, torn), true, `weg ${way} ${torn}`);
  }
  assert.deepEqual([0.1, 0.6, 1.6].map((way) => gone(0.56, way)), [true, true, false]);
});

test("FA-E-91: Ausblenden bei „Bewegung verringern“: Bei 1 bleibt jeder Bildpunkt, bei 0 keiner, dazwischen der Anteil", () => {
  const share = (fade: number) => { let kept = 0; for (let i = 0; i < 400; i++) kept += evalNode(staysAt(vec2(i % 20 + 0.5, Math.floor(i / 20) + 0.5) as unknown as Node<"vec2">, f(fade)) as unknown as Node)[0]!; return kept / 400; };
  assert.deepEqual([share(1), share(0)], [1, 0]);
  assert.ok(Math.abs(share(0.3) - 0.3) < 0.05, String(share(0.3)));
});

test("FA-E-91: Die Kantenglättung erfährt, was gleich fehlt: nur im Band vor der Front und nur, solange sie läuft", () => {
  const mark = (ahead: number, stride: number) => evalNode(markAt(f(ahead), f(stride), f(0.002)))[0];
  assert.deepEqual([mark(-0.01, 0.01), mark(-0.033, 0.01), mark(-0.05, 0.01), mark(-0.003, 0)], [FRONT_MARK, FRONT_MARK, 1, 1]);
  assert.ok(FRONT_MARK + 60 < 0, "60 Teilchen Staub in der Luft davor löschen sie nicht, jedes zählt 1 dazu");
  const mesh = new Mesh(), r = Object.assign(run(), { level: 0.2 }), undo = markDissolve(mesh, r, new Matrix4()), stride = () => readDissolve(mesh).stride, from = frontAt(r).line;
  assert.equal(stride(), 0, "vorgemerkt, nicht gelaufen");
  r.level = 0.21; showGone(mesh); near(stride(), frontAt(r).line - from);
  showGone(mesh); assert.equal(stride(), 0, "steht");
  r.level = 0; showGone(mesh); assert.equal(stride(), 0, "zurück auf heil");
  r.fade = 0.5; showGone(mesh); assert.equal(stride(), 0, "Ausblenden hat keine Front");
  undo();
});

test("FA-E-91: Bibliothek: Die Marke steht nur in der Fassung zum Auflösen, die Spiegelung bleibt daneben, Glas bekommt keine", () => {
  const library = createLibrary(), out = (m: NodeMaterial) => Object.keys((m.mrtNode as unknown as { outputNodes: object } | null)?.outputNodes ?? {}).sort();
  assert.deepEqual([out(library.dissolving("gold")), out(library.get("gold"))], [["normal", "velocity"], ["normal"]]);
  assert.deepEqual([out(library.dissolving("figur-stoff")).includes("velocity"), out(library.get("figur-stoff")).includes("velocity")], [true, false]);
  assert.ok(!holds((library.dissolving("glas").mrtNode as unknown as { outputNodes: { velocity: Node } }).outputNodes.velocity, (n) => (n as unknown as { value?: unknown }).value === FRONT_MARK));
  // Flocken mischen Farbe und Maske dazu, w aber nur mit ihrer Deckkraft: Die Marke gehört deshalb nach w, z bleibt ihrer Maske.
  const { nodes } = (library.dissolving("gold").mrtNode as unknown as { outputNodes: { velocity: { nodes: Node[] } } }).outputNodes.velocity, marks = nodes.map((n) => holds(n, (o) => (o as unknown as { value?: unknown }).value === FRONT_MARK));
  assert.deepEqual([marks.length, marks.indexOf(true), marks.lastIndexOf(true)], [3, 2, 2]);
  library.dispose();
});

test("FA-E-91: Weit vor der Front ist der Stoff unberührt, an ihr ganz stumpf", () => {
  assert.deepEqual([-0.5, -0.4, 0].map((ahead) => evalNode(tiredAt(f(ahead), f(0.4)))[0]), [0, 0, 1]);
  const half = evalNode(tiredAt(f(-0.2), f(0.4)))[0]!;
  assert.ok(half > 0.3 && half < 0.8, String(half));
});

test("FA-E-91: Ein Netz ohne Eintrag bleibt heil, der Rückweg löscht den Eintrag", () => {
  const mesh = new Mesh(), r = Object.assign(run(), { level: 1 });
  assert.equal(frontAt(readDissolve(mesh).run).any, 0);
  const undo = markDissolve(mesh, r, new Matrix4());
  assert.equal(readDissolve(mesh).run, r); assert.equal(mesh.userData.gone, 1); assert.equal(readDissolve(mesh).arm, false);
  Object.assign(r, { level: 0, fade: 0.25 }); showGone(mesh); assert.equal(mesh.userData.gone, 0.75, "auch das Ausblenden bewegt den Schatten");
  undo();
  assert.equal(frontAt(readDissolve(mesh).run).any, 0); assert.deepEqual(mesh.userData, {});
});

/** Alles, was ein Material von der Ecke zum Bildpunkt bringt: Attribute und eigene Varyings */
const carried = (m: NodeMaterial): { attributes: Set<string>; varyings: Set<Node> } => {
  const attributes = new Set<string>(), varyings = new Set<Node>(), seen = new Set<Node>();
  const visit = (n: Node) => {
    if (seen.has(n)) return;
    seen.add(n);
    const { type, _attributeName: name } = n as unknown as { type: string; _attributeName?: string };
    if (name) attributes.add(name);
    if (type === "VaryingNode") varyings.add(n);
    for (const child of n.getChildren()) visit(child as Node);
  };
  for (const [key, value] of Object.entries(m)) if (key.endsWith("Node") && (value as Node | null)?.isNode) visit(value as Node);
  return { attributes, varyings };
};

test("FA-E-91: Figurenmaterial bekommt weder Attribut noch Varying dazu, der Ort in Ruhe liegt überall schon an", () => {
  const library = createLibrary();
  for (const name of [...FIGURE_COLORS, "figur", "figur-hell"] as const) {
    const m = library.get(name), before = carried(m);
    assert.ok(before.attributes.has("position"), `${name} führt den Ort in Ruhe`);
    const after = carried(dissolving(m));
    assert.deepEqual([...after.attributes].filter((a) => !before.attributes.has(a) && a !== "position"), [], name);
    assert.deepEqual([...after.varyings].filter((v) => !before.varyings.has(v)).map((v) => v.name), [], name);
  }
  library.dispose();
});

test("FA-E-91: Die hohle Innenseite wird gezeichnet, die Seite für den Schatten bleibt. Leuchtendes bekommt nur die Maske", () => {
  const library = createLibrary(), cloth = library.get("figur-stoff"), glow = library.get(FIGURE_GLOW), color = glow.colorNode;
  assert.equal(cloth.side, FrontSide);
  dissolving(cloth); dissolving(glow);
  assert.equal(cloth.side, DoubleSide); assert.equal(cloth.shadowSide, BackSide);
  assert.ok(cloth.maskShadowNode && holds(cloth.maskNode, (n) => n === cloth.maskShadowNode) && cloth.maskNode !== cloth.maskShadowNode, "Vor dem Lauf fehlt die Innenseite im Bild, nie im Schatten");
  assert.ok(cloth.maskNode && glow.maskNode); assert.equal(glow.colorNode, color); assert.equal(glow.side, FrontSide);
  library.dispose();
});

test("FA-E-91: Bibliothek: eigene Fassung je Material, das heile bleibt unberührt, der Schatten behält seine Seite", () => {
  const library = createLibrary();
  for (const name of ["figur-stoff", "figur-haar", "stein", "samt", "gold", "glas", FIGURE_GLOW] as const) {
    const whole = library.get(name), { side, shadowSide, colorNode } = whole, m = library.dissolving(name);
    assert.notEqual(m, whole); assert.equal(library.dissolving(name), m); assert.equal(m.name, `${name}-aufloesen`);
    assert.ok(m.maskNode && !whole.maskNode, name);
    assert.deepEqual([whole.side, whole.shadowSide, whole.colorNode], [side, shadowSide, colorNode], name);
    if (side === FrontSide && m.side === DoubleSide) assert.equal(m.shadowSide, BackSide, name); else assert.deepEqual([m.side, m.shadowSide], [side, shadowSide], name);
  }
  library.dispose();
});

/** Kommt `target` irgendwo unter `from` vor? */
const holds = (from: unknown, test: (n: Node) => boolean, seen = new Set<Node>()): boolean => {
  const n = from as Node | null;
  if (!n?.isNode || seen.has(n)) return false;
  seen.add(n);
  return test(n) || [...n.getChildren()].some((c) => holds(c, test, seen));
};

test("FA-E-91: Bibliothek: Auflösen liegt über der Verwandlung, beide Fassungen bestehen nebeneinander", () => {
  const library = createLibrary(), both = library.dissolving("stein", true), plain = library.dissolving("stein");
  assert.notEqual(both, plain); assert.equal(both.name, "stein-wandel-aufloesen");
  // Nur die Verwandlung bringt einen eigenen Weg vom Netz in den Raum mit, das Auflösen rechnet ohne
  const own = (m: NodeMaterial) => carried(m).varyings.size;
  assert.equal(own(both), own(library.changing("stein"))); assert.equal(own(plain), own(library.get("stein")));
  assert.ok(own(both) > own(plain), "verwandelt sich auch"); assert.ok(both.maskNode && plain.maskNode);
  assert.throws(() => library.dissolving("figur-stoff", true), /change\.stays/);
  library.dispose();
});

test("FA-E-91: Bibliothek: Staub spiegelt nicht, die Maske der Spiegelung liest das müde Metall", () => {
  const library = createLibrary(), mask = (m: NodeMaterial) => (m.mrtNode as unknown as { outputNodes: { normal: Node } }).outputNodes.normal, rough = (library.dissolving("gold") as unknown as { roughnessNode: Node }).roughnessNode;
  assert.ok(holds(mask(library.dissolving("gold")), (n) => n === rough)); assert.ok(!holds(mask(library.get("gold")), (n) => n === rough));
  library.dispose();
});

test("FA-E-91: Bibliothek: Schalter „Samt“ rechnet dieselbe Fassung neu, die Schicht aus Staub liegt nur einmal darüber", () => {
  const library = createLibrary(), m = library.dissolving("samt"), { version } = m, layers = () => { let n = 0; (m as unknown as { top(x: object): void }).top({ get finish() { return () => {}; }, set finish(_) { n++; } }); return n; };
  setSheen(false); setSheen(true);
  assert.equal(library.dissolving("samt"), m); assert.ok(m.version > version); assert.ok(m.maskNode); assert.equal(m.name, "samt-aufloesen"); assert.equal(layers(), 1);
  assert.ok(holds(m.maskNode, (n) => n === m.maskShadowNode) && m.maskNode !== m.maskShadowNode, "Innenseite fehlt vor dem Lauf auch danach");
  library.dispose();
});

test("FA-E-91: Dünner Stoff mit zwei Seiten hat kein Inneres: Seine Rückseite wird nicht zur dunklen Hülle, sie bleibt vor dem Lauf, wie sie war", () => {
  const library = createLibrary(), sided = (name: "figur-schleier" | "figur-stoff") => {
    let light: Node | undefined;
    const build = { context: { outgoingLight: vec3(1), irradiance: vec3(1) } }, model = { finish(_: typeof build) {} }, m = library.dissolving(name);
    Object.assign(build.context.outgoingLight, { assign(n: Node) { light = n; } });
    (m as unknown as { top(x: object): void }).top(model); model.finish(build);
    return holds(light, (n) => n.type === "FrontFacingNode");
  };
  assert.equal(library.get("figur-schleier").side, DoubleSide);
  assert.deepEqual([sided("figur-schleier"), sided("figur-stoff")], [false, true]);
  library.dispose();
});
