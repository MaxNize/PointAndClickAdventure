import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ROOT } from "../../../tools/lib/alias.mjs";
import type { ComposedRoom } from "../../world/room3d.ts";
import { rooms } from "../../world/testWorld.ts";
import { lightRooms } from "./rooms.ts";
import { readLight } from "./shared.ts";

const LIT = ["buehne", "foyer", "galerie", "maschinenraum", "werkstatt"];

test("FA-E-39: Räume mit Licht kommen aus den Weltdaten, mit genau den Werten aus ihrer Datei", () => {
  const file = (id: string) => JSON.parse(readFileSync(`${ROOT}world3d/${id}/lights.json`, "utf8")) as Parameters<typeof readLight>[1];
  // Das Schema darf beim Lesen nichts ergänzen: Mit denselben Werten wird auch das Licht gebacken.
  assert.deepEqual(lightRooms(rooms), LIT.map((id) => readLight(id, file(id))));
});

test("FA-E-39: ein Raum ohne „look“ behält das Graukastenlicht", () => {
  const dark = structuredClone(rooms.get("galerie")!.room);
  delete dark.look;
  assert.deepEqual(lightRooms([["zimmer", { room: dark, origins: new Map() } satisfies ComposedRoom], ["galerie", rooms.get("galerie")!]]).map((r) => r.room), ["galerie"]);
});
