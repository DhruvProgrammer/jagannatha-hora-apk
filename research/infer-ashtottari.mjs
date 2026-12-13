// Infers the Ashtottari nakshatra -> starting-lord mapping from JHora's own
// dumps. Prints (Moon nakshatra, first mahadasha lord) for every sample chart.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = (p) => vm.runInThisContext(readFileSync(join(ROOT, p), "utf8"), { filename: p });
run("app/assets/vendor/sweph.js");
run("app/assets/js/vedic.js");
const V = globalThis.Vedic;
await V.init();

const LORDS = ["Sun", "Moon", "Mars", "Merc", "Sat", "Jup", "Rah", "Ven"];
const moonRe = /^Moon\b[^0-9]*?(\d+)\s(Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)\s(\d+)'\s(\d+)\.(\d+)"/;
const SIGNS = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"];

for (const f of readdirSync(join(ROOT, "research", "oracle")).filter((x) => x.endsWith(".txt"))) {
  const dump = readFileSync(join(ROOT, "research", "oracle", f), "latin1");
  const lines = dump.split(/\r?\n/);
  const mi = lines.findIndex((l) => moonRe.test(l));
  const m = moonRe.exec(lines[mi]);
  const moonLon = SIGNS.indexOf(m[2]) * 30 + +m[1] + +m[3] / 60 + +m[4] / 3600;
  const ai = lines.findIndex((l) => l.startsWith("Ashtottari Dasa"));
  let firstLord = null;
  for (let i = ai; i < Math.min(ai + 30, lines.length); i++) {
    for (const L of LORDS) if (lines[i].startsWith(L + " ")) { firstLord = L; break; }
    if (firstLord) break;
  }
  const nak = V.nakshatraOf(moonLon);
  console.log(f.replace(/\.txt$/, "").padEnd(42), "Moon", moonLon.toFixed(2).padStart(7), nak.name.padEnd(12), "->", firstLord);
}
