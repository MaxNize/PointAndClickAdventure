// Sucht die Dreiecke in Vitas Vorlage, die nie jemand sieht: Bein im Stiefel, Bluse unter dem Korsett, Schädel unter der
// Mütze, Rückseiten der Schnallen. Schreibt assets-src/vita/hidden.json, der Bau lässt sie weg. Dauert einige Minuten und
// läuft nur von Hand, wenn sich die Quelle ändert: `node tools/vita/hidden.mjs`.
// Gesehen gilt ein Dreieck, wenn in irgendeiner Haltung ein Strahl von ihm ins Freie kommt, dazu alles, was auf der Fläche näher als `MARGIN` daran liegt.
// Rock, Schleppe, Haar und Glas verdecken nichts, weil sie schwingen oder durchsichtig sind. Haar verdeckt nur anderes Haar.
import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { buildBvh } from "../../assets-src/kit/bvh.ts";
import { bend, moments, poser } from "../../assets-src/kit/import/pose.ts";
import { readSource, SOURCE_SHA256 } from "../../assets-src/vita/source.ts";

const OPEN = new Set(["rock", "rock-hell", "schleppe", "haar", "glas", "trank", "blase", "trank-orange", "augenlicht", "wangenlicht"]);
const RAYS = 60, FAR = 3, LIFT = 2e-4, MARGIN = 0.003, SWING = 14;
const out = fileURLToPath(new URL("../../assets-src/vita/hidden.json", import.meta.url));

/** Ruhehaltung und fünf Augenblicke je Clip, die Haare dabei mal so, mal so geschwungen. */
const list = (source) => [undefined, ...moments(source, 5)].map((moment, i) => ({ moment, swing: i % 3 === 0 ? 0 : i % 2 ? SWING : -SWING }));

function see(source, { moment, swing }, seen) {
  const hair = source.bones.filter((b) => b.name.startsWith("hair_")), rest = hair.map((b) => b.quaternion.clone());
  hair.forEach((b, i) => { b.rotation.set(((i % 2 ? 1 : -1) * swing * Math.PI) / 180, 0, (swing * Math.PI) / 180); });
  const pose = poser(source)(moment);
  hair.forEach((b, i) => b.quaternion.copy(rest[i]));
  const points = new Map([...source.parts.values()].map((p) => [p.name, bend(p, pose)])), soup = [], strands = [];
  for (const p of source.parts.values()) {
    const to = p.name === "haar" ? strands : soup, q = points.get(p.name);
    if (!OPEN.has(p.name) || p.name === "haar") for (const i of p.index) to.push(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]);
  }
  const solid = buildBvh(Float64Array.from(soup)), hairs = buildBvh(Float64Array.from(strands));
  for (const p of source.parts.values()) {
    const q = points.get(p.name), mask = seen[p.name], both = p.name === "schleppe";
    for (let t = 0; t < mask.length; t++) {
      if (mask[t]) continue;
      const [a, b, c] = [0, 1, 2].map((k) => p.index[t * 3 + k] * 3), e = [0, 1, 2].map((k) => q[b + k] - q[a + k]), f = [0, 1, 2].map((k) => q[c + k] - q[a + k]);
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], length = Math.hypot(...n);
      if (length < 1e-14) continue;
      const m = [0, 1, 2].map((k) => (q[a + k] + q[b + k] + q[c + k]) / 3 + (n[k] / length) * LIFT);
      for (let i = 0; i < RAYS; i++) {
        const y = 1 - (2 * (i + 0.5)) / RAYS, r = Math.sqrt(1 - y * y), g = i * 2.399963, x = r * Math.cos(g), z = r * Math.sin(g);
        if (!both && (x * n[0] + y * n[1] + z * n[2]) / length < 0.04) continue;
        if (!solid.hit(...m, x, y, z, FAR) && !(p.name === "haar" && hairs.hit(...m, x, y, z, FAR))) { mask[t] = 1; break; }
      }
    }
  }
}

/** Sichtbares wächst über die Fläche weiter, mindestens um einen Ring, damit kleine Zufälle der Strahlen und neue Bewegungen kein Loch zeigen. */
function grow(part, mask, margin = MARGIN) {
  const at = (i) => [0, 1, 2].map((k) => part.position[i * 3 + k]), places = new Map(), id = Array.from({ length: part.position.length / 3 }, (_, i) => { const k = at(i).map((v) => Math.round(v * 1e6)).join(); return places.get(k) ?? places.set(k, places.size).get(k); });
  const around = Array.from({ length: places.size }, () => []), count = mask.length, mid = Array.from({ length: count }, (_, t) => { const p = [0, 1, 2].map((k) => at(part.index[t * 3 + k])); return [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3); });
  for (let i = 0; i < part.index.length; i++) around[id[part.index[i]]].push(Math.floor(i / 3));
  const far = Array.from(mask, (v) => (v ? 0 : Infinity)), queue = [...far.keys()].filter((t) => !far[t]);
  const next = (t) => [0, 1, 2].flatMap((k) => around[id[part.index[t * 3 + k]]]);
  const ring = Uint8Array.from(mask, (v, t) => (v || next(t).some((o) => mask[o]) ? 1 : 0));
  for (let q = 0; q < queue.length; q++) for (const o of next(queue[q])) { const d = far[queue[q]] + Math.hypot(...mid[o].map((c, k) => c - mid[queue[q]][k])); if (d < margin && d < far[o]) { far[o] = d; queue.push(o); } }
  return ring.map((v, t) => (v || far[t] < Infinity ? 1 : 0));
}

if (!isMainThread) {
  const source = await readSource(), seen = Object.fromEntries([...source.parts.values()].map((p) => [p.name, new Uint8Array(p.index.length / 3)]));
  for (const i of workerData) see(source, list(source)[i], seen);
  parentPort.postMessage(seen);
} else {
  const source = await readSource(), count = list(source).length, workers = Math.min(6, Math.max(1, os.availableParallelism() - 4));
  const shares = Array.from({ length: workers }, (_, w) => Array.from({ length: count }, (_, i) => i).filter((i) => i % workers === w));
  const found = await Promise.all(shares.map((workerData) => new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData }).once("message", done).once("error", fail))));
  const hidden = {};
  for (const p of source.parts.values()) {
    const mask = new Uint8Array(p.index.length / 3).map((_, t) => (found.some((f) => f[p.name][t]) ? 1 : 0)), wide = grow(p, mask), bits = new Uint8Array(Math.ceil(wide.length / 8));
    wide.forEach((v, t) => { if (!v) bits[t >> 3] |= 1 << (t & 7); });
    const total = wide.reduce((s, v) => s + (v ? 0 : 1), 0);
    if (total) hidden[p.name] = { count: total, bits: Buffer.from(bits).toString("base64") };
    if (process.env.DEBUG) console.log(p.name, [0.001, 0.002, 0.003, 0.004].map((m) => grow(p, mask, m).reduce((s, v) => s + (v ? 0 : 1), 0)).join(' '));
    console.log(`${p.name.padEnd(13)} ${wide.length} Dreiecke, nie sichtbar ${total} (ohne Rand ${mask.reduce((s, v) => s + (v ? 0 : 1), 0)})`);
  }
  fs.writeFileSync(out, `${JSON.stringify({ source: SOURCE_SHA256, hidden }, null, 1)}\n`);
}
