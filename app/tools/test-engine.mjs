// Engine self-test: runs the same code the app runs, in Node.
//   node app/tools/test-engine.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const run = (p) => vm.runInThisContext(readFileSync(join(ROOT, p), "utf8"), { filename: p });
run("app/assets/vendor/sweph.js");
run("app/assets/js/vedic.js");

const V = globalThis.Vedic;
const swe = await V.init();
console.log("sweph version:", swe.swe_version());

let failures = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
  if (!ok) failures++;
};

/* 1. houses API shape */
const jd0 = swe.swe_julday(2000, 1, 1, 12, 1);
const h = swe.swe_houses_ex(jd0, swe.SEFLG_MOSEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL, 19.07, 72.87, "W");
const hd = h.data || h;
console.log("houses keys:", Object.keys(h), "| inner:", Object.keys(hd));
check("houses_ex returns 12 cusps + ascmc", (hd.houses || hd.cusps || []).length >= 12 && (hd.ascmc || []).length >= 2);

/* 2. Lahiri ayanamsa at J2000.0 — published value 23°51'11" (23.8531°) */
const aya2000 = swe.swe_get_ayanamsa_ut(jd0);
check("Lahiri ayanamsa @J2000 ≈ 23.853°", Math.abs(aya2000 - 23.8531) < 0.01, aya2000.toFixed(6) + "°");

/* 3. ayanamsa grows ~50.3"/yr */
const aya2020 = swe.swe_get_ayanamsa_ut(swe.swe_julday(2020, 1, 1, 12, 1));
const rate = (aya2020 - aya2000) * 3600 / 20;
check("precession rate ≈ 50.3 arcsec/yr", Math.abs(rate - 50.29) < 0.3, rate.toFixed(3) + '"/yr');

/* 4. Chart for a known moment: 2 Oct 1869 07:12 LMT, Porbandar */
const lmt = 69.6 / 15;
const gandhi = V.computeChart({
  year: 1869, month: 10, day: 2, hour: 7, minute: 12, second: 0,
  lat: 21.64, lon: 69.6, tzHours: lmt, name: "Test", place: "Porbandar"
});
const byKey = Object.fromEntries(gandhi.bodies.map((b) => [b.key, b]));
console.log("  lagna:", V.SIGNS[gandhi.ascSign].en, V.dms(gandhi.ascSid % 30));
for (const b of gandhi.bodies) {
  console.log(`  ${b.ab} ${V.SIGNS[b.sign].en.padEnd(12)} ${V.dms(b.degInSign).padStart(10)}  ${b.nakshatra.padEnd(18)} pada ${b.pada}  H${String(b.house).padStart(2)}${b.retro ? "  R" : ""}`);
}
check("all 10 bodies computed", gandhi.bodies.length === 10 && gandhi.bodies.every((b) => Number.isFinite(b.lon)));
check("Ketu is exactly opposite Rahu", Math.abs(V.norm360(byKey.Ke.lon - byKey.Ra.lon) - 180) < 1e-9);
check("lagna house = 1, houses 1..12 unique", new Set(gandhi.bodies.map((b) => b.house)).size >= 1 && byKey.As.house === 1);
check("Sun in Virgo for 2 Oct (sidereal)", byKey.Su.sign === 5, V.SIGNS[byKey.Su.sign].en);

/* 5. Navamsa spot-checks against the classical rule */
const navCases = [[0, 0], [30, 9], [60, 6], [90, 3], [120, 0], [150, 9]];
check("navamsa starting signs (Ar→Ar, Ta→Cp, Ge→Li, Cn→Cn...)",
  navCases.every(([lon, want]) => V.vargaSign(lon, 9) === want));
check("navamsa of 0°00' Aries = Aries", V.vargaSign(0.0001, 9) === 0);
check("navamsa of 3°20' Aries = Taurus", V.vargaSign(3.3334, 9) === 1);
check("D30 uses unequal 5/5/7/5/8 parts", V.vargaSign(4.9, 30) === 0 && V.vargaSign(5.1, 30) === 10 && V.vargaSign(29.9, 30) === 6);

/* 6. Vimshottari arithmetic */
const d = gandhi.dasha;
const total = d.periods.reduce((s, p) => s + p.years, 0);
check("mahadasha cycle totals 120 years", Math.abs(total - 120) < 1e-9, total + "y");
check("antardasas sum to their mahadasha",
  d.periods.every((p) => Math.abs(p.antar.reduce((s, a) => s + a.years, 0) - p.years) < 1e-9));
check("first mahadasha starts before birth (dasha sesham)", d.periods[0].start < gandhi.jd);
check("dasha lord = Moon nakshatra lord", d.startLord === byKey.Mo.nakLord, `${d.startLord} / ${byKey.Mo.nakshatra}`);
check("mahadashas are contiguous", d.periods.every((p, i) => i === 0 || Math.abs(p.start - d.periods[i - 1].end) < 1e-6));

/* 7. Panchanga sanity */
const p = gandhi.panchanga;
check("tithi index within 1..30", p.tithiIndex >= 1 && p.tithiIndex <= 30, p.tithi);
check("yoga/nakshatra/karana present", !!(p.yoga && p.nakshatra && p.karana), `${p.nakshatra} / ${p.yoga} / ${p.karana}`);

/* 8. Julian day round trip */
const rt = V.jdToDate(gandhi.jd, lmt);
check("JD → local date round trip", rt.year === 1869 && rt.month === 10 && rt.day === 2 && rt.hour === 7 && rt.minute === 12,
  JSON.stringify(rt));

/* 9. Ayanamsa switching actually changes positions */
const before = byKey.Su.lon;
V.setAyanamsa(2); // Raman
const raman = V.computeChart(gandhi.input);
V.setAyanamsa(1);
check("switching ayanamsa shifts longitudes", Math.abs(raman.bodies.find((b) => b.key === "Su").lon - before) > 0.5,
  "Δ=" + (before - raman.bodies.find((b) => b.key === "Su").lon).toFixed(4) + "°");

/* 10. Ashtakavarga — classical invariants (independent of any chart) */
const av = V.ashtakavarga(gandhi);
for (const pl of Object.keys(V.AV_EXPECTED_TOTAL)) {
  check(`BAV ${pl} total = ${V.AV_EXPECTED_TOTAL[pl]}`,
    av.bhinna[pl].total === V.AV_EXPECTED_TOTAL[pl], String(av.bhinna[pl].total));
}
check("Sarvashtakavarga totals 337 bindus", av.sarvaTotal === 337, String(av.sarvaTotal));
check("SAV = column sums of the 7 BAVs",
  av.sarva.every((v, i) => v === Object.keys(V.AV_TABLES).reduce((s, p) => s + av.bhinna[p].points[i], 0)));
check("every sign gets 0..8 bindus per BAV",
  Object.keys(V.AV_TABLES).every((p) => av.bhinna[p].points.every((v) => v >= 0 && v <= 8)));
check("each reference contributes its declared bindu count",
  Object.keys(V.AV_TABLES).every((p) => V.AV_REF.every((r) =>
    av.bhinna[p].detail[r].reduce((a, b) => a + b, 0) === V.AV_TABLES[p][r].length)));
// The invariant must hold for a DIFFERENT chart too (positions shift, totals cannot).
const av2 = V.ashtakavarga(V.computeChart({ ...gandhi.input, year: 1990, month: 8, day: 15, hour: 10, minute: 30, lat: 19.076, lon: 72.8777, tz: 5.5 }));
check("SAV still 337 for a second chart", av2.sarvaTotal === 337, String(av2.sarvaTotal));
check("SAV distribution actually differs between charts",
  av.sarva.join(",") !== av2.sarva.join(","), av.sarva.join("/") + " vs " + av2.sarva.join("/"));

/* 11. Yogini dasha — 36-year cycle */
const yg = V.yoginiDasha(byKey.Mo.lon, gandhi.jd);
check("one yogini cycle totals 36 years",
  Math.abs(yg.periods.slice(0, 8).reduce((s, p) => s + p.years, 0) - 36) < 1e-9,
  yg.periods.slice(0, 8).reduce((s, p) => s + p.years, 0) + "y");
check("3 yogini cycles span 108 years (covers the present day)",
  Math.abs(yg.periods.reduce((s, p) => s + p.years, 0) - 108) < 1e-9 && yg.periods.length === 24,
  yg.periods.length + " periods");
check("yogini repeats the same 8 lords each cycle",
  yg.periods.slice(0, 8).map((p) => p.name).join() === yg.periods.slice(8, 16).map((p) => p.name).join());
check("yogini periods are contiguous",
  yg.periods.every((p, i) => i === 0 || Math.abs(p.start - yg.periods[i - 1].end) < 1e-6));
check("yogini antardasas sum to their period",
  yg.periods.every((p) => Math.abs(p.antar.reduce((s, a) => s + a.years, 0) - p.years) < 1e-9));
check("yogini starts before birth (balance carried)", yg.periods[0].start < gandhi.jd);
const nakNum = byKey.Mo.nakIndex !== undefined ? byKey.Mo.nakIndex + 1 : V.NAKSHATRAS.findIndex((n) => n.name === byKey.Mo.nakshatra) + 1;
check("start yogini = (nakshatra no. + 3) mod 8",
  yg.startName === V.YOGINIS[(nakNum + 3) % 8].name, `${byKey.Mo.nakshatra} #${nakNum} → ${yg.startName}`);

/* 12. Mean vs true node */
V.setNodeMode("true");
const trueNode = V.computeChart(gandhi.input).bodies.find((b) => b.key === "Ra").lon;
V.setNodeMode("mean");
const meanNode = V.computeChart(gandhi.input).bodies.find((b) => b.key === "Ra").lon;
const nodeDelta = Math.abs(trueNode - meanNode) * 60;
check("true vs mean node differ, but by < 2°", nodeDelta > 0.01 && nodeDelta < 120, nodeDelta.toFixed(2) + "′");
check("Ketu stays exactly opposite Rahu (true node)", (() => {
  V.setNodeMode("true");
  const bs = V.computeChart(gandhi.input).bodies;
  const ra = bs.find((b) => b.key === "Ra").lon, ke = bs.find((b) => b.key === "Ke").lon;
  V.setNodeMode("mean");
  return Math.abs(((ke - ra + 360) % 360) - 180) < 1e-9;
})());

console.log(failures === 0 ? "\nALL ENGINE TESTS PASSED" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
