// Ein Raum, der geht und wiederkommt, darf nichts neu übersetzen und nichts liegen lassen. Mit echten Räumen auf der echten
// Grafikkarte gezählt (e2e/roomSeats.ts), mit WebGPU und WebGL2. In Node prüft dasselbe mit Kästen src/world/roomSeats.test.ts.
import { launch, openPage, startServer } from "../../lib/browser.mjs";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), text = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(", ");

/** Ein Raum kam wieder: Er darf nichts neu bauen, und danach liegt dasselbe da wie nach seinem ersten Besuch. */
function compare(which, { made, live, glb }, before) {
  const out = [];
  if (made.programs || made.shaders || made.seat) out.push(`${which}: Das Wiederkommen baut neu: ${text(made)}`);
  if (!same(live, before.live)) out.push(`${which}: Auf der Grafikkarte liegt danach ${text(live)}, nach dem ersten Besuch ${text(before.live)}`);
  if (glb !== before.glb) out.push(`${which}: ${glb} GLB bleiben geladen, vorher ${before.glb}`);
  return out;
}

function judge(name, rounds) {
  const seen = new Map(), out = [], [{ made, full, live }] = rounds;
  for (const [i, round] of rounds.entries()) {
    const { room } = round, which = `${name}, Besuch ${i + 1} (${room})`;
    if (!round.gone) out.push(`${which}: Der Raum bleibt im Hauptspeicher, jemand hält ihn fest`);
    if (seen.has(room)) out.push(...compare(which, round, seen.get(room)));
    else seen.set(room, round);
  }
  if (!made.programs || !made.seat) out.push(`${name}: Schon der erste Besuch baut nichts, die Zählung sagt nichts`);
  if (!(full.buffers > live.buffers)) out.push(`${name}: Der Raum belegt keine Puffer, die Zählung sagt nichts`);
  return out;
}

export default {
  name: "raumplätze", order: 62, browser: true,
  async run() {
    const errors = [], notes = [], server = await startServer(), browser = await launch(["--js-flags=--expose-gc"]);
    try {
      const { page, errors: broken, info } = await openPage(browser, `${server.base}viewer.html?ui=0&asset=probe`, { width: 320, height: 180, timeout: 120_000 });
      if (!info) return { errors: broken };
      const visits = (webgl, faulty) => page.evaluate(async ([w, f]) => (await import("/e2e/roomSeats.ts")).checkRoomSeats(w, f), [webgl, faulty]);
      for (const webgl of [false, true]) {
        const name = webgl ? "WebGL2" : "WebGPU", rounds = await visits(webgl, false), [first, again] = rounds;
        errors.push(...judge(name, rounds));
        notes.push(`${name}: ${rounds[0].room} zuerst ${first.made.programs} Programme und ${first.made.seat} Aufbauten, wieder ${again.made.programs} und ${again.made.seat} (dazu ${again.made.instanced} für vervielfachte Netze)`);
      }
      const faulty = await visits(false, true), [, again] = faulty;
      const caught = judge("Gegenprobe", faulty);
      if (!caught.some((e) => e.includes("baut neu"))) errors.push(`Die Gegenprobe ohne Halter fällt nicht auf: ${text(again.made)}`);
      if (!caught.some((e) => e.includes("Auf der Grafikkarte"))) errors.push("Die Gegenprobe mit vergessenem Mischer fällt nicht auf");
      notes.push(`Gegenprobe ohne Halter: ${again.made.programs} Programme, ${again.made.seat} Aufbauten`);
      errors.push(...broken);
    } finally { await browser.close(); await server.close(); }
    return { errors, info: notes.join(", ") };
  },
};
