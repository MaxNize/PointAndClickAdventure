import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { CLICK, FIT } from "./aufbau.ts";

type Pose = { type: string; node: string; a: Record<string, number>; b: Record<string, number> };
type Drive = { do: string; motion?: string; node?: string };
const file = new URL("../../hauptspiel/world3d/pruefungssaal/pruefungstisch.json", import.meta.url);
const { motions, parts } = JSON.parse(fs.readFileSync(file, "utf8")) as { motions: Record<string, Pose>; parts: Record<string, { drives: Drive[] }> };
const HEADS = { "kupfer-kopf-zinn": "kupfer-zinnkopf", "kupfer-kopf-kupfer": "kupfer-kupferkopf", "zinn-kopf-kupfer": "zinn-kupferkopf", "zinn-kopf-zinn": "zinn-zinnkopf" };
const SEAMS = { "kupfer-naht": "kupfer-zinnkopf", "zinn-naht-fremd": "zinn-kupferkopf", "zinn-naht": "zinn-zinnkopf" };
const lean = (p: Record<string, number>) => Math.hypot(p.rx ?? 0, p.rz ?? 0);

test("FA-E-33: Jeder Kopf passt in den Hals aus seinem Metall und nicht in den anderen", () => {
  const corner = FIT.zinn.head / Math.cos(Math.PI / 8);
  assert.ok(FIT.kupfer.head < FIT.kupfer.hole && FIT.kupfer.hole - FIT.kupfer.head < 0.003, "Perlenkranz im Blütenkragen");
  assert.ok(FIT.zinn.head < FIT.zinn.hole && FIT.zinn.hole - FIT.zinn.head < 0.006, "Platte in der achteckigen Fassung");
  assert.ok(corner > FIT.kupfer.hole, "Die Ecken der Zinnplatte stoßen am runden Kragen an");
});

test("FA-E-33: Ein loser Kopf sitzt schief, eine Naht richtet ihn gerade", () => {
  for (const [part, pivot] of Object.entries(HEADS)) {
    const mine = Object.entries(motions).filter(([, m]) => m.node === `pivot:${pivot}`);
    assert.ok(mine.some(([name, m]) => !name.endsWith("-setzt") && lean(m.a) >= 3), `${part} steht lose gerade`);
    assert.ok(parts[part]!.drives.some((d) => d.do === "show" && d.node === `part:${part}`), `${part} wird nie ausgeblendet`);
  }
  for (const [part, pivot] of Object.entries(SEAMS)) {
    const pose = parts[part]!.drives.find((d) => d.do === "pose");
    assert.equal(motions[pose!.motion!]!.node, `pivot:${pivot}`);
    assert.equal(lean(motions[pose!.motion!]!.b), 0, `${part} richtet den Kopf nicht gerade`);
  }
});

test("FA-E-33: Ohne gebaute Figur steht ein Ersatzkasten mit demselben Klickkörper da", () => {
  type Grey = { id: string; grey?: { box: number[]; hotspot?: string }[] };
  const { assets } = JSON.parse(fs.readFileSync(new URL("base.json", file), "utf8")) as { assets: Grey[] };
  for (const id of ["kupferfigur", "zinnfigur"]) {
    const boxes = assets.find((a) => a.id === id)!.grey?.map(({ box, hotspot }) => ({ box, hotspot }));
    assert.deepEqual(boxes, [{ box: [...CLICK], hotspot: `hotspot-${id}` }], id);
  }
});
