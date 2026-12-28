// Startet den fertigen Build unter seinem Unterpfad, wie später im Netz (FA-E-61). Eine fehlende Datei ist hier ein 404 und nie die
// Startseite mit Status 200 (`appType: "mpa"`). `missing` sammelt sie, `served` jede Datei, die ankam.
import { preview } from "vite";

/** @param {{ dir: string, base: string, port?: number }} options `dir`: Ordner des Builds, `port` 0: irgendein freier */
export async function servePages({ dir, base, port = 0 }) {
  const missing = [], served = new Set();
  const watch = (req, res, next) => {
    res.on("finish", () => { if (res.statusCode >= 400) missing.push(`${res.statusCode} ${req.originalUrl}`); else served.add(new URL(req.originalUrl, "http://seite").pathname); });
    next();
  };
  const server = await preview({
    root: dir, base, configFile: false, appType: "mpa", logLevel: "error", build: { outDir: dir }, preview: { host: "127.0.0.1", port, strictPort: port !== 0 },
    plugins: [{ name: "zaehlen", configurePreviewServer: ({ middlewares }) => { middlewares.use(watch); } }],
  });
  return { url: `http://127.0.0.1:${server.httpServer.address().port}${base}`, missing, served, close: () => server.close() };
}
