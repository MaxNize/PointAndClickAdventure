// Alte Spielstände mit Flags, die ein umgebautes Rätsel nicht mehr setzt (FA-E-66): Sie laden auf dem echten Weg, samt Datei, Prüfung und Start.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { ROOT } from "../../../tools/lib/alias.mjs";
import { GAMES } from "../../../tools/lib/games.mjs";
import { readWays } from "../../../tools/lib/ways.mjs";
import { loadGame } from "../../world/loadGame.ts";
import { placeOfStart, setBeginning } from "../beginning.ts";
import { fitState } from "./fit.ts";
import { readRecord } from "./record.ts";
import { recordOf } from "./testing.ts";

/** Setzte das frühere Kesselrätsel K1-R06. Kein Inhalt kennt sie mehr. */
const OLD = ["hitze", "zutat-1", "zutat-2", "zutat-3"].map((name) => `k1.r06.${name}`);

for (const id of ["kapitel2", "kapitel3"] as const) test(`FA-E-66: Jeder Stand aus ${id} lädt auch mit den Flags des früheren Kesselrätsels`, () => {
  const { content, layer } = loadGame(GAMES[id]!), starts = readWays(`${ROOT}/${id}/wege`).filter(({ way }) => way.from);
  assert.ok(starts.length > 10);
  for (const { name, way } of starts) {
    const state = { schemaVersion: 1, inventory: [], ...way.from, flags: [...new Set([...(way.from!.flags ?? []), ...OLD])] } as unknown as SavedState;
    const read = readRecord(JSON.stringify(recordOf(state)), "demo");
    assert.ok(read.ok, name);
    const fit = fitState(content, read.record.state);
    assert.ok(fit.ok, name);
    const rt = createRuntime(content, placeOfStart(content, { saved: fit.state }));
    setBeginning(rt, { flags: [], items: [], saved: fit.state }, layer);
    assert.deepEqual([rt.state.room, OLD.filter((flag) => !rt.state.flags.has(flag))], [state.room, []], name);
  }
});
