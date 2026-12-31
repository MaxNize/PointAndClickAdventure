// Misst die Spielfigur im laufenden Spiel: `npm run e2e:figuren`. Lio läuft gerade, um Ecken, hält an, wendet und fährt durch die Tür.
// Gemessen wird in der Welt, wie weit ein aufliegender Fuß rutscht und wie schnell sich der Körper dreht. Rot über den Grenzen
// in LIMITS. `--shots <ordner>` speichert Einzelbilder, `--only <weg>`.
import fs from "node:fs";
import path from "node:path";
import { launch, openPage, parseArgs, startServer } from "../tools/lib/browser.mjs";

/** Rutschen in Metern je Auftritt, Drehung in Grad je Sekunde */
const LIMITS = { slip: 0.015, turn: 500 };
/** Wege im Grundriss. `shots`: Einzelbilder ab dieser Sekunde im Abstand `gap`. */
const WALKS = {
  gerade: { from: [500, 560], to: [[1500, 560]], shots: { from: 1, gap: 0.12, count: 6 } },
  kurve: { from: [600, 540], to: [[1250, 540], [1250, 800], [700, 800]], shots: { from: 2, gap: 0.14, count: 8 } },
  anhalten: { from: [700, 560], to: [[1100, 560]], shots: { from: 1.1, gap: 0.1, count: 8 } },
  wenden: { from: [900, 560], to: [[1200, 560], [800, 560]], stop: true, shots: { from: 1.7, gap: 0.12, count: 6 } },
  // Zuletzt, danach steht er im anderen Raum. Einmal mit doppeltem Tempo zurück, wie nach einem Klick.
  tuer: { from: [1700, 400], door: ["foyer", "von-werkstatt"], shots: { from: 0.8, gap: 0.2, count: 8 } },
  zurueck: { door: ["werkstatt", "von-foyer"], hurry: true, shots: { from: 0.8, gap: 0.1, count: 8 } },
};

const run = (page, walk, shot) => page.evaluate(async ([{ from, to = [], stop, door, hurry, shots }, wantShots]) => {
  const { game } = window.__spiel, { runtime } = game.ctx.host, { stage } = game.ctx, player = game.ctx.actor("player");
  game.freeze(2);
  const state = runtime.state.player;
  if (from) { Object.assign(state, { x: from[0], y: from[1], path: [], facing: "front" }); game.actors.reset(stage.active.id, { player: true }); }
  // Die Fahrt beginnt erst, wenn die Szene beim Betreten des Raums vorbei ist (Rotunde: über 20 s). Die gehört nicht zum Weg, also überspringen.
  for (let i = 0; door && runtime.busy && i < 60 * 60; i++) { runtime.dispatch({ type: "skip" }); game.step(1 / 60); if (i % 30 === 0) await new Promise(requestAnimationFrame); }
  const bones = {}, V = player.root.position.constructor;
  player.root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const FPS = 60, rootY = player.root.position.y, feet = ["l", "r"].map((s) => {
    const f = bones[`foot_${s}`], h = f.getWorldPosition(new V()).y - rootY, toe = bones[`toe_${s}`].position.z;
    return { f, points: [-0.75, 1].map((k) => ({ local: new V(0, -h, k * toe), start: undefined })) };
  });
  const out = { slip: 0, slipAt: 0, turn: 0, jump: 0, seconds: 0, path: 0, float: 0, shots: [] };
  let yaw = player.root.rotation.y, last = player.root.position.clone(), calm = 0, leg = 0, wait = 0, speed = 0, nextShot = shots.from, strip, drove = false;
  const go = () => window.__spiel.walk(...to[leg++]);
  if (door) { runtime.runEffects([{ type: "changeRoom", room: door[0], spawn: door[1] }]); } else go();
  for (let i = 1; i < FPS * 25 && calm < 45; i++) {
    // Ecken: neuer Klick kurz vor dem Ziel. `stop`: erst stehen bleiben.
    if (leg < to.length && (stop ? !state.path.length && ++wait > 30 : Math.hypot(state.x - to[leg - 1][0], state.y - to[leg - 1][1]) < 30)) { wait = 0; go(); }
    game.step(1 / FPS);
    if (game.transit.active) { if (!drove) nextShot += i / FPS; drove = true; if (hurry) game.transit.hurry(); }
    const p = player.root.position, t = i / FPS;
    let d = Math.abs(player.root.rotation.y - yaw) % (2 * Math.PI);
    d = Math.min(d, 2 * Math.PI - d);
    yaw = player.root.rotation.y;
    out.turn = Math.max(out.turn, (d * FPS * 180) / Math.PI);
    const moved = p.distanceTo(last);
    out.path += moved; out.jump = Math.max(out.jump, Math.abs(moved * FPS - speed)); speed = moved * FPS; last = p.clone();
    let low = 1;
    for (const { f, points } of feet) for (const q of points) {
      const w = f.localToWorld(q.local.clone());
      low = Math.min(low, w.y - rootY);
      if (w.y - rootY > 0.006) { q.start = undefined; continue; }
      if (!q.start) q.start = w;
      const s = Math.hypot(w.x - q.start.x, w.z - q.start.z);
      if (s > out.slip) { out.slip = s; out.slipAt = t; }
    }
    out.float = Math.max(out.float, low);
    calm = state.path.length || moved * FPS > 0.02 || leg < to.length || game.transit.active || (door && !drove) ? 0 : calm + 1;
    out.seconds = t;
    if (wantShots && out.shots.length < shots.count && (!door || drove) && t >= nextShot) {
      nextShot += shots.gap;
      const c = document.querySelector("canvas");
      game.step(0);
      // Ausschnitt um Lio, alle Augenblicke nebeneinander in einem Bild
      const w = c.height * 0.8, i = out.shots.length;
      strip ??= Object.assign(document.createElement("canvas"), { width: w * shots.count, height: c.height });
      await new Promise(requestAnimationFrame);
      strip.getContext("2d").drawImage(c, (c.width - w) / 2, 0, w, c.height, i * w, 0, w, c.height);
      out.shots.push(t);
    }
    if (i % 30 === 0) await new Promise(requestAnimationFrame);
  }
  return { ...out, arrived: calm >= 45, strip: strip?.toDataURL("image/jpeg", 0.88) };
}, [walk, shot]);

async function main() {
  const args = parseArgs(process.argv.slice(2), { only: "wert", shots: "wert", query: "wert", size: "wert" }), [width, height] = (args.size ?? "1280x720").split("x").map(Number);
  const server = await startServer(), browser = await launch(), failed = [];
  if (args.shots) fs.mkdirSync(args.shots, { recursive: true });
  try {
    const { page, errors } = await openPage(browser, `${server.base}index.html?room=werkstatt&ui=0&quality=niedrig&${args.query ?? ""}`, { width, height });
    if (args.shots) await page.evaluate(() => { const { game } = window.__spiel, { camera } = game.ctx; game.onFrame(() => { const p = game.ctx.actor("player").root.position; camera.position.set(p.x + 0.3, 1.2, p.z + 3.3); camera.lookAt(p.x, 0.85, p.z); if (camera.fov !== 34) { camera.fov = 34; camera.updateProjectionMatrix(); }; camera.updateMatrixWorld(); }); });
    for (const [name, walk] of Object.entries(WALKS)) {
      if (args.only && !args.only.split(",").includes(name)) continue;
      const r = await run(page, walk, args.shots !== undefined);
      console.log(`${name.padEnd(9)} ${r.path.toFixed(2)} m in ${r.seconds.toFixed(1)} s: rutscht ${(r.slip * 1000).toFixed(1)} mm (bei ${r.slipAt.toFixed(2)} s), dreht höchstens ${r.turn.toFixed(0)} Grad/s, Tempo ändert sich je Bild höchstens ${r.jump.toFixed(2)} m/s, ohne Boden ${(r.float * 1000).toFixed(0)} mm`);
      if (!r.arrived) failed.push(`${name}: nach ${r.seconds.toFixed(0)} s nicht angekommen, der Weg ist nicht ganz gemessen`);
      if (r.slip > LIMITS.slip) failed.push(`${name}: Fuß rutscht ${(r.slip * 1000).toFixed(1)} mm, Grenze ${LIMITS.slip * 1000}`);
      if (r.turn > LIMITS.turn) failed.push(`${name}: dreht ${r.turn.toFixed(0)} Grad/s, Grenze ${LIMITS.turn}`);
      if (r.strip) fs.writeFileSync(path.join(args.shots, `gang-${name}.jpg`), Buffer.from(r.strip.split(",")[1], "base64"));
    }
    failed.push(...new Set(errors));
  } finally { await browser.close(); await server.close(); }
  for (const f of failed) console.error(`FEHLER ${f}`);
  return failed.length ? 1 : 0;
}
main().then((code) => process.exit(code), (e) => { console.error(`FEHLER ${e.message}`); process.exit(1); });
