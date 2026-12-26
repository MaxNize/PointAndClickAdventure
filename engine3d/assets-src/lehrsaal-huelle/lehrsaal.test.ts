// Läden, Fenster und Tür des Lehrsaals: Was die Bilder nicht zeigen, wenn es sich um ein paar Zentimeter verschiebt.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LATE, leafAt, SECONDS, shutClip, slatAt, wingAt } from "../lehrsaal-fenster-1/shut.ts";
import { FAN, LEAF, slatTurn } from "../lehrsaal-fenster-1/shutter.ts";
import { DOOR, WINDOW } from "./measures.ts";

const read = (path: string) => JSON.parse(readFileSync(new URL(`../../kapitel1/world3d/lehrsaal/${path}`, import.meta.url), "utf8"));
/** Dicke eines Flügels samt Leisten und Bändern, Breite des Fensterrahmens und Vorderseite des Rahmens (window.ts) */
const DEEP = LEAF.thick + 0.021, FRAME = 0.055, SASH = WINDOW.sash + 0.035;

test("FA-E-40 Offene Läden liegen in der Laibung: nicht im Stein, nicht im Rahmen, nicht im Saal", () => {
  const packet = 2 * DEEP + LEAF.gap;
  assert.ok(DEEP < LEAF.inset, "der äußere Flügel steckt im Gewände");
  assert.ok(packet - DEEP + LEAF.inset < WINDOW.half * 0.2, "die Läden verdecken mehr als ein Fünftel je Seite");
  assert.ok(LEAF.z - LEAF.heel > SASH, "der Laden stößt an den Rahmen");
  assert.ok(LEAF.z + LEAF.w < 0.1, "der Laden steht in den Saal");
});

test("FA-E-40 Geschlossen bleibt keine Fuge, durch die Licht fällt", () => {
  const gap = 2 * (WINDOW.half - LEAF.inset - 2 * LEAF.w - 0.002);
  assert.ok(gap > 0 && gap < 0.01, `Stoß in der Mitte: ${gap}`);
  assert.ok(LEAF.inset - LEAF.heel < FRAME - 0.02, "am Gewände deckt der Rahmen die Fuge nicht");
  assert.equal(Math.abs(slatTurn(1, FAN.slats - 1)) + FAN.step, 90);
  assert.ok(FAN.z - (FAN.slats - 1) * FAN.pitch > SASH, "der Fächer steckt im Rahmen");
});

test("FA-E-40 Verdunkeln: erst klappt der Flügel auf, dann schlägt der Laden zu, zuletzt schließt der Fächer", () => {
  assert.ok(wingAt(0.36) < 0.2 && leafAt(0.36) > 0.85, "der Laden fällt zu, bevor der Flügel offen ist");
  const steps = Array.from({ length: 200 }, (_, i) => (i * SECONDS) / 199);
  for (const t of steps) if (wingAt(t) > 0.25) assert.ok(leafAt(t) > 0.8, `der gefaltete Flügel schlägt bei ${t.toFixed(2)} s in die Scheibe`);
  assert.ok(slatAt(LATE + 0.7, FAN.slats - 1) === 0 && slatAt(1.3, 3) > slatAt(1.3, 2) && slatAt(1.3, 2) >= slatAt(1.3, 1));
  for (const [name, value] of [["Laden", leafAt], ["Flügel", wingAt]] as const) assert.ok(Math.abs(value(0) - 1) < 1e-9 && Math.abs(value(SECONDS - LATE)) < 1e-3, name);
  assert.ok(Math.abs(slatAt(SECONDS - LATE / 3, 1) - 1) < 1e-3);
  assert.equal(shutClip().validate(), true);
});

test("FA-E-40 Jedes Fenster verdunkelt sich mit seinem eigenen Zustand", () => {
  const { parts } = read("laeden.json") as { parts: Record<string, { drives: object[] }> };
  for (const n of [1, 2, 3]) assert.deepEqual(parts[`laeden-zu-${n}`].drives[0], { do: "clip", asset: `lehrsaal-fenster-${n}`, clip: "verdunkeln", mode: "hold" });
});

test("FA-E-40 Fenster und Tür stehen dort, wo Hülle und Raum sie erwarten", () => {
  const assets = read("base.json").assets as { id: string; at: [number, number] }[], at = (id: string) => assets.find((a) => a.id === id)!.at;
  for (const [i, x] of WINDOW.x.entries()) assert.equal(at(`lehrsaal-fenster-${i + 1}`)[0] / 200, x);
  assert.equal(at("tuer-lehrsaal")[1] / 200, DOOR.z);
});
