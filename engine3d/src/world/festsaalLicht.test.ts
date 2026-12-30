// Licht und Zeiten im Festsaal: Regen in Woche 6, Sommernacht am Ende des Jahres. Lampe und Name auf dem Tisch gehen immer zusammen.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { LAMPS, namePlace, TABLE } from "../../assets-src/festsaal-lampen/plan.ts";
import { ROOT } from "../../tools/lib/alias.mjs";

type Drive = { do: string; node?: string; light?: string };
type Signal = { when: Parameters<typeof evalCondition>[0]; drives: Drive[] };
type V3 = [number, number, number];
type Light = { color: string; layer?: string; bake?: string; position?: V3; target?: V3; angle?: number };
const read = <T>(name: string) => JSON.parse(readFileSync(`${ROOT}kapitel1/world3d/festsaal/${name}.json`, "utf8")) as T;
const own = read<{ signals: Record<string, Signal> }>("lampen").signals, scenes = read<{ signals: Record<string, Signal> }>("szenen").signals, { lights } = read<{ lights: Record<string, Light> }>("lights");
const HELPED = Object.keys(scenes).filter((n) => n.startsWith("lampe-")).map((n) => n.slice(6)), FEST = "k1.s2.w20";
const on = (when: Signal["when"], flags: string[]) => evalCondition(when, { flags: new Set(flags), inventory: new Map() });
const running = (flags: string[]) => Object.values(own).filter(({ when }) => on(when, flags)).flatMap(({ drives }) => drives);
const STATES = [[], [FEST], [FEST, ...HELPED.map((n) => `rettung.${n}`)], ...HELPED.map((n) => [FEST, `rettung.${n}`]), ...HELPED.map((n) => [`rettung.${n}`])];

test("FA-E-40: Lampe und Name auf dem Tisch haben in jedem Spielstand denselben Zustand", () => {
  assert.equal(HELPED.length, 9);
  for (const flags of STATES) for (const { id } of LAMPS) {
    const lamp = scenes[`lampe-${id}`], name = own[`name-${id}`];
    assert.equal(lamp ? on(lamp.when, flags) : true, name ? on(name.when, flags) : true, `${id} bei ${flags.join(", ") || "keinem Flag"}`);
  }
  for (const id of HELPED) assert.deepEqual(own[`name-${id}`]!.drives, [{ do: "show", node: `part:name-${id}` }, { do: "light", light: `schein-${id}` }, { do: "light", light: `balken-${id}` }]);
});

test("FA-E-34: Jede Lampe scheint auf den Tisch und auf den Balken, und wer sich schalten lässt, hat dafür eine eigene Schicht", () => {
  for (const { id, at: [x, , z] } of LAMPS) for (const kind of ["schein", "balken"]) {
    const { layer, position } = lights[`${kind}-${id}`]!;
    assert.deepEqual([position![0], position![2], layer], [x, z, HELPED.includes(id) ? `lampe-${id}` : undefined], `${kind}-${id}`);
  }
});

test("FA-E-34: Jede Lampe hat ihre eigene Insel auf dem Tisch: Der eigene Name liegt darin, bis zur nächsten Reihe wird es dunkel", () => {
  // Kreis, den der Kegel auf der Platte trifft: Mitte und Halbmesser
  const pools = LAMPS.map((lamp) => {
    const { position: [x, y, z], target: [tx, ty, tz], angle } = lights[`schein-${lamp.id}`] as Required<Light>, k = (y - TABLE.y) / (y - ty);
    return { lamp, x: x + (tx - x) * k, z: z + (tz - z) * k, r: (y - TABLE.y) * Math.tan((angle * Math.PI) / 180) };
  });
  for (const { lamp, x, z, r } of pools) {
    const [nx, nz] = namePlace(lamp);
    assert.ok(Math.hypot(nx - x, nz - z) < 0.6 * r, `${lamp.id}: Name am Rand der Insel`);
    for (const next of pools) if (Math.abs(next.z - z) > 0.1 && Math.abs(next.x - x) < 1.5) assert.ok(Math.abs(next.z - z) - next.r - r > 0.15, `${lamp.id} und ${next.lamp.id} fließen ineinander`);
  }
});

test("FA-E-40: Der Festschmuck ist nur am Fest zu sehen, die Post nur davor", () => {
  const shown = (flags: string[]) => running(flags).filter((d) => d.do === "show" && /^part:(fest|kuchen|post)$/.test(d.node!)).map((d) => d.node!.slice(5)).sort();
  for (const flags of STATES) assert.deepEqual(shown(flags), flags.includes(FEST) ? ["fest", "kuchen"] : ["post"], flags.join(", "));
});

test("FA-E-34: Zu jeder Zeit ist genau eine der Schichten Regen und Sommernacht an, und die Aussicht passt dazu", () => {
  for (const flags of STATES) {
    const drives = running(flags), layers = new Set<string | undefined>(drives.flatMap((d) => (d.do === "light" ? [lights[d.light!]!.layer] : [])).filter((l) => l === "regen" || l === "sommernacht"));
    const view = drives.filter((d) => d.do === "show" && d.node!.startsWith("part:aussicht-")).map((d) => d.node!.slice("part:aussicht-".length));
    assert.deepEqual([[...layers], view], [[flags.includes(FEST) ? "sommernacht" : "regen"], [...layers]]);
    for (const [name, { layer }] of Object.entries(lights)) if (layer && layers.has(layer)) assert.ok(drives.some((d) => d.light === name), `${name} geht nicht mit seiner Schicht an`);
  }
});

test("FA-E-34: Warm sind nur Lampen und Kerzen, alles vom Fenster ist blauer als rot", () => {
  const red = (hex: string) => parseInt(hex.slice(1, 3), 16), blue = (hex: string) => parseInt(hex.slice(5, 7), 16);
  const warm = Object.entries(lights).filter(([, l]) => red(l.color) > blue(l.color)).map(([n]) => n);
  assert.deepEqual(warm.filter((n) => !/^(schein-|balken-|kuchen|figuren-lampen)/.test(n)), []);
  assert.deepEqual(Object.keys(lights).filter((n) => /^(fenster|himmel|dach|saum-)/.test(n) && warm.includes(n)), []);
  assert.equal(warm.filter((n) => n.startsWith("schein-")).length, LAMPS.length);
});

test("FA-E-40: Der Koffer steht offen oder zu auf der Tafel, nie beides, und am Fest gar nicht", () => {
  const { parts } = JSON.parse(readFileSync(`${ROOT}kapitel1/content/rooms/festsaal/room.json`, "utf8")) as { parts: Record<string, { visibleIf: Signal["when"] }> }, moved = read<{ parts: Record<string, { drives: Drive[] }> }>("moebel").parts;
  const { nodes } = JSON.parse(readFileSync(`${ROOT}assets-out/festsaal-koffer.report.json`, "utf8")) as { nodes: string[] };
  for (const id of ["koffer-offen", "koffer-zu"]) { assert.deepEqual(moved[id]!.drives, [{ do: "show", node: `part:${id}` }]); assert.ok(nodes.includes(`part:${id}`)); }
  const shown = (flags: string[]) => Object.keys(moved).filter((id) => on(parts[id]!.visibleIf, flags));
  assert.deepEqual([[], ["k1.r07.geloest", "rettung.salus"], [FEST], [FEST, "k1.r07.geloest", "rettung.salus"]].map(shown), [["koffer-offen"], ["koffer-zu"], [], []]);
});

test("FA-E-40: Am Fest hat jede Figur zwei kühle Lichtkanten, vom Fenster und von hinten rechts, davor nur die vom Fenster", () => {
  const seams = Object.entries(lights as Record<string, Light & { figures?: boolean }>).filter(([n]) => n.startsWith("saum-")), [cx, , cz] = lights["saum-fenster"]!.target!;
  assert.deepEqual(seams.map(([n, { figures }]) => [n, figures]), [["saum-fenster", true], ["saum-rechts", true]]);
  const { position } = lights["saum-rechts"]!;
  assert.ok(position![0] > cx + 3 && position![2] < cz, "kommt nicht von hinten rechts");
  for (const flags of STATES) assert.equal(running(flags).some((d) => d.light === "saum-rechts"), flags.includes(FEST), flags.join(", "));
});
