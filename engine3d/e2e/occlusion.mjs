// Verdecken Figuren das Wasser hinter ihnen? Kolben steht vor dem Brunnen, das Bild wird mit und ohne Effekte verglichen. Auf der
// Figur muss beides gleich sein. Zwei Lagen, beide haben schon Wasser durch Figuren scheinen lassen:
// - ruhig: Die Kamera steht, nach jedem Bild zeichnet das Aufwärmen (warmPass.ts) ein Teil eines anderen Saals in dieselbe Tiefe.
// - bewegt: Die Kamera springt von Bild zu Bild, die Tiefe des vorigen passt also nicht.
// Durch schmale Lücken der Figur (zwischen Arm und Rock) sieht man das Wasser zu Recht. Kurz nach einem Sprung schmiert die Kantenglättung sie noch zu,
// im Bild ohne Effekte sehen sie dann wie Figur aus. Deshalb zählt nur, wo die Figur auch einzeln gezeichnet alles deckt (figureMask.ts).
// Läuft als „verdeckung“ in surface.mjs.

/** Höchster Unterschied je Kanal (0 bis 255). Darunter liegt das Rauschen der Kantenglättung. */
const NOISE = 16;
/** So viele Punkte der Figur müssen Wasser hinter sich haben, sonst prüft der Vergleich nichts. */
const ENOUGH = 1500;

const measure = async ([moving, noise]) => {
  const [{ warmPass }, { only }, { figureMask, keepView }] = await Promise.all([import("/src/world/warmPass.ts"), import("/src/world/warmup.ts"), import("/e2e/figureMask.ts")]);
  const { game } = window.__spiel, { ctx } = game, { camera, renderer, pipeline, stage, scene } = ctx, canvas = renderer.domElement;
  const figure = ctx.actor("figur-kolben").root, water = stage.active.node("emit:wasser-3").getWorldPosition(camera.position.clone());
  let foreign;
  stage.room("galerie").group.traverse((o) => { if (o.isMesh && o.userData.target === undefined) foreign ??= o; });
  game.freeze(4);
  // Der Durchgang der Effekte ist von außen nur am Namen seiner Szene zu erkennen.
  let glow, frames = 0, shown = true;
  const { render } = renderer, paint = pipeline.render, warm = warmPass(renderer, () => pipeline.scenePass);
  renderer.render = function (s, c) {
    if (s.name === "Effekte") { glow = s; s.visible = shown; }
    // Die erste Kamera im Bild ist die des Hauptpasses, das Aufwärmen danach zeichnet ohne Versatz.
    if (s === scene && camera.view) { now = `${camera.view.offsetX} ${camera.view.offsetY}`; if (c === camera) view = keepView(camera); }
    return render.call(this, s, c);
  };
  // Versatz der Kantenglättung in diesem Bild (leer, solange der Filter noch übersetzt) und in der ersten Aufnahme. Wie viele Schritte seine Folge hat, hängt vom Filter und der Innenauflösung ab.
  let wanted, now = "", first, view;
  pipeline.render = function () {
    const side = frames++ % 4 < 2 && moving ? -0.15 : 0.15;
    figure.position.set(water.x + 0.4, 0, water.z + 1.2);
    camera.position.set(water.x + 0.5 + side, 1.9, water.z + 4.2);
    camera.lookAt(water.x, 0.7, water.z);
    camera.updateMatrixWorld();
    figure.updateMatrixWorld(true);
    paint.call(this);
    // Gleich nach dem Sprung und immer beim selben Versatz. Sonst liegt eine Lücke der Figur, schmaler als ein Bildpunkt, nur in einer der beiden
    // Aufnahmen frei, und das Wasser darin sieht wie ein Fehler aus. Im selben Augenblick wie das Bild, danach ist die Leinwand leer.
    if (wanted && frames % 4 === 1 && now && --wanted.wait < 0 && now === (first ??= now)) {
      const { width, height } = canvas, copy = new OffscreenCanvas(width, height).getContext("2d");
      copy.drawImage(canvas, 0, 0);
      wanted.done(Object.assign(copy.getImageData(0, 0, width, height), { view }));
      wanted = undefined;
    }
    if (!moving) only(scene, [foreign], warm.draw);
  };
  const look = (person, effects) => { figure.visible = person; shown = effects; return new Promise((done) => { wanted = { done, wait: 12 }; }); };
  try {
    const plain = await look(false, false), wet = await look(false, true), dry = await look(true, false), both = await look(true, true), again = await look(true, false), { width, height } = dry;
    const off = (a, b, i) => Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k] - b.data[i + k])));
    // `again` misst, wie weit schon zwei Bilder ohne Effekte voneinander abweichen.
    // Figur: fast schwarz, und ohne sie sähe man dort etwas anderes. Der Rand zählt nicht, dort mischt die Kantenglättung.
    const solid = new Uint8Array(width * height);
    for (let i = 0; i < solid.length; i++) solid[i] = off(plain, dry, i * 4) > 24 && Math.max(dry.data[i * 4], dry.data[i * 4 + 1], dry.data[i * 4 + 2]) < 60 ? 1 : 0;
    const { width: w, height: h } = pipeline.scenePass.renderTarget, mask = await figureMask(renderer, figure, both.view, w, h);
    const EDGE = 3, there = (x, y) => mask.covers((x + 0.5) / width, (y + 0.5) / height);
    const inside = (x, y) => { for (let v = -EDGE; v <= EDGE; v++) for (let u = -EDGE; u <= EDGE; u++) if (!solid[(y + v) * width + x + u] || !there(x + u, y + v)) return false; return true; };
    const out = { behind: 0, wrong: 0, most: 0, calm: 0 };
    for (let y = EDGE; y < height - EDGE; y++) for (let x = EDGE; x < width - EDGE; x++) {
      const i = y * width + x;
      if (!solid[i] || off(plain, wet, i * 4) <= noise || !inside(x, y)) continue;
      const d = off(dry, both, i * 4);
      out.behind++; out.most = Math.max(out.most, d); out.calm = Math.max(out.calm, off(dry, again, i * 4)); if (d > noise) out.wrong++;
    }
    return out;
  } finally { pipeline.render = paint; renderer.render = render; glow.visible = true; figure.visible = true; game.freeze(undefined); }
};

export async function occlusion(page, shoot) {
  const bad = [];
  for (const moving of [false, true]) {
    const label = moving ? "bewegte Kamera" : "ruhige Kamera", { behind, wrong, most, calm } = await page.evaluate(measure, [moving, NOISE]);
    console.log(`  ${label}: ${behind} Punkte der Figur vor Wasser, ${wrong} falsch, größter Unterschied ${most}, ohne Effekte ${calm}`);
    if (behind < ENOUGH) bad.push(`${label}: nur ${behind} Punkte der Figur stehen vor Wasser, gebraucht ${ENOUGH}`);
    if (wrong) bad.push(`${label}: Auf ${wrong} von ${behind} Punkten der Figur scheint das Wasser durch`);
  }
  await shoot("verdeckung");
  if (bad.length) throw new Error(bad.join(". "));
}
