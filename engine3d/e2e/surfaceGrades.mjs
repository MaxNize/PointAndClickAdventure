// Güten im Grafikmenü für `surface.mjs`: Jede ist wählbar, und kein Wechsel baut mehr Programme, als er muss (FA-E-98).
import { checked, GRAPHICS, menu, pick, row } from "./surfaceGraphics.mjs";

/** Alle Läufe zum Grafikmenü */
export const GRAPHICS_MENU = {
  ...GRAPHICS,
  // Jede Güte einmal, auch zurück. Nur die Verdeckung baut die Zahl ihrer Proben fest ins Programm ein.
  "grafik-gueten": Object.assign(async (page, shoot) => {
    await page.evaluate(() => window.__spiel.game.warmup.done);
    await page.evaluate(() => { window.__built = []; for (const make of ["createRenderPipeline", "createRenderPipelineAsync"]) { const original = GPUDevice.prototype[make]; GPUDevice.prototype[make] = function (d) { window.__built.push(d.label || "ohne Namen"); return original.call(this, d); }; } });
    await page.locator("[data-testid=graphics-button]").click(); await menu(page).waitFor({ timeout: 3000 });
    for (const key of ["indirect", "godrays", "ssr", "floor", "bloom", "surface"]) {
      const start = await checked(page, key), grades = (await row(page, key).locator("input").evaluateAll((all) => all.map((e) => e.value))).filter((v) => v !== "aus");
      if (grades.length < 2) throw new Error(`${key} bietet keine zwei Güten an`);
      for (const grade of [...grades, start]) {
        await page.evaluate(() => { window.__built.length = 0; });
        await pick(page, key, grade); await page.waitForTimeout(500);
        const built = await page.evaluate(() => window.__built);
        console.log(`  ${key} ${grade}: ${built.length} neue Programme`);
        if (built.length > (key === "indirect" ? 1 : 0)) throw new Error(`${key} auf ${grade} baut ${built.length} Programme: ${built.join(", ")}`);
      }
    }
    await shoot("grafik-gueten");
  }, { query: "room=foyer" }),
};
