// Browser-Seite des Schreibwegs (FA-DEV-10): liest und schreibt JSON unter content/ über den Endpunkt des Vite-Dev-
// Servers (tools/dev/devContent.mjs). Nur im Entwicklungs-Build geladen. Pfade sind logisch, z. B.
// `content/rooms/testraum/room.json`, wie in `RoomEntry.file` und in den Fehlermeldungen.

export const DEV_CONTENT_ENDPOINT = "/__dev/content";

/** Fehler des Schreibwegs mit stabilem Code, z. B. `dev.path-forbidden` oder `dev.unreachable`. */
export class DevContentError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
    this.code = code;
  }
}

const url = (path: string) => `${DEV_CONTENT_ENDPOINT}?path=${encodeURIComponent(path)}`;

async function call(path: string, init?: RequestInit): Promise<string> {
  let res: Response;
  try {
    res = await fetch(url(path), { cache: "no-store", ...init });
  } catch (e) {
    throw new DevContentError("dev.unreachable", `Dev-Server nicht erreichbar (${String(e)})`);
  }
  const text = await res.text();
  if (res.ok) return text;
  let body: { code?: string; message?: string } = {};
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    // Antwort ohne JSON, z. B. vom Produktionsserver: Code unten aus dem Status.
  }
  throw new DevContentError(body.code ?? `dev.http-${res.status}`, body.message ?? text);
}

/** Liest eine JSON-Datei frisch von der Platte, in der Schlüsselreihenfolge der Datei. */
export async function readContentJson(path: string): Promise<unknown> {
  return JSON.parse(await call(path)) as unknown;
}

/** Schreibt `data` als JSON in eine vorhandene Datei unter content/. Neu anlegen lässt sich nur content/walkthrough.json (FA-DEV-11). */
export async function writeContentJson(path: string, data: unknown): Promise<void> {
  await call(path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
}
