// Vite-Plugin des Figurenraums, nur für `serve`: nimmt eine Lieferung an, lässt sie prüfen und gibt das Ergebnis zurück.
//   POST /__figurenraum/lieferung        FormData mit `namen` (JSON-Liste der Pfade) und je Datei einem Feld `datei`
//   GET  /__figurenraum/lieferung/<key>  dasselbe Ergebnis noch einmal, für das Neuladen der Seite
//   GET  /__figurenraum/glb/<key>/<id>.glb, die feine Fassung unter <id>-fein.glb
// Geschrieben wird nur unter assets-out/pruefung/figurenraum/<key>/. `key` ist die Summe der Lieferung.
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import { fineOf } from "../../assets-src/kit/figur/limits.ts";
import { MAX_BYTES } from "../../src/figurenraum/lieferungDateien.ts";
import type { Answer, Checked } from "../../src/figurenraum/lieferung.ts";
import type { Seen } from "./inspect.ts";

export const ENDPOINT = "/__figurenraum", FOLDER = "assets-out/pruefung/figurenraum";
const KEEP = 10, AT_ONCE = 3, PATIENCE = 180_000;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/, KEY = "[0-9a-f]{16}", ID = "[a-z][a-z0-9-]*";

class Refused extends Error {
  readonly code: string; readonly status: number;
  constructor(code: string, status: number, text: string) { super(text); this.code = code; this.status = status; }
}

/** `Host` schützt vor fremden Namen, die auf diesen Rechner zeigen, `Origin` und die eigene Kopfzeile vor fremden Seiten im selben Browser. */
export function checkSender({ method, headers }: Pick<IncomingMessage, "method" | "headers">): void {
  const { host = "", origin } = headers;
  if (!LOCAL.test(host)) throw new Refused("delivery.origin-forbidden", 403, `Anfrage an „${host}“ abgelehnt`);
  if (method === "GET" && origin === undefined) return;
  if (origin !== `http://${host}`) throw new Refused("delivery.origin-forbidden", 403, `Anfrage von „${origin ?? "unbekannt"}“ abgelehnt`);
  if (method === "POST" && headers["x-figurenraum"] !== "1") throw new Refused("delivery.origin-forbidden", 403, "Anfrage ohne Kennung abgelehnt");
}

async function bodyOf(req: IncomingMessage, most: number): Promise<Buffer<ArrayBuffer>> {
  const chunks: Buffer[] = [], large = () => new Refused("delivery.too-large", 413, `mehr als ${Math.round(most / 1024 / 1024)} MB`);
  if (Number(req.headers["content-length"] ?? 0) > most) throw large();
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) { size += chunk.length; if (size > most) throw large(); chunks.push(chunk); }
  return Buffer.concat(chunks);
}

type Upload = { names: string[]; files: Buffer[] };
async function uploadOf(req: IncomingMessage, most: number): Promise<Upload> {
  const body = await bodyOf(req, most), broken = (): never => { throw new Refused("delivery.request-invalid", 400, "Die Anfrage ist unvollständig"); };
  try {
    const form = await new Response(body, { headers: { "content-type": req.headers["content-type"] ?? "" } }).formData(), names = JSON.parse(String(form.get("namen"))) as unknown;
    const files = await Promise.all(form.getAll("datei").map(async (f) => (typeof f === "string" ? broken() : Buffer.from(await f.arrayBuffer()))));
    return Array.isArray(names) && names.every((n) => typeof n === "string") && names.length === files.length && files.length > 0 ? { names, files } : broken();
  } catch { return broken(); }
}

/** Legt die Dateien ab, wie sie kamen, unter Nummern. Kein Name aus der Lieferung wird zu einem Pfad. */
function store(root: string, { names, files }: Upload): { key: string; box: string } {
  const hash = createHash("sha256").update(JSON.stringify(names));
  for (const file of files) hash.update(`${file.length} `).update(file);
  const key = hash.digest("hex").slice(0, 16), box = path.join(root, FOLDER, key), inbox = path.join(box, "eingang");
  fs.rmSync(box, { recursive: true, force: true });
  fs.mkdirSync(inbox, { recursive: true });
  files.forEach((file, i) => fs.writeFileSync(path.join(inbox, `${i}.bin`), file));
  fs.writeFileSync(path.join(inbox, "namen.json"), JSON.stringify(names));
  return { key, box };
}

/** Was nach der Prüfung niemand mehr braucht, und alte Lieferungen, damit der Ordner nicht wächst. */
function tidy(root: string, box: string): void {
  for (const part of ["eingang", "lieferung"]) fs.rmSync(path.join(box, part), { recursive: true, force: true });
  const folder = path.join(root, FOLDER), all = fs.readdirSync(folder).map((name) => path.join(folder, name)).map((dir) => ({ dir, at: fs.statSync(dir).mtimeMs })).sort((a, b) => b.at - a.at);
  for (const { dir } of all.slice(KEEP)) fs.rmSync(dir, { recursive: true, force: true });
}

const read = <T>(file: string): T | undefined => { try { return JSON.parse(fs.readFileSync(file, "utf8")) as T; } catch { return undefined; } };

/** Startet die Prüfung und beendet sie, wenn niemand mehr auf sie wartet. Nach `stop` startet nichts mehr. */
function runner(root: string) {
  const running = new Set<ChildProcess>();
  let stopped = false;
  return {
    stopped: () => stopped,
    run: (args: readonly string[]) => new Promise<string>((done) => {
      if (stopped) return done("");
      const child = spawn(process.execPath, ["--import", "./tools/lib/alias.mjs", "tools/figurenraum/inspect.ts", ...args], { cwd: root, timeout: PATIENCE }); let out = "";
      running.add(child);
      for (const pipe of [child.stdout, child.stderr]) pipe.on("data", (d: Buffer) => { out = (out + d.toString()).slice(-2000); });
      child.on("error", (e) => { out += e.message; });
      child.on("close", () => { running.delete(child); done(out.trim()); });
    }),
    stop() { stopped = true; for (const child of running) child.kill(); },
  };
}

const stuck = (id: string, out: string): Omit<Seen, "fine"> => ({ id, name: id, light: "rot", errors: [`delivery.check-failed: ${out || "Die Prüfung brach ohne Meldung ab"}`], warnings: [], hints: [] });

async function examine(key: string, box: string, { run }: ReturnType<typeof runner>): Promise<Checked[]> {
  const out = await run([box]), list = read<{ id: string }[] | { error: string }>(path.join(box, "figuren.json"));
  if (!Array.isArray(list)) return [{ ...stuck("", out), ...(list && { errors: [list.error] }) }];
  const found: Checked[] = [], queue = [...list.entries()];
  const worker = async () => {
    for (let next; (next = queue.shift());) {
      const [i, { id }] = next, said = await run([box, id]), { fine, ...seen }: Seen = read<Seen>(path.join(box, `${id}.gesehen.json`)) ?? stuck(id, said), at = `${ENDPOINT}/glb/${key}`;
      found[i] = seen.spec ? { ...seen, glb: `${at}/${id}.glb`, ...(fine && { fine: `${at}/${fineOf(id)}.glb` }) } : seen;
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return found;
}

type Busy = { now: boolean };
async function receive(root: string, req: IncomingMessage, res: ServerResponse, busy: Busy, most: number): Promise<Answer> {
  if (busy.now) throw new Refused("delivery.busy", 409, "Es läuft noch eine Prüfung");
  busy.now = true;
  const work = runner(root);
  res.on("close", work.stop);
  try {
    const { key, box } = store(root, await uploadOf(req, most)), figures = await examine(key, box, work);
    // Abgebrochen ist kein Ergebnis, das jemand noch einmal holen dürfte
    if (!work.stopped()) fs.writeFileSync(path.join(box, "ergebnis.json"), JSON.stringify({ figures }));
    // Hält gerade ein anderes Programm eine Datei fest, bleibt sie liegen. Das Ergebnis geht vor
    try { tidy(root, box); } catch (e) { console.warn(`Figurenraum: Aufräumen übersprungen (${(e as Error).message})`); }
    return { figures };
  } finally { busy.now = false; }
}

function send(res: ServerResponse, status: number, type: string, body: string | Buffer): void {
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(body);
}
const JSON_TYPE = "application/json; charset=utf-8";

const RESULT = new RegExp(`^/lieferung/(${KEY})$`), GLB = new RegExp(`^/glb/(${KEY}/${ID}\\.glb)$`);
/** Datei hinter einer Adresse. Nur Summen und Kennungen kommen hinein, nie ein Pfad. */
function fileFor(url: string): { file: string; type: string } | undefined {
  const result = RESULT.exec(url)?.[1], glb = GLB.exec(url)?.[1];
  if (result) return { file: `${result}/ergebnis.json`, type: JSON_TYPE };
  return glb ? { file: glb, type: "model/gltf-binary" } : undefined;
}

async function handle(root: string, req: IncomingMessage, res: ServerResponse, busy: Busy, most: number): Promise<void> {
  checkSender(req);
  const url = (req.url ?? "").replace(/\?.*$/, "");
  if (req.method === "POST" && url === "/lieferung") return send(res, 200, JSON_TYPE, JSON.stringify(await receive(root, req, res, busy, most)));
  const wanted = req.method === "GET" ? fileFor(url) : undefined, file = wanted && path.join(root, FOLDER, wanted.file);
  if (!wanted || !file || !fs.existsSync(file)) throw new Refused("delivery.gone", 404, "Diese Lieferung liegt nicht mehr da");
  send(res, 200, wanted.type, fs.readFileSync(file));
}

/** `most`: Obergrenze einer Anfrage in Bytes. */
export function createHandler(root: string, { most = MAX_BYTES } = {}) {
  const busy: Busy = { now: false };
  return (req: IncomingMessage, res: ServerResponse): Promise<void> => handle(root, req, res, busy, most).catch((e: Error) => {
    const { code, status } = e instanceof Refused ? e : { code: "delivery.check-failed", status: 500 };
    if (!res.destroyed) send(res, status, JSON_TYPE, JSON.stringify({ error: `${code}: ${e.message}` } satisfies Answer));
  });
}

export function deliveryService(root: string): Plugin {
  return { name: "figurenraum-lieferung", apply: "serve", configureServer(server) { const handler = createHandler(root); server.middlewares.use(ENDPOINT, (req, res) => void handler(req, res)); } };
}
