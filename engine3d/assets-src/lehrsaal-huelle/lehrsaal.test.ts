// Läden, Fenster und Tür des Lehrsaals: Was die Bilder nicht zeigen, wenn es sich um ein paar Zentimeter verschiebt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LAP, LEAF } from "../lehrsaal-fenster-1/shutter.ts";
import { DOOR, POST, WINDOW } from "./measures.ts";

type Pose = { type: string; node: string; a: { ry?: number }; b: { ry?: number } };
const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel1/world3d/lehrsaal/${path}`, import.meta.url), "utf8"));
const motions = read("laeden.json").motions as Record<string, Pose>;

test("FA-E-40 Offene Läden zweier Fenster stoßen nicht aneinander und nicht an den Ständer", () => {
  /** Spitze des offenen Ladens in der Ansicht von oben: x und Abstand zur Wand */
  const tip = (n: number, side: "links" | "rechts") => {
    const turn = Math.abs(motions[`laden-${n}-${side}`].a.ry!) * (Math.PI / 180), s = side === "links" ? -1 : 1;
    return WINDOW.x[n - 1] + s * (WINDOW.half + LAP - Math.cos(turn) * LEAF.w);
  };
  for (const n of [1, 2]) assert.ok(tip(n + 1, "links") - tip(n, "rechts") > 0.06, `Fenster ${n} und ${n + 1}`);
  for (const [i, x] of [2.925, 4.775, 6.58].entries()) assert.ok(x - POST.w / 2 > WINDOW.x[i] + WINDOW.half + LAP, `Ständer ${i}`);
});

test("FA-E-40 Geschlossene Läden treffen sich in der Mitte ohne sich zu durchdringen", () => {
  const gap = 2 * (WINDOW.half + LAP - LEAF.w);
  assert.ok(gap > 0 && gap < 0.01, String(gap));
});

test("FA-E-40 Fenster und Tür stehen dort, wo Hülle und Raum sie erwarten", () => {
  const assets = read("base.json").assets as { id: string; at: [number, number] }[], at = (id: string) => assets.find((a) => a.id === id)!.at;
  for (const [i, x] of WINDOW.x.entries()) assert.equal(at(`lehrsaal-fenster-${i + 1}`)[0] / 200, x);
  assert.equal(at("tuer-lehrsaal")[1] / 200, DOOR.z);
});
