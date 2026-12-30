// Eine Seite der Demo, in deren Foyer sich der Brunnen mit dem Putto auflöst (aufloesen.mjs). Kein Raum im Repo hat so einen Eintrag:
// Er kommt erst auf dem Weg zum Browser in die Daten dieser einen Seite. Ohne ihn lädt dieselbe Seite wie im Spiel, zum Vergleich.
import fs from "node:fs";
import path from "node:path";
import { openPage } from "../tools/lib/browser.mjs";
import { ROOT } from "../tools/lib/alias.mjs";

export const ENTRY = "brunnen-zerfaellt", FLAG = "test.brunnen-weg", HOTSPOT = "hotspot-brunnen", SEC = 4;

/** Eintrag und Signal, dazu setzt „Ansehen“ am Brunnen das Flag: So geht der Lauf den ganzen Weg durch Kern und Bühne. */
const CHANGED = {
  "world3d/foyer/effekte.json": (room) => {
    room.dissolves = { [ENTRY]: { asset: "brunnen", to: "staub", from: "oben", sec: SEC } };
    room.signals["test-weg"] = { when: { flag: FLAG }, drives: [{ do: "dissolve", dissolve: ENTRY }] };
  },
  "content3d/rooms/foyer/room.json": (room) => { room.hotspots[HOTSPOT].verbs.look = [{ type: "setFlag", flag: FLAG }]; },
};

/**
 * Anhänge an Module der Seite, denn beim Laden gibt es `window.__spiel` noch nicht. `__drawn` zählt vom Aufbau an, wie oft ein Netz des
 * Brunnens gezeichnet wird. Das Aufwärmen blendet Verborgenes kurz ein, zeichnet aber an der Seite vorbei: Das zählt getrennt in `__warm`.
 */
const hidden = (name) => `{ const run = ${name}; ${name} = (...args) => { window.__unseen = (window.__unseen ?? 0) + 1; try { return run(...args); } finally { window.__unseen--; } }; }`;
const SPIES = {
  "src/world/warmPass.ts": ["deeper", hidden("deeper")],
  "src/render/unseen.ts": ["drawUnseen", hidden("drawUnseen")],
  "src/world/dissolves.ts": ["createDissolves", `{ const make = createDissolves;
    createDissolves = (...args) => {
      const made = make(...args), root = args[2].asset("brunnen");
      if (args[0].id === "foyer" && root) {
        window.__drawn = window.__warm = 0;
        root.traverse((o) => { if (!o.isMesh) return; const before = o.onBeforeRender; o.onBeforeRender = function (...a) { if (window.__unseen) window.__warm++; else window.__drawn++; return before.apply(this, a); }; });
      }
      return made;
    }; }`],
};

async function withEntry(page) {
  const seen = new Set();
  for (const [file, change] of Object.entries(CHANGED)) await page.route((url) => url.pathname.endsWith(`/${file}`), (route) => {
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
    change(json);
    seen.add(file);
    const text = JSON.stringify(json), raw = new URL(route.request().url()).searchParams.has("raw");
    return route.fulfill({ contentType: "text/javascript", body: `export default ${raw ? JSON.stringify(text) : text};` });
  });
  for (const [file, [name, more]] of Object.entries(SPIES)) await page.route((url) => url.pathname.endsWith(`/${file}`), async (route) => {
    const response = await route.fetch(), code = await response.text();
    if (!code.includes(`function ${name}(`)) throw new Error(`${file} hat kein ${name} mehr, SPIES in dissolvePage.mjs anpassen`);
    seen.add(file);
    return route.fulfill({ response, body: `${code}\n${more}` });
  });
  return () => { const missing = [...Object.keys(CHANGED), ...Object.keys(SPIES)].filter((file) => !seen.has(file)); if (missing.length) throw new Error(`Die Seite hat ${missing.join(", ")} nicht geladen, der Eintrag fehlt`); };
}

/** `entry`: mit dem Eintrag. Die Uhr steht danach still, die Kamera zeigt den Brunnen. */
export async function openFountain(browser, base, { entry, flags = [], query }) {
  let check = () => {};
  const { page, errors } = await openPage(browser, `${base}index.html?ui=0&room=foyer&at=850,1200&flags=${["foyer.intro-gesehen", ...flags].join(",")}&${query}`, {
    width: 1920, height: 1080, timeout: 240_000, prepare: async (p) => { if (entry) check = await withEntry(p); },
  });
  if (errors.length) throw new Error(errors[0]);
  check();
  await page.evaluate(() => {
    const { game } = window.__spiel, { camera, stage } = game.ctx, root = stage.active.asset("brunnen").root, V = camera.position.constructor;
    const from = root.localToWorld(new V(-1.9, 2.1, -3.4)), to = root.localToWorld(new V(0, 1.0, 0));
    game.setShot(() => { camera.position.copy(from); camera.lookAt(to); camera.fov = 38; camera.updateProjectionMatrix(); });
    window.__k3d.setTime(120); // später als jedes Laden, sonst stünde die Uhr je Seite anders
  });
  return { page, errors };
}
