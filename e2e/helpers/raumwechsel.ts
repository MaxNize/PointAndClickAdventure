// Helfer der E2E-Tests zum Raumwechsel (FA-E-16): Effekt `changeRoom` über den DEV-Testzugang und die Spawns der
// Testräume, gelesen aus room.json. Keine Spec-Datei, damit Playwright hier keine Tests sucht.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page } from "@playwright/test";

export type Result = { ok: true } | { ok: false; error: { code: string; message: string } };
type EffectWindow = { __engine?: { runEffects(effects: unknown): Result } };
export type Spawn = { x: number; y: number; facing: string };

/** Pfad einer Datei unter e2e/fixtures/content, z. B. `content/rooms/nebenraum/room.json`. */
export const fixturePath = (file: string) => fileURLToPath(new URL(`../fixtures/${file}`, import.meta.url));

/** Spawn `spawn` aus room.json des Raums `room`. */
export function spawnOf(room: string, spawn: string): Spawn {
  const def = JSON.parse(fs.readFileSync(fixturePath(`content/rooms/${room}/room.json`), "utf8")) as { spawns: Record<string, Spawn> };
  const at = def.spawns[spawn];
  if (!at) throw new Error(`e2e.spawn_missing: Spawn „${spawn}“ fehlt in ${room}/room.json`);
  return at;
}

export const runEffects = (page: Page, effects: unknown) =>
  page.evaluate((list) => (window as unknown as EffectWindow).__engine!.runEffects(list), effects);

/** Führt `changeRoom` aus und wartet, bis genau dieser Raum im DOM steht. */
export async function changeRoom(page: Page, room: string, spawn: string): Promise<void> {
  expect(await runEffects(page, [{ type: "changeRoom", room, spawn }])).toEqual({ ok: true });
  await expect(page.locator(`svg[data-room="${room}"]`)).toBeVisible();
  await expect(page.locator("svg[data-room]")).toHaveCount(1);
}
