// Figur im Schatten im Browser (FA-E-96): `npm run e2e:schatten`, mit `-- --backend webgl` in WebGL2. Die Spielfigur wird im Foyer der Demo
// verborgen und durch Licht wieder gezeigt, danach noch einmal, und dann bricht die Tusche aus Angst. Rot, wenn dabei auch nur ein Programm entsteht: Dann stockte das Bild im Spiel genau dort.
// Den Eintrag dazu gibt es nur im Test, er kommt auf dem Weg zum Browser in die Daten dieser Seite. `--shots <ordner>` speichert die Bilder.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../tools/lib/alias.mjs";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";
import { countPrograms } from "./programs.mjs";

const FILE = "world3d/foyer/effekte.json", FLAG = "test.schatten", FEAR = "test.angst";
/** Bilder zu 1/60 s: länger als das Auftragen (1,5 s) und das Ende durch Licht (0,9 s) oder Angst (2,4 s), siehe src/materials/shadeState.ts */
const RUN = { hide: 100, show: 65, fear: 160 };

/** `seen` sagt, ob die Seite die Datei mit dem Eintrag wirklich geladen hat. */
const withEntry = async (page, seen) => page.route((url) => url.pathname.endsWith(`/${FILE}`), (route) => {
  const room = JSON.parse(fs.readFileSync(path.join(ROOT, FILE), "utf8")), text = JSON.stringify({ ...room, shades: { test: { actor: "player", when: { flag: FLAG }, fear: { flag: FEAR } } } });
  seen.add(FILE);
  return route.fulfill({ contentType: "text/javascript", body: `export default ${new URL(route.request().url()).searchParams.has("raw") ? JSON.stringify(text) : text};` });
});

/** Setzt oder löscht das Flag und rechnet Bild für Bild weiter. Sagt, wie viele Netze der Figur in der Mitte des Laufs und danach die Tusche tragen, und wie viele Splitter dabei fielen. */
const run = (page, hidden, frames) => page.evaluate(async ([flag, on, n]) => {
  let shards = 0;
  const { game } = window.__spiel, { flags } = game.ctx.host.runtime.state, { root } = game.ctx.actor("player"), before = window.__programs;
  const worn = () => { let count = 0; root.traverse((o) => { if (o.isMesh && o.userData.shade && o.material.name.endsWith("-schatten")) count++; }); return count; };
  if (on) flags.add(flag); else flags.delete(flag);
  const fallen = () => { let count = 0; game.ctx.stage.active.group.traverse((o) => { if (o.name === "flocken" && o.visible) count += o.geometry.instanceCount; }); return count; };
  let middle = 0;
  for (let i = 0; i < n; i++) { await new Promise(requestAnimationFrame); game.step(1 / 60); if (i === Math.floor(n / 3)) middle = worn(); shards = Math.max(shards, fallen()); }
  return { middle, end: worn(), shards, programs: window.__programs - before };
}, [FLAG, hidden, frames]);

async function check({ page, errors }, { expect, shot }) {
  await page.evaluate(() => { window.__k3d.setTime(120); return window.__k3d.settle(60); }); // Ab hier läuft die Uhr nur noch mit `game.step`.
  await shot(page, "vorher");
  await countPrograms(page);
  const hide = await run(page, true, RUN.hide);
  await shot(page, "verborgen");
  const show = await run(page, false, RUN.show);
  await shot(page, "danach");
  expect("Das Flag verbirgt die Figur", hide.middle > 3 && hide.end === hide.middle, `${hide.end} Netze tragen die Tusche`);
  expect("Beim Verbergen entsteht kein Programm", hide.programs === 0, hide.programs);
  expect("Ohne Flag kommt sie durch Licht zurück", show.middle > 3 && show.end === 0, `${show.middle} Netze in der Mitte, danach ${show.end}`);
  expect("Beim Aufdecken entsteht kein Programm", show.programs === 0, show.programs);
  expect("Durch Licht fällt kein Splitter", show.shards === 0, show.shards);
  await run(page, true, RUN.hide);
  await page.evaluate((flag) => void window.__spiel.game.ctx.host.runtime.state.flags.add(flag), FEAR);
  const fear = await run(page, false, RUN.fear);
  await shot(page, "angst");
  expect("Aus Angst bricht die Tusche, danach ist die Figur ganz da", fear.middle > 3 && fear.end === 0, `${fear.middle} Netze in der Mitte, danach ${fear.end}`);
  expect("Dabei fallen Splitter", fear.shards > 20, fear.shards);
  expect("Beim Zerbrechen entsteht kein Programm", fear.programs === 0, fear.programs);
  expect("Keine Fehler in der Konsole", errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 600) || "keine");
}

async function main() {
  const { backend = "webgpu", quality = "hoch", shots } = parseArgs(process.argv.slice(2), { backend: "wert", quality: "wert", shots: "wert" }), failed = [], seen = new Set();
  const server = await startServer(), browser = await launch();
  const test = {
    expect(what, ok, found) { console.log(`${ok ? "ok  " : "ROT "} ${what}: ${found}`); if (!ok) failed.push(what); },
    async shot(page, name) { if (!shots) return; fs.mkdirSync(shots, { recursive: true }); await page.screenshot({ path: path.join(shots, `${backend}-${name}.png`) }); },
  };
  try {
    const opened = await openPage(browser, `${server.base}index.html?ui=0&room=foyer&at=850,1000&flags=foyer.intro-gesehen&quality=${quality}&backend=${backend}&gfx=output:1080p,upscale:native`, {
      width: 1920, height: 1080, timeout: 240_000, prepare: (page) => withEntry(page, seen),
    });
    if (!seen.has(FILE)) throw new Error(`Die Seite hat ${FILE} nicht geladen, der Eintrag fehlt`);
    await check(opened, test);
  } finally { await browser.close(); await server.close(); }
  console.log(failed.length ? `e2e:schatten: ${failed.length} rot (${backend}, ${quality})` : `e2e:schatten: grün (${backend}, ${quality})`);
  return failed.length ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.stack}`); process.exit(1); });
