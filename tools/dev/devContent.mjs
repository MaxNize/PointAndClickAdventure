// Schreibweg für Werkzeuge im Browser (FA-DEV-10, Autoren-Workflow: Schreibweg). Ein Vite-Plugin nur für `serve`
// hängt den Endpunkt /__dev/content an den Dev-Server, im Produktions-Build gibt es ihn nicht (FA-DEV-06).
//   GET /__dev/content?path=content/<…>.json  liefert den Dateitext unverändert.
//   PUT /__dev/content?path=content/<…>.json  Body: das ganze Dokument als JSON (Content-Type application/json).
//                                             Eine vorhandene Datei behält ihr Format (FA-DEV-26, jsonPreserve.mjs):
//                                             Zeilen ohne geänderten Wert, Zeilenenden und Dateiende bleiben. Eine neue
//                                             Datei bekommt 2 Leerzeichen Einrückung und \n am Ende.
// Der Pfad ist logisch (`content/…`, wie in den Fehlermeldungen) und zeigt auf eine vorhandene .json-Datei im
// Inhaltsordner (CONTENT_DIR). Neu anlegen darf PUT nur `CREATABLE`: den Lösungsweg aus dem Rekorder (FA-DEV-11).
// SVG und andere Endungen schreibt der Endpunkt nie. Fehler: `{ code, message }`.
import fs from "node:fs";
import path from "node:path";
import { preserveJson } from "./jsonPreserve.mjs";

export const ENDPOINT = "/__dev/content";
const PREFIX = "content/";
/** Dateien, die PUT neu anlegen darf, direkt im Inhaltsordner. Sonst legt der Endpunkt nichts an. */
export const CREATABLE = Object.freeze(["content/walkthrough.json"]);
const MAX_BYTES = 1_000_000;

export class DevContentError extends Error {
  constructor(code, status, message) {
    super(`${code}: ${message}`);
    this.code = code;
    this.status = status;
    this.detail = message;
  }
}

const forbidden = (logical, why) =>
  new DevContentError("dev.path-forbidden", 403, `„${logical}“ liegt nicht im Inhaltsordner (${why})`);

/** Prüft die Form des logischen Pfads und liefert den Teil nach `content/`. */
function relativePart(logical) {
  if (typeof logical !== "string" || !logical.startsWith(PREFIX))
    throw forbidden(String(logical ?? ""), "Pfad muss mit content/ beginnen");
  const rel = logical.slice(PREFIX.length);
  if (/[\\\0:]/.test(rel)) throw forbidden(logical, "\\, : und Nullbyte sind nicht erlaubt");
  if (rel.split("/").some((s) => s === "" || s === "." || s === ".."))
    throw forbidden(logical, "leere Teile, . und .. sind nicht erlaubt");
  if (!rel.endsWith(".json")) throw new DevContentError("dev.type-forbidden", 415, `„${logical}“ ist keine .json-Datei`);
  return rel;
}

const inside = (root, file) => {
  const back = path.relative(root, file);
  return back !== "" && !back.startsWith("..") && !path.isAbsolute(back);
};

/** Fehlt `file` aus `CREATABLE` und gibt es den Inhaltsordner, darf PUT die Datei anlegen. */
function creatable(root, file, logical) {
  if (!CREATABLE.includes(logical) || !fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) return false;
  // lstat: Ein Link ins Leere gilt nicht als fehlend, sonst ließe er sich über `create` nach außen beschreiben.
  return !fs.lstatSync(file, { throwIfNoEntry: false });
}

/**
 * Logischer Pfad `content/<…>.json` → absoluter Pfad einer vorhandenen Datei im Inhaltsordner. Mit `create` darf eine
 * Datei aus `CREATABLE` fehlen, wenn es den Inhaltsordner gibt (FA-DEV-11).
 */
export function resolveContentPath(contentDir, logical, { create = false } = {}) {
  const rel = relativePart(logical);
  const root = path.resolve(contentDir);
  const file = path.resolve(root, rel);
  if (!inside(root, file)) throw forbidden(logical, "außerhalb");
  if (create && creatable(root, file, logical)) return file;
  if (!fs.existsSync(file) || !fs.statSync(file).isFile())
    throw new DevContentError("dev.not-found", 404, `„${logical}“ gibt es nicht, der Endpunkt legt außer ${CREATABLE.join(", ")} keine Dateien an`);
  // Symbolische Links dürfen nicht aus dem Inhaltsordner herausführen.
  if (!inside(fs.realpathSync(root), fs.realpathSync(file))) throw forbidden(logical, "Link nach außen");
  return file;
}

function parseBody(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new DevContentError("dev.json-invalid", 400, `Body ist kein gültiges JSON (${e.message})`);
  }
}

/** JSON-Text → Inhalt einer neuen Datei: 2 Leerzeichen Einrückung, `\n` am Ende. Wirft `dev.json-invalid`. */
export function formatJson(text) {
  return `${JSON.stringify(parseBody(text), null, 2)}\n`;
}

/**
 * Schreibt `text` als JSON in die Datei hinter `logical`, legt nur Dateien aus `CREATABLE` neu an. Eine vorhandene
 * Datei behält ihr Format (FA-DEV-26). Ist sie selbst kein gültiges JSON, wird sie ganz neu geschrieben, mit ihrem
 * Zeilenende und Dateiende. Liefert den absoluten Pfad.
 */
export function writeContentFile(contentDir, logical, text) {
  const file = resolveContentPath(contentDir, logical, { create: true });
  const value = parseBody(text);
  const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : undefined;
  fs.writeFileSync(file, old === undefined ? `${JSON.stringify(value, null, 2)}\n` : preserveJson(old, value));
  return file;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BYTES) reject(new DevContentError("dev.body-too-large", 413, `Body größer als ${MAX_BYTES} Byte`));
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** Anfragen anderer Websites lehnt der Endpunkt ab, auch wenn der Browser sie schickt. */
function checkOrigin(req) {
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host)
    throw new DevContentError("dev.origin-forbidden", 403, `Anfrage von „${origin}“ abgelehnt`);
}

function checkContentType(req) {
  if (!/^application\/json\b/.test(req.headers["content-type"] ?? ""))
    throw new DevContentError("dev.content-type", 415, "Content-Type muss application/json sein");
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

async function handle(contentDir, req, res) {
  checkOrigin(req);
  const url = new URL(req.url ?? "/", "http://dev.invalid");
  if (url.pathname !== "/") throw new DevContentError("dev.not-found", 404, `Unbekannter Pfad ${ENDPOINT}${url.pathname}`);
  const logical = url.searchParams.get("path");
  if (req.method === "GET") return send(res, 200, fs.readFileSync(resolveContentPath(contentDir, logical), "utf8"));
  if (req.method !== "PUT")
    throw new DevContentError("dev.method-not-allowed", 405, `Methode ${req.method} nicht erlaubt, nur GET und PUT`);
  checkContentType(req);
  resolveContentPath(contentDir, logical, { create: true });
  writeContentFile(contentDir, logical, await readBody(req));
  send(res, 200, { path: logical });
}

/** Connect-Middleware für den Endpunkt. Unerwartete Fehler (z. B. Schreibrechte) melden `dev.write-failed`. */
export function createHandler(contentDir) {
  return (req, res) => {
    handle(contentDir, req, res).catch((e) => {
      const err = e instanceof DevContentError ? e : new DevContentError("dev.write-failed", 500, e.message);
      send(res, err.status, { code: err.code, message: err.detail });
    });
  };
}

/** Vite-Plugin, nur im Dev-Server (`apply: "serve"`). */
export function devContentPlugin(contentDir) {
  return {
    name: "dev-content",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(ENDPOINT, createHandler(contentDir));
    },
  };
}
