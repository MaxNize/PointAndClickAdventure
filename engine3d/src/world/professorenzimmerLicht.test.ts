import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

type Condition = { flag?: string; not?: Condition; all?: Condition[]; any?: Condition[] };
type Drive = { do: string; light?: string; node?: string; motion?: string };
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(`../../kapitel1/${file}`, import.meta.url), "utf8")) as T;
const { parts } = read<{ parts: Record<string, { visibleIf: Condition }> }>("content/rooms/professorenzimmer/room.json");
const drives = Object.assign({}, ...["lager", "werktisch"].map((file) => read<{ parts: object }>(`world3d/professorenzimmer/${file}.json`).parts)) as Record<string, { drives: Drive[] }>;
const { lights } = read<{ lights: Record<string, { layer?: string; color: string; bake?: string; figures?: boolean }> }>("world3d/professorenzimmer/lights.json");
const holds = (c: Condition, on: ReadonlySet<string>): boolean => (c.flag !== undefined ? on.has(c.flag) : c.not ? !holds(c.not, on) : c.all ? c.all.every((d) => holds(d, on)) : (c.any ?? []).some((d) => holds(d, on)));
const partOf = (hit: (d: Drive) => boolean): string => Object.entries(drives).find(([, p]) => p.drives.some(hit))![0];
const FLAGS = ["k1.r01.gehoert", "k1.r01.hausmeister", "k1.r01.aufgeschlossen", "k1.r01.tuer-auf", "k1.r01.geloest", "k1.r01.schief"];
const states = Array.from({ length: 2 ** FLAGS.length }, (_, n) => new Set(FLAGS.filter((_, i) => n & (1 << i))));

test("FA-E-41: Professorenzimmer: Das Licht aus der Tür ist genau an, solange sie offen steht, der Spalt genau dann aus", () => {
  const [open, gap] = ["lagerschein", "tuerspalt"].map((light) => partOf((d) => d.light === light));
  for (const on of states) {
    assert.equal(holds(parts[open].visibleIf, on), on.has("k1.r01.tuer-auf"), [...on].join());
    assert.equal(holds(parts[gap].visibleIf, on), !on.has("k1.r01.tuer-auf"), [...on].join());
  }
  assert.equal(partOf((d) => d.motion === "lagertuer"), open, "Blatt und Licht hängen am selben Raumteil");
});
test("FA-E-41: Professorenzimmer: Das Auge ist nie zugleich mit der offenen Lagertür zu sehen und nach der Lösung fort", () => {
  const eye = parts[partOf((d) => d.node === "part:auge")].visibleIf;
  for (const on of states) if (on.has("k1.r01.tuer-auf") || on.has("k1.r01.geloest")) assert.ok(!holds(eye, on), [...on].join());
  assert.ok(holds(eye, new Set()));
});
test("FA-E-41: Professorenzimmer: Der krumme Schlüssel liegt genau nach dem falschen Kleben auf dem Tisch, bis das Rätsel gelöst ist", () => {
  const { visibleIf } = parts[partOf((d) => d.do === "show" && d.node === "part:schluessel-krumm")];
  for (const on of states) assert.equal(holds(visibleIf, on), on.has("k1.r01.schief") && !on.has("k1.r01.geloest"), [...on].join());
});
test("FA-E-34: Professorenzimmer: Je Schicht nur eine Sorte Licht, Silber oder Feuer", () => {
  const kinds = new Map<string, Set<string>>();
  for (const { layer = "ruhe", color, bake, figures } of Object.values(lights)) {
    if (figures || bake === "none") continue;
    const warm = parseInt(color.slice(1, 3), 16) > parseInt(color.slice(5, 7), 16);
    kinds.set(layer, (kinds.get(layer) ?? new Set()).add(warm ? "Feuer" : "Silber"));
  }
  for (const [layer, sorts] of kinds) assert.equal(sorts.size, 1, `${layer}: ${[...sorts].join(" und ")}`);
});
