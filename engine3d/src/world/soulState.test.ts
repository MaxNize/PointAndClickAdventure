// Leuchtfarbe nach Spielstand (`souls`, FA-E-76): Augenpunkte, leuchtende Netze und das Licht auf dem Gesicht wechseln zusammen.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Bone, BoxGeometry, BufferAttribute, Color, Group, Matrix4, MeshBasicMaterial, Skeleton, SkinnedMesh, type Mesh, type Node, type Object3D } from "three/webgpu";
import { readFigure } from "../../tools/check/stockFiles.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { mergeFigure } from "../../tools/figuren/derive.ts";
import { createLibrary } from "../materials/library.ts";
import type { FigureNight } from "../materials/night.ts";
import { createKnown, type Known } from "./acquaintance.ts";
import { rich } from "./figureLight.ts";
import { acquaintanceSchema, glintOf, nightLookSchema, soulOf, type Acquaintance } from "./nightLook.ts";
import { TINT_SECONDS } from "./soulTint.ts";
import { spec } from "./testFigure.ts";

const json = (file: string) => JSON.parse(fs.readFileSync(`${ROOT}${file}`, "utf8")) as Record<string, unknown>, LOOK = nightLookSchema.parse(json("world3d/figurenlook/stufen.json"));
const OWN = "#9ab4ff", FIRST = "#c9c0b8", SECOND = "#70d0a0", /** Die Brille leuchtet von Haus aus anders als die Seele */ GLASSES = "#ff6ad5";
const GUEST: Acquaintance = acquaintanceSchema.parse({ soul: OWN, souls: [{ if: { flag: "a.stufe-2" }, soul: SECOND }, { if: { flag: "a.stufe-1" }, soul: FIRST }], keep: ["laterne"] });
const state = (...flags: string[]) => ({ flags: new Set(flags), inventory: [] }) as unknown as Parameters<typeof soulOf>[1];
const STATES: [string[], string][] = [[[], OWN], [["a.stufe-1"], FIRST], [["a.stufe-2"], SECOND], [["a.stufe-1", "a.stufe-2"], SECOND]];

/** Farbe und Glanz, die der Shader für ein Netz aus `leuchten-figur` bekommt */
const { shader, glint } = (() => {
  type Update = { updateType: string; update(frame: unknown): void; value: { isColor?: boolean } & Color };
  const numbers: Update[] = [], number = (own: Update, object: object) => { own.update({ object }); return own.value as unknown as number; };
  const seen = new Set<Node>(), found: Update[] = [];
  const visit = (node: Node) => { if (seen.has(node)) return; seen.add(node); const own = node as unknown as Update; if (own.updateType === "object" && own.value?.isColor) found.push(own); if (own.updateType === "object" && typeof own.value === "number") numbers.push(own); for (const child of node.getChildren()) visit(child as Node); };
  visit((createLibrary().get("leuchten-figur") as unknown as { emissiveNode: Node }).emissiveNode);
  // Der Regler des Glanzes ist der, der auf `userData.glint` hört. Rechnet der Shader nicht mehr mit ihm, fehlt er hier.
  const gloss = numbers.filter((own) => number(own, { userData: { glint: 0.25 } }) === 0.25 && number(own, { userData: {} }) === 1);
  return { shader: (object: Object3D) => { found[0]!.update({ object }); return found[0]!.value.clone(); }, glint: (object: Object3D) => { assert.ok(gloss.length > 0, "der Shader kennt den Glanz"); return Math.max(...gloss.map((own) => number(own, object))); } };
})();

/** Breite und Höhe eigener Augen, dort wo die Augenpunkte sitzen */
const AT_EYES = [0.08, 1.5] as const;
/** Kopf mit Lidern, dazu Augen, eine Brille in eigener Farbe, eine Laterne und ein Abzeichen in einer Farbe der Palette */
function figure(who: Acquaintance, { fresh = true, /** Eigene Augen dort, wo die Augenpunkte sitzen */ own = false } = {}) {
  const root = new Group(), head = new Bone(), eyes = ["eye_l", "eye_r"].map((name) => { const b = new Bone(); b.name = name; return b; }), blick = new Group();
  head.name = "head"; head.position.y = 1.4; blick.name = blick.userData.name = "anchor:blick"; blick.position.set(0, 0.1, 0.09);
  head.add(blick, ...eyes); root.add(head); root.updateMatrixWorld(true);
  const skeleton = new Skeleton([head, ...eyes]), nets = new Map<string, Mesh>();
  for (const [name, material, y, color] of [["kopf", "figur", 1.5], ["augen", "leuchten-figur", 1.2, who.soul.startsWith("#") ? who.soul : OWN], ["brille", "leuchten-figur", 1.1, GLASSES], ["laterne", "leuchten-figur", 0.6, GLASSES], ["abzeichen", "leuchten-lio", 1]] as [string, string, number, string?][]) {
    const [wide, high] = own && name === "augen" ? AT_EYES : [0.2, y], g = new BoxGeometry(wide, 0.06, 0.15).translate(0, high, 0), n = g.attributes.position!.count;
    g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(n * 4), 4)); g.setAttribute("skinWeight", new BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const mesh = new SkinnedMesh(g, new MeshBasicMaterial({ name: `mat:${material}` }));
    mesh.name = name; mesh.userData = { ...(color && { color }), ...(fresh && { stoff: "tuch" }) };
    root.add(mesh); mesh.bind(skeleton, new Matrix4()); nets.set(name, mesh);
  }
  const known = createKnown(root, who, LOOK, { height: 1.7 }), night = nets.get("kopf")!.userData.figure as FigureNight, points: Mesh[] = [];
  root.traverse((o) => { if (o.name === "augenpunkt") points.push(o as Mesh); });
  known.dress("dunkel"); known.set(2, { snap: true });
  const colors = () => ({ punkt: shader(points[0]!), "punkt-2": shader(points[1]!), augen: shader(nets.get("augen")!), brille: shader(nets.get("brille")!), gesicht: night.soul.clone() });
  return { known, night, nets, points, eyes, colors, run(seconds: number) { for (let i = 0; i < Math.round(seconds * 60); i++) known.update(1 / 60); } };
}
type Colors = ReturnType<ReturnType<typeof figure>["colors"]>;
const far = (a: Color, b: Color) => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));
/** Sollwerte: In `soul` leuchtet jedes Netz wie in der GLB, sonst alles in der neuen Farbe */
const wanted = (soul: string): Colors => { const c = new Color(soul); return { punkt: c, "punkt-2": c, augen: c, brille: soul === OWN ? new Color(GLASSES) : c, gesicht: rich(c) }; };
const off = (now: Colors, soul: string) => (Object.entries(wanted(soul)) as [keyof Colors, Color][]).filter(([key, c]) => far(now[key], c) > 1e-6).map(([key]) => key);
const meet = (known: Known, flags: string[], snap: boolean) => { known.tint(soulOf(GUEST, state(...flags)), { snap }); };

test("FA-E-76: 3 Farben, 2 Flags: In allen Zuständen stimmen Augenpunkte, leuchtende Netze und Gesichtslicht, auf jedem Weg dorthin", () => {
  for (const fresh of [true, false]) for (const [from] of STATES) for (const [flags, soul] of STATES) for (const snap of [true, false]) {
    const { known, colors, run } = figure(GUEST, { fresh });
    meet(known, from, true); known.update(0);
    meet(known, flags, snap); run(snap ? 1 / 60 : TINT_SECONDS + 0.1);
    assert.equal(soulOf(GUEST, state(...flags)), soul);
    assert.deepEqual(off(colors(), soul), [], `${from.join("+") || "ohne"} → ${flags.join("+") || "ohne"}, ${snap ? "sofort" : "weich"}, ${fresh ? "neuer" : "alter"} Stoff`);
  }
});

test("FA-E-76: Beim Betreten steht die Farbe sofort. Im Bild läuft sie in 2 s hin, ohne Sprung und nie heller als beide Farben", () => {
  const { known, colors, run } = figure(GUEST), light = (c: Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, keys = Object.keys(wanted(OWN)) as (keyof Colors)[];
  meet(known, ["a.stufe-1"], true); known.set(2, { snap: true });
  assert.deepEqual(off(colors(), FIRST), [], "schon vor dem ersten Bild");
  meet(known, [], true); run(0.1);
  for (const [flags, a, b] of [[["a.stufe-1"], OWN, FIRST], [["a.stufe-2"], FIRST, SECOND], [[], SECOND, OWN]] as const) {
    meet(known, [...flags], false);
    let last = colors();
    assert.deepEqual(off(last, a), [], "sie beginnt bei der alten Farbe");
    for (let i = 0; i < TINT_SECONDS * 60 - 1; i++) {
      known.update(1 / 60);
      const now = colors();
      for (const key of keys) {
        assert.ok(light(now[key]) <= Math.max(light(wanted(a)[key]), light(wanted(b)[key])) + 1e-6, `${key} ist in Bild ${i} heller als beide Farben`);
        assert.ok(far(now[key], last[key]) < 0.02, `${key} springt in Bild ${i}`);
      }
      last = now;
    }
    assert.ok(off(last, b).length > 0, "kurz vor Schluss läuft sie noch");
    known.update(1 / 30);
    assert.deepEqual(off(colors(), b), [], "nach 2 s ist sie da");
  }
});

test("FA-E-76: Wechselt die Farbe mitten im Wechsel, geht es von dort weiter. Dieselbe Farbe noch einmal zu nennen ändert nichts", () => {
  const { known, colors, run } = figure(GUEST);
  meet(known, ["a.stufe-1"], false); run(1);
  const half = colors();
  meet(known, ["a.stufe-1", "a.stufe-2"], false);
  for (const [key, c] of Object.entries(colors())) assert.ok(far(c, half[key as keyof Colors]) < 1e-6, key);
  run(1); meet(known, ["a.stufe-2"], false); run(1.1);
  assert.deepEqual(off(colors(), SECOND), [], "ein zweiter Aufruf beginnt nicht von vorn");
  meet(known, [], false); run(0.5); meet(known, [], true); known.update(0);
  assert.deepEqual(off(colors(), OWN), [], "beim Betreten endet auch ein laufender Wechsel");
});

test("FA-E-76: Lidschlag und Wechsel vertragen sich: Der Schein kommt in der neuen Farbe zurück", () => {
  const { known, night, eyes, run } = figure(GUEST, { fresh: true });
  // Mit eigenen Lichtern an den Augen folgt der Schein ganz den Lidern
  meet(known, ["a.stufe-1"], false);
  for (const e of eyes) e.scale.setScalar(0.001);
  run(1); for (const e of eyes) e.scale.setScalar(1);
  run(2);
  assert.ok(far(night.soul, rich(new Color(FIRST))) < 1e-3);
});

test("FA-E-76: Was unter `keep` steht und was eine Farbe der Palette trägt, bleibt stehen", () => {
  const { known, nets, run } = figure(GUEST);
  meet(known, ["a.stufe-2"], false); run(3);
  assert.equal(shader(nets.get("laterne")!).getHexString(), GLASSES.slice(1));
  assert.deepEqual([nets.get("laterne")!, nets.get("abzeichen")!].map((m) => m.userData.tint), [undefined, undefined]);
  const palette = acquaintanceSchema.parse({ soul: "leuchten-lio", souls: GUEST.souls });
  assert.equal(soulOf(palette, state("a.stufe-1")), "leuchten-lio");
});

/** Wie GUEST, in der zweiten Stufe ohne Glanz */
const DULL: Acquaintance = acquaintanceSchema.parse({ ...GUEST, souls: GUEST.souls!.map((s) => (s.soul === SECOND ? { ...s, glint: 0 } : s)) });

test("FA-E-76: 3 Farben, 2 Flags: Ist „kein Glanz“ eingetragen, ist der Augenglanz 0, sonst 1. Die Farben bleiben am Sollwert", () => {
  for (const fresh of [true, false]) for (const own of [true, false]) for (const [from] of STATES) for (const [flags, soul] of STATES) for (const snap of [true, false]) {
    const { known, colors, nets, points, run } = figure(DULL, { fresh, own }), eyes = own ? [...points, nets.get("augen")!] : points, text = JSON.stringify({ from, flags, snap, fresh, own });
    const meetDull = (now: readonly string[], at: boolean) => { const s = state(...now); known.tint(soulOf(DULL, s), { snap: at, glint: glintOf(DULL, s) }); };
    meetDull(from, true); meetDull(flags, snap); run(snap ? 1 / 60 : TINT_SECONDS + 0.1);
    assert.deepEqual(eyes.map(glint), eyes.map(() => (soul === SECOND ? 0 : 1)), text);
    assert.deepEqual([nets.get("brille")!, nets.get("laterne")!].map(glint), [1, 1], `${text}: Nur die Augen verlieren ihren Glanz`);
    assert.deepEqual(off(colors(), soul), [], text);
  }
});

test("FA-E-76: Der Glanz vergeht im Bild in 2 s ohne Sprung, auch wenn die Farbe gleich bleibt", () => {
  const { known, points, run } = figure(DULL);
  let last = 1;
  known.tint(OWN, { glint: 0 });
  for (let i = 0; i < TINT_SECONDS * 60 - 1; i++) { run(1 / 60); const now = glint(points[0]!); assert.ok(now <= last && last - now < 0.02, `Bild ${i}: ${last} → ${now}`); last = now; }
  assert.ok(last > 0); run(0.1);
  assert.equal(glint(points[0]!), 0);
  known.tint(OWN, { glint: 0 }); assert.equal(glint(points[0]!), 0, "noch einmal genannt ändert nichts");
  assert.equal(known.text, undefined, "gleiche Farbe: Die Sprechblase bleibt bei `textColor`");
});

test("FA-E-76: Alle Figuren ohne `souls`: 0 geänderte Werte", () => {
  const files = ["world3d/figuren", "kapitel1/world3d/figuren"].flatMap((dir) => fs.readdirSync(`${ROOT}${dir}`).map((f) => `${dir}/${f}`));
  const every = new Set(files.flatMap((f) => [...JSON.stringify(json(f)).matchAll(/"flag":"([^"]+)"/g)].map((m) => m[1]!)));
  let count = 0;
  for (const file of files) {
    const who = json(file).acquaintance as Acquaintance | undefined;
    if (!who) continue;
    count++; // auch mit `souls`: Neue Einträge im Inhalt dürfen diesen Test nicht rot machen
    if (who.souls) continue;
    for (const now of [state(), state(...every)]) assert.deepEqual([soulOf(who, now), glintOf(who, now)], [who.soul, 1], file);
    const [plain, asked] = [figure(who), figure(who)], values = ({ nets, points, night }: ReturnType<typeof figure>) => JSON.stringify([...nets.values(), ...points].map(({ userData: { figure: _, ...own } }) => own).concat({ soul: night.soul.toArray() }));
    for (const snap of [true, false]) {
      asked.known.tint(soulOf(who, state(...every)), { snap, glint: glintOf(who, state(...every)) });
      plain.run(0.2); asked.run(0.2);
      assert.equal(values(asked), values(plain), file);
    }
  }
  assert.ok(count > 25, `${count} Figuren`);
});

test("FA-E-76: Die Prüfung nennt eine Farbe, die nicht wechseln kann (figure.soul-fixed), und einen Eintrag, der nie gilt (figure.soul-shadowed)", () => {
  const found = (acquaintance: object) => readFigure("world3d/figuren/test.json", { ...spec(), acquaintance }).issues.map(({ code, path }) => `${code} ${path}`);
  const [second, first] = GUEST.souls!;
  assert.deepEqual(found(GUEST), []);
  assert.deepEqual(found({ soul: "leuchten-lio", souls: [first] }), ["figure.soul-fixed acquaintance.soul"]);
  assert.deepEqual(found({ soul: OWN, souls: [first, second, { ...first, soul: SECOND }] }), ["figure.soul-shadowed acquaintance.souls[2]"]);
  assert.deepEqual(found(DULL), []);
  assert.deepEqual(found({ soul: OWN, souls: [{ ...first, glint: 1.5 }] }), ["room3d.invalid acquaintance.souls[0].glint"]);
  assert.deepEqual(found({ soul: OWN, souls: [] }), ["room3d.invalid acquaintance.souls"]);
  assert.deepEqual(found({ soul: OWN, souls: [{ ...first, soul: "leuchten-gold" }] }), ["room3d.invalid acquaintance.souls[0].soul"]);
});

test("FA-E-76: Eine neue Lieferung der Figur ersetzt `souls` nicht", () => {
  const next = { ...spec({ acquaintance: { soul: "#112233" } }) }, now = { ...spec({ acquaintance: GUEST }) };
  assert.deepEqual((mergeFigure(next, now, now).figure.acquaintance as Acquaintance).souls, GUEST.souls);
});
