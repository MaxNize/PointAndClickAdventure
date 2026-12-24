// Abbruch und Aufräumen im Server des Figurenraums. Die Figuren sind absichtlich unvollständig, so dauert jede Prüfung nur kurz.
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import type { Answer } from "../../src/figurenraum/lieferung.ts";
import { ROOT } from "../lib/alias.mjs";
import { createHandler, FOLDER } from "./service.ts";

const PLACE = path.join(ROOT, FOLDER), COUNT = 12, mark = `probe-${process.pid}`;
const boxes = () => (fs.existsSync(PLACE) ? fs.readdirSync(PLACE) : []);
let server: http.Server, base = "", known: string[] = [];
before(async () => {
  known = boxes();
  const handler = createHandler(ROOT);
  server = http.createServer((req, res) => void handler(req, res));
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
/** Nur Ordner mit einer Figur aus diesem Test gehen weg. */
const own = () => boxes().filter((name) => !known.includes(name) && fs.existsSync(path.join(PLACE, name, "figuren.json")) && fs.readFileSync(path.join(PLACE, name, "figuren.json"), "utf8").includes(mark));
after(() => { server.close(); for (const name of own()) fs.rmSync(path.join(PLACE, name), { recursive: true, force: true }); });

function deliver(ids: readonly string[], signal?: AbortSignal): Promise<Response> {
  const body = new FormData();
  body.append("namen", JSON.stringify(ids.map((id) => `${id}/steckbrief.json`)));
  for (const id of ids) body.append("datei", new File([JSON.stringify({ id })], "datei"), "datei");
  return fetch(`${base}/lieferung`, { method: "POST", headers: { Origin: base, "X-Figurenraum": "1" }, body, signal });
}
async function until<T>(what: () => T | undefined | false | Promise<T | undefined | false>): Promise<T> {
  for (const end = Date.now() + 60_000; Date.now() < end; await pause(50)) { const found = await what(); if (found) return found; }
  throw new Error("Zeit abgelaufen");
}

test("FA-DEV-28: Wer die Seite schließt, beendet die ganze Prüfung, die nächste Lieferung kommt gleich dran", async () => {
  const leave = new AbortController(), first = deliver(Array.from({ length: COUNT }, (_, i) => `${mark}-${i}`), leave.signal).catch(() => "weg");
  const box = path.join(PLACE, await until(() => own()[0])), done = () => fs.readdirSync(box).filter((f) => f.endsWith(".gesehen.json")).length;
  await until(done);
  const atAbort = done();
  leave.abort();
  assert.equal(await first, "weg");
  const next = await until(async () => { const res = await deliver([`${mark}-neu`]), answer = await res.json() as Answer; return res.status === 200 && answer; });
  // Höchstens die drei, die beim Abbruch schon liefen, dürfen noch fertig geworden sein
  assert.ok(done() - atAbort <= 3, `nach dem Abbruch wurden noch ${done() - atAbort} Figuren geprüft`);
  assert.ok(!fs.existsSync(path.join(box, "ergebnis.json")), "ein abgebrochenes Ergebnis bleibt nicht liegen");
  assert.ok("figures" in next && next.figures[0]!.id === `${mark}-neu`);
});

test("FA-DEV-28: Lässt sich nicht aufräumen, kommt das Ergebnis trotzdem an", async (t) => {
  const remove = fs.rmSync;
  t.mock.method(console, "warn", () => {});
  const locked = t.mock.method(fs, "rmSync", (...args: Parameters<typeof fs.rmSync>) => { if (/eingang$/.test(String(args[0]))) throw new Error("EBUSY"); remove(...args); });
  const res = await deliver([`${mark}-gesperrt`]), answer = await res.json() as Answer;
  assert.ok(locked.mock.calls.some((c) => c.error));
  assert.equal(res.status, 200);
  assert.ok("figures" in answer && /figure\.source-missing/.test(answer.figures[0]!.errors[0]!), JSON.stringify(answer));
});
