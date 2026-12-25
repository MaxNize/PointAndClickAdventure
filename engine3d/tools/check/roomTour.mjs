// Rundgang für den Schritt „raumplätze“, ein Prozess je Spiel, denn das Spiel steckt in den Pfaden von Vite (`GAME`):
// `node tools/check/roomTour.mjs <spiel>`. Letzte Zeile: ERGEBNIS und Fehler und Zahlen als JSON.
import fs from "node:fs";
import path from "node:path";

/** Rundgänge: Es steht immer nur der Raum, in dem man ist. Im Hauptspiel hat das Zimmer eine Lichtdatei, die anderen beiden nicht. */
const TOURS = { demo: ["foyer", "werkstatt", "foyer", "galerie"], hauptspiel: ["vorplatz", "zimmer", "korridor"] };
const LAPS = 3;

async function visitGame(game) {
  const { judge } = await import("./steps/raumplaetze.mjs"), { launch, openPage, startServer } = await import("../lib/browser.mjs"), { ROOT } = await import("../lib/alias.mjs");
  const tour = TOURS[game], perLap = tour.length, lit = fs.readdirSync(path.join(ROOT, "assets-out/licht")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)), errors = [], notes = [];
  const server = await startServer(), browser = await launch(["--js-flags=--expose-gc", "--autoplay-policy=no-user-gesture-required"]);
  try {
    const { page, errors: broken, info } = await openPage(browser, `${server.base}probe.html`, { width: 320, height: 180, timeout: 180_000 });
    if (!info) return { errors: broken, notes };
    const rounds = (options) => page.evaluate(async (o) => (await import("/e2e/roomSeats.ts")).checkRoomSeats(o), { tour, laps: LAPS, forceWebGL: false, ...options });
    // Der Vorplatz meldet mit WebGL2 auch im Spiel ohne jeden Raumwechsel einen falschen Texturtyp (GL_INVALID_OPERATION). Bis das behoben ist, geht das Hauptspiel nur mit WebGPU.
    for (const forceWebGL of game === "demo" ? [false, true] : [false]) {
      const name = `${game}, ${forceWebGL ? "WebGL2" : "WebGPU"}`, all = await rounds({ forceWebGL });
      errors.push(...judge(name, all, perLap, lit));
      notes.push(`${name}: ${all.length} Wechsel, zuerst ${all[0].made.programs} Programme, ab Runde 2 ${all.slice(perLap).reduce((sum, r) => sum + r.made.programs, 0)}`);
    }
    errors.push(...broken);
    if (game !== "demo") return { errors, notes };
    // Zwei absichtliche Fehler, der Schritt muss beide sehen.
    const [loose, deaf] = [await rounds({ laps: 2, fault: "programme" }), await rounds({ fault: "zuhörer" })].map((r) => judge("Gegenprobe", r, perLap, lit));
    if (!loose.some((e) => e.includes("baut neu"))) errors.push("Die Gegenprobe ohne Halter fällt nicht auf");
    for (const sign of ["bleibt im Hauptspeicher", "Angemeldet"]) if (!deaf.some((e) => e.includes(sign))) errors.push(`Die Gegenprobe mit vergessenem Zuhörer fällt nicht auf („${sign}“)`);
    return { errors, notes };
  } finally { await browser.close(); await server.close(); }
}

const game = process.argv[2];
process.env.GAME = game; // vor allem, was die Pfade des Spiels kennt, deshalb lädt `visitGame` es erst danach
console.log(`ERGEBNIS ${JSON.stringify(await visitGame(game))}`);
