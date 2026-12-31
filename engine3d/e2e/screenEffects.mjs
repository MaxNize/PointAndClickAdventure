// Tun Kontaktschatten und Spiegelungen im Spiel, was sie sollen? Dieselbe Seite, dieselbe Zeit, nur der Schalter wechselt.
// Zweimal „beide aus“ sagt, was bloß Rauschen ist: Ein Effekt ohne Wirkung sähe genauso aus und macht den Lauf rot.
// Läuft als „bildraum“ in surface.mjs.
import { countPrograms } from "./programs.mjs";

const OFF = { contact: false, ssr: "aus" };
/** Beide Blicke liegen im Hauptlicht, im Dunkeln gäbe es keinen Kontaktschatten: Rampenlichter vor dem Vorhang, Vitrine der Galerie auf glasierten Fliesen */
const VIEWS = { buehne: "4.2,1.9,4.6>4.2,1.05,2@30", galerie: "6.4,1.2,6.6>5.6,0.1,4.6@30" };
/** Ab so viel Helligkeit (0 bis 255) zählt ein Punkt als verändert */
const STEP = 6;
/** Vier Umbauten der Kette brauchen gemessen rund 110. Übersetzte ein Schalter Materialien, wären es viele Hundert. */
const MOST_PROGRAMS = 200;
/** Nach einem Umbau sammelt FSR neu, je nach Last verschieden lang. Ruhig ist das Bild, wenn sich nach weiteren 60 Bildern höchstens so viel Prozent der Punkte ändern. */
const CALM = 0.05, CALM_TRIES = 20;

const show = (page, change, view) => page.evaluate(async ([c, v]) => {
  const { game } = window.__spiel;
  game.ctx.settings.graphics.change(c);
  for (let i = 0; i < 1200 && (i < 2 || game.rebuild.state === "umbau"); i++) await new Promise((r) => setTimeout(r, 50));
  if (game.rebuild.state !== "fertig") throw new Error(`Umbau: ${game.rebuild.state}`);
  window.__k3d.setTime(4); window.__k3d.setView(v); await window.__k3d.settle(60);
}, [change, view]);

/** Anteil der Punkte in Prozent, die dunkler und heller geworden sind */
const compare = (page, before, after) => page.evaluate(async ([a, b, step]) => {
  const read = async (data) => { const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), g = new OffscreenCanvas(image.width, image.height).getContext("2d"); g.drawImage(image, 0, 0); return g.getImageData(0, 0, image.width, image.height).data; };
  const one = await read(a), two = await read(b), light = (d, i) => 0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2];
  let darker = 0, brighter = 0;
  for (let i = 0; i < one.length; i += 4) { const d = light(two, i) - light(one, i); if (d < -step) darker++; else if (d > step) brighter++; }
  const all = one.length / 400;
  return { darker: darker / all, brighter: brighter / all };
}, [before, after, STEP]);

export const screenEffects = Object.assign(async (page, shoot) => {
  const room = new URL(page.url()).searchParams.get("room"), view = VIEWS[room], grab = async () => (await page.screenshot()).toString("base64");
  const shot = async () => {
    for (let i = 0, last = await grab(), rest; ; i++) {
      await page.evaluate(() => window.__k3d.settle(60));
      const next = await grab(), change = await compare(page, last, next);
      if ((rest = change.darker + change.brighter) < CALM) return next;
      if (i === CALM_TRIES) throw new Error(`Das Bild kommt nicht zur Ruhe, zuletzt ${rest.toFixed(3)} % verändert`);
      last = next;
    }
  };
  await page.evaluate(() => window.__spiel.game.warmup.done);
  await countPrograms(page);
  // Einmal durch alle Fassungen: Im ersten Bild nach dem Laden ziehen Licht und Figuren noch nach, das wäre sonst der größte Unterschied.
  for (const change of [OFF, { contact: true, ssr: "hoch" }]) await show(page, change, view);
  await show(page, OFF, view); const plain = await shot();
  await show(page, { ...OFF, contact: true }, view); const contact = await shot(); await shoot(`bildraum-${room}-kontakt`);
  await show(page, { ...OFF, ssr: "hoch" }, view); const mirror = await shot(); await shoot(`bildraum-${room}-spiegelung`);
  const programs = await page.evaluate(() => window.__programs);
  await show(page, OFF, view); const again = await shot();
  const noise = await compare(page, plain, again), dark = await compare(page, plain, contact), shine = await compare(page, plain, mirror), text = (o) => `${o.darker.toFixed(3)} % dunkler, ${o.brighter.toFixed(3)} % heller`;
  console.log(`  ${room}: Rauschen ${text(noise)}; Kontaktschatten ${text(dark)}; Spiegelungen ${text(shine)}; ${programs} Programme`);
  const floor = noise.darker + noise.brighter + 0.02;
  if (dark.darker < floor * 3) throw new Error("Kontaktschatten dunkeln nichts ab");
  if (dark.brighter > floor * 2) throw new Error("Kontaktschatten hellen auf");
  if (room === "galerie" && shine.darker + shine.brighter < floor * 5) throw new Error("Spiegelungen ändern nichts");
  if (programs > MOST_PROGRAMS) throw new Error(`Die Schalter übersetzen Materialien: ${programs} neue Programme`);
}, { query: "room=galerie" });
