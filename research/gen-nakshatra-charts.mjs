// Generates one .jhd per nakshatra (Moon placed mid-nakshatra) so JHora can
// reveal its Ashtottari (and other nakshatra-dasa) mappings empirically.
//   node research/gen-nakshatra-charts.mjs <outDir>
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (p) => vm.runInThisContext(readFileSync(join(ROOT, p), "utf8"), { filename: p });
run("app/assets/vendor/sweph.js");
run("app/assets/js/vedic.js");
const V = globalThis.Vedic;
const swe = await V.init();

const outDir = process.argv[2] || join(ROOT, "research", "nakcharts");
mkdirSync(outDir, { recursive: true });

const lat = 28.6139, lon = 77.209, tz = 5.5; // Delhi
let jd = V.julianDayUT(2000, 1, 1, 12, tz);
const found = new Map();
for (let step = 0; step < 1200 && found.size < 27; step++, jd += 1) {
  const r = swe.swe_calc_ut(jd, swe.SE_MOON, swe.SEFLG_MOSEPH);
  const moon = Array.isArray(r) ? r[0] : r.longitude;
  const nak = V.nakshatraOf(moon);
  const frac = (moon % (360 / 27)) / (360 / 27); // position within nakshatra
  if (frac > 0.4 && frac < 0.6 && !found.has(nak.index)) found.set(nak.index, jd);
}
for (const [index, jdNak] of [...found.entries()].sort((a, b) => a[0] - b[0])) {
  const d = V.jdToDate(jdNak, tz);
  const lines = [
    String(d.month), String(d.day), String(d.year),
    `${String(d.hour).padStart(2, "0")}.${String(d.minute).padStart(2, "0")}00`,
    "-5.30", "-77.12", "28.36", "0.000000", "-5.500000", "-5.500000", "0", "0", "Delhi", "India", "",
  ];
  const name = String(index).padStart(2, "0");
  writeFileSync(join(outDir, `nak${name}.jhd`), lines.join("\r\n"), "latin1");
  console.log(`nak${name}  ${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")} ${d.hour}:${d.minute}`);
}
