// Zieht eine gehende Figur Striche hinter sich her? Lio geht durch die Werkstatt, und mitten im Schritt bleibt alles stehen: Das Bild aus der
// Bewegung wird mit dem verglichen, zu dem der Kantenfilter danach im Stand kommt. Hinter der Figur muss beides fast gleich sein.
// Läuft als „striche“ in surface.mjs.

/** Ab so vielen Stufen (0 bis 255) dunkler als im Stand zählt ein Punkt als Strich */
const DARKER = 14;
/** Höchster Anteil an Strichen im Streifen hinter der Figur. Gemessen: 1,5 % mit der Maske aus uncovered.ts, 3,3 % ohne sie. */
const MOST = 0.022;

const measure = async ([darker]) => {
  const raf = window.requestAnimationFrame;
  window.requestAnimationFrame = () => 0;
  try {
    const { game: g } = window.__spiel, { ctx } = g, { renderer, pipeline, stage, camera } = ctx, canvas = renderer.domElement, { player } = ctx.host.runtime.state;
    const step = async () => { renderer._nodes.nodeFrame.update(); g.step(1 / 30); const shot = createImageBitmap(canvas); await renderer.backend.device?.queue.onSubmittedWorkDone(); return shot; };
    const lum = (bitmap) => { const c = new OffscreenCanvas(canvas.width, canvas.height).getContext("2d"); c.drawImage(bitmap, 0, 0); const d = c.getImageData(0, 0, canvas.width, canvas.height).data; return Float32Array.from({ length: d.length / 4 }, (_, i) => 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]); };
    const still = async (n) => { let shot; for (let i = 0; i < n; i++) { renderer._nodes.nodeFrame.update(); pipeline.render(); shot = createImageBitmap(canvas); await renderer.backend.device?.queue.onSubmittedWorkDone(); } return lum(await shot); };
    Object.assign(player, { x: 560, y: 540, path: [], facing: "front" });
    g.actors.reset(stage.active.id, { player: true });
    for (let i = 0; i < 20; i++) await step();
    window.__spiel.walk(1500, 540);
    const root = ctx.actor("player").root, at = (dx, y) => g.toScreen(root.getWorldPosition(camera.position.clone()).add(camera.position.clone().set(dx, y, 0))), scale = canvas.width / innerWidth;
    let shot;
    const found = { points: 0, wrong: 0 };
    for (let i = 0; i < 30; i++) await step();
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 5; i++) shot = await step();
      const moving = lum(await shot), calm = await still(24);
      root.visible = false;
      const empty = await still(24);
      root.visible = true;
      const a = at(-0.75, 1.7), b = at(0, 0.1); // hinter ihm: Er geht nach rechts
      for (let y = Math.round(a.y * scale); y < b.y * scale; y++) for (let x = Math.round(a.x * scale); x < b.x * scale; x++) {
        const i = y * canvas.width + x;
        if (Math.abs(calm[i] - empty[i]) > 3) continue; // Figur und Schatten
        found.points++;
        if (moving[i] < calm[i] - darker) found.wrong++;
      }
      await still(1);
    }
    return found;
  } finally { window.requestAnimationFrame = raf; raf(() => {}); }
};

export async function trail(page, shoot) {
  const { points, wrong } = await page.evaluate(measure, [DARKER]);
  console.log(`  ${points} Punkte hinter der Figur, ${wrong} davon Striche (${((100 * wrong) / points).toFixed(2)} %)`);
  await shoot("striche");
  if (points < 20000) throw new Error(`Nur ${points} Punkte hinter der Figur, so prüft der Vergleich nichts`);
  if (wrong / points > MOST) throw new Error(`Hinter der gehenden Figur stehen Striche: ${((100 * wrong) / points).toFixed(1)} %, erlaubt ${100 * MOST} %`);
}
