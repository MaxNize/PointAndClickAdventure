// Startstufe im Browser: `npm run e2e:startstufe`, mit leerem Speicher. Einmal wie bei Spielern ohne Entwicklerschalter (der Name der Grafik kommt aus WebGL), einmal mit
// (er kommt aus WebGPU), einmal ohne WebGPU. Rot, wenn beide Wege eine andere Art finden, die Stufe nicht zu ihr passt oder der Name im Speicher oder in der Konsole steht.
import { launch, openPage, startServer } from "../tools/lib/browser.mjs";

const PRESET = { eigen: "hoch", eingebaut: "mittel", unbekannt: "mittel" }, OUTPUT = { hoch: "1440p", mittel: "1080p", niedrig: "1080p" };
const wrong = [], kinds = [], server = await startServer();
const expect = (what, is, want) => { console.log(`${is === want ? "ok  " : "ROT "} ${what}: ${is}`); if (is !== want) wrong.push(`${what}: ${is} statt ${want}`); };
/** Name der Grafik, wie ihn WebGL nennt, und was die Seite gespeichert hat */
const look = (page) => page.evaluate(() => {
  const gl = document.createElement("canvas").getContext("webgl"), name = String(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL));
  const { preset, output } = window.__spiel.game.ctx.settings.graphics.values;
  return { name, preset, output, stored: JSON.stringify({ ...localStorage, ...sessionStorage }), grafik: localStorage.getItem("kabinett3d.grafik") };
});

try {
  for (const [way, query, developer] of [["Ohne Entwicklerschalter", "", false], ["Mit Entwicklerschalter", "", true], ["WebGL2", "&backend=webgl", false]]) {
    const browser = await launch([], { preset: null, developer }), end = setTimeout(() => void browser.close(), 170_000);
    try {
      const { page, errors, notes, info } = await openPage(browser, `${server.base}index.html?ui=0${query}`, { width: 1280, height: 720, timeout: 160_000 });
      wrong.push(...errors.map((e) => `${way}: ${e}`));
      if (!info) continue;
      const { name, preset, output, stored, grafik } = await look(page), want = info.backend === "webgl" ? "niedrig" : PRESET[info.gpu], chip = name.replace(/^ANGLE \([^,]*, | \(0x.*$/g, "");
      if (info.backend === "webgpu") kinds.push(info.gpu);
      expect(`${way}, Art ${info.gpu}, Stufe`, `${preset} ${output}`, `${want} ${OUTPUT[want]}`);
      expect(`${way}, gespeicherte Grafikeinstellungen`, grafik, null);
      expect(`${way}, Name der Grafik im Speicher oder in der Konsole`, [stored, ...notes, ...errors].some((t) => t.includes(chip)), false);
    } finally { clearTimeout(end); await browser.close(); }
  }
  expect("Arten auf beiden Wegen", new Set(kinds).size, 1);
} finally { await server.close(); }
for (const w of wrong) console.error(`FEHLER ${w}`);
process.exit(wrong.length ? 1 : 0);
