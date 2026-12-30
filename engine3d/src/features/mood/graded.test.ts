// Die Regie erfährt, wie hell die Bildstimmung ist (FA-E-41): Unter Schwarz springt die Kamera, statt zu fahren (features/director).
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { DARK } from "../../world/darkEnd.ts";
import type { ViewState, WorldContext } from "../../world/context.ts";

// Die Dateien des Spiels liest erst der Bau ein. Hier genügt eine schwarze Stimmung wie die der Kapitel.
const FILES = `export const readEffectFiles = () => ({ "world3d/effekte/stimmungen.json": { schemaVersion: 1, moods: { schwarz: { exposure: 0.0001 } } } });`;
registerHooks({ resolve: (name, context, next) => (name.endsWith("/worldFiles.ts") ? { url: `data:text/javascript,${encodeURIComponent(FILES)}`, shortCircuit: true } : next(name, context)) });

test("FA-E-41: Die Stimmung schreibt ihre Belichtung für die Regie, unter Schwarz liegt sie unter der Grenze", async (t) => {
  const before = globalThis.location;
  Object.assign(globalThis, { location: { search: "" } });
  t.after(() => { Object.assign(globalThis, { location: before }); });
  const moods = new Map<string, number>(), view = {} as ViewState, value = () => ({ value: 1 });
  const { default: mood } = await import("./index.ts");
  const feature = mood({
    stage: { active: { id: "raum", world: {}, drives: { moods } } }, host: { runtime: { state: { flags: new Set() } } }, view,
    pipeline: { controls: { bloomStrength: value(), vignette: value(), aoStrength: value() }, setGrading() {} }, events: { on: () => () => {} },
  } as unknown as WorldContext);
  feature.update!({ dt: 0, time: 0 });
  assert.equal(view.graded, 1);
  moods.set("schwarz", 1);
  feature.update!({ dt: 0, time: 0 });
  assert.ok(view.graded! <= DARK, `${view.graded}`);
});
