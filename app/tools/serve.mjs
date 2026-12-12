// Static preview server for the app assets (same files that ship inside the APK).
//   node app/tools/serve.mjs [port]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
const PORT = Number(process.argv[2] || 8080);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".svg": "image/svg+xml", ".wasm": "application/wasm"
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let p = decodeURIComponent(url.pathname);
    if (p === "/" || p === "") p = "/index.html";
    const file = join(ROOT, normalize(p).replace(/^(\.\.[/\\])+/, ""));
    if (!file.startsWith(ROOT)) { res.writeHead(403).end("forbidden"); return; }
    const s = await stat(file);
    if (!s.isFile()) { res.writeHead(404).end("not found"); return; }
    const ext = file.slice(file.lastIndexOf("."));
    res.writeHead(200, {
      "content-type": TYPES[ext] || "application/octet-stream",
      "content-length": s.size,
      "cache-control": "no-store"
    });
    res.end(await readFile(file));
  } catch (e) {
    res.writeHead(404, { "content-type": "text/plain" }).end("not found");
  }
}).listen(PORT, "0.0.0.0", () => console.log(`Hora preview on http://0.0.0.0:${PORT} serving ${ROOT}`));
