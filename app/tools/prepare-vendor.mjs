// Builds the offline vendor bundles used by the app (no CDN, no network at runtime).
//   node app/tools/prepare-vendor.mjs
// Produces:
//   app/assets/vendor/sweph.js   Swiss Ephemeris (WASM, base64-embedded) as a classic script
//   app/assets/vendor/cities.js  GeoNames cities5000 place database (CC-BY 4.0)
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(ROOT, "app", "assets", "vendor");
mkdirSync(OUT, { recursive: true });

/* ---------------------------------------------------------------- sweph --- */
let pkg = "/opt/eph/package";
if (!existsSync(join(pkg, "dist", "wasm", "swisseph.wasm"))) {
  const work = join(tmpdir(), "sweph-vendor");
  mkdirSync(work, { recursive: true });
  execFileSync("npm", ["pack", "sweph-wasm@2.6.9", "--pack-destination", work], { stdio: "inherit" });
  execFileSync("tar", ["-xzf", join(work, "sweph-wasm-2.6.9.tgz"), "-C", work]);
  pkg = join(work, "package");
}
const dist = join(pkg, "dist");
const wasmB64 = readFileSync(join(dist, "wasm", "swisseph.wasm")).toString("base64");
const glue = readFileSync(join(dist, "wasm", "swisseph.cjs"), "utf8").replace(/\/\/# sourceMappingURL=.*$/m, "");
const api = readFileSync(join(dist, "index.cjs"), "utf8").replace(/\/\/# sourceMappingURL=.*$/m, "");

// Both files are CommonJS. Wrap each in an IIFE with a module shim so they run
// as a classic <script> (ES modules cannot be loaded over file:// in a WebView).
const bundle = `/* Swiss Ephemeris 2.6.9 (sweph-wasm) - AGPL-3.0-or-later
 * Source: https://github.com/aloistr/swisseph  |  https://www.npmjs.com/package/sweph-wasm
 * Bundled as a classic script; WASM embedded as base64 so no fetch/file access is needed.
 */
(function (global) {
  "use strict";
  function __require(name) {
    if (name === "./wasm/swisseph.cjs") return { default: __wasmFactory };
    if (name === "url") return { pathToFileURL: function (p) { return { href: "file://" + p }; } };
    throw new Error("unsupported require: " + name);
  }
  var __wasmFactory = (function () {
    var module = { exports: {} }, exports = module.exports, require = __require;
    var __filename = "/swisseph.cjs", __dirname = "/";
${glue}
    return module.exports.default || module.exports;
  })();
  var __SwissEph = (function () {
    var module = { exports: {} }, exports = module.exports, require = __require;
    var __filename = "/index.cjs", __dirname = "/";
${api}
    return module.exports;
  })();
  function b64ToBytes(b64) {
    var bin = atob(b64), len = bin.length, out = new Uint8Array(len);
    for (var i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  var WASM_B64 = "${wasmB64}";
  var cached = null;
  global.SwephLoader = {
    version: "2.6.9",
    load: function () {
      if (cached) return cached;
      cached = __wasmFactory({ wasmBinary: b64ToBytes(WASM_B64), locateFile: function (p) { return p; } })
        .then(function (wasm) { return new __SwissEph(wasm); });
      return cached;
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
`;
writeFileSync(join(OUT, "sweph.js"), bundle);

/* --------------------------------------------------------------- cities --- */
const src = "/opt/dl/cities5000.txt";
if (!existsSync(src)) throw new Error("missing " + src + " (download cities5000.zip from GeoNames)");
const rows = [];
for (const line of readFileSync(src, "utf8").split("\n")) {
  if (!line.trim()) continue;
  const c = line.split("\t");
  const name = c[2] || c[1];
  const lat = Number(c[4]), lon = Number(c[5]);
  const pop = Number(c[14]) || 0;
  const tz = c[17] || "UTC";
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  rows.push([name.replace(/[|\n]/g, " "), c[8], lat.toFixed(4), lon.toFixed(4), tz, pop]);
}
rows.sort((a, b) => b[5] - a[5]);
const packed = rows.map((r) => r.slice(0, 5).join("|")).join("\n");
writeFileSync(
  join(OUT, "cities.js"),
  `/* Place data: GeoNames cities5000 (https://www.geonames.org/) - CC BY 4.0 */\nwindow.CITIES_RAW = ${JSON.stringify(packed)};\n`
);

for (const f of ["sweph.js", "cities.js"]) {
  console.log(f.padEnd(12), (statSync(join(OUT, f)).size / 1024).toFixed(0) + " KiB");
}
console.log("cities:", rows.length);
