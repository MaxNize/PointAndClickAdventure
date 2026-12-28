import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { INVENTORY_LABELS } from "@engine/core/interaction/items/itemMenu.ts";
import { cursorSize, cursorSvg, ICONS, iconMask, type IconName } from "./icons.ts";
import { nextIndex } from "./useKeys.ts";

test("FA-E-38: Pfeiltasten laufen im Kreis und beginnen am nahen Ende", () => {
  assert.deepEqual([nextIndex(-1, 1, 4), nextIndex(-1, -1, 4), nextIndex(3, 1, 4), nextIndex(0, -1, 4), nextIndex(1, 1, 4)], [0, 3, 0, 3, 2]);
});

test("FA-E-38: Zeiger bleiben unter 64 Punkten, ihr Treffpunkt liegt im Bild", () => {
  assert.equal(cursorSize(720), 32);
  assert.equal(cursorSize(1440), 48);
  assert.ok(cursorSize(4000) <= 64);
  for (const name of Object.keys(ICONS) as IconName[]) {
    assert.ok(ICONS[name].spot.every((v) => v >= 0 && v <= 24), name);
    assert.doesNotMatch(cursorSvg(name, 32), /undefined|NaN/);
    assert.match(iconMask(name), /^url\("data:image\/svg\+xml,/);
  }
});

test("FA-E-78: jeder Eintrag im Inventar-Menü hat ein eigenes Zeichen", () => {
  const css = fs.readFileSync(new URL("./styles/menu.css", import.meta.url), "utf8");
  for (const action of Object.keys(INVENTORY_LABELS)) assert.match(css, new RegExp(`\\[data-entry="${action}"\\][^{]*\\{ --glyph: var\\(--icon-`), action);
});
