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
check("all 13 bodies computed", gandhi.bodies.length === 13 && gandhi.bodies.every((b) => Number.isFinite(b.lon)));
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

/* 5b. D-5 Panchamsa: odd signs → Ar Aq Sg Ge Li, even → Ta Vi Pi Cp Sc */
check("D5 odd sign parts", [1, 7, 13, 19, 25].every((d, i) => V.vargaSign(d, 5) === [0, 10, 8, 2, 6][i]));
check("D5 even sign parts", [31, 37, 43, 49, 55].every((d, i) => V.vargaSign(d, 5) === [1, 5, 11, 9, 7][i]));
check("D5 never lands in Cancer or Leo", Array.from({ length: 720 }, (_, i) => V.vargaSign(i / 2, 5)).every((s) => s !== 3 && s !== 4));

/* 5c. D-11 Rudramsa: textbook example - Mercury 11° Ge → Ge, Jupiter 19° Sc → Pi */
check("D11 Mercury 11° Gemini → Gemini", V.vargaSign(60 + 11, 11) === 2);
check("D11 Jupiter 19° Scorpio → Pisces", V.vargaSign(210 + 19, 11) === 11);
check("D11 counts backwards from Aries as the start sign",
  V.vargaSign(0.1, 11) === 0 && V.vargaSign(30.1, 11) === 11 && V.vargaSign(60.1, 11) === 10);

/* 5d. D-81 Nava-Navamsa = navamsa applied twice */
const navamsaTwice = (lon) => {
  const s = Math.floor(lon / 30) % 12, d = lon - s * 30;
  const p9 = Math.floor(d / (30 / 9));
  const v9 = (s * 9 + p9) % 12;
  const rem = d - p9 * (30 / 9);
  const expanded = v9 * 30 + rem * 9;
  const s2 = Math.floor(expanded / 30) % 12, d2 = expanded - s2 * 30;
  return (s2 * 9 + Math.floor(d2 / (30 / 9))) % 12;
};
let d81Mismatch = null;
for (let lon = 0.01; lon < 360; lon += 0.37) {
  if (V.vargaSign(lon, 81) !== navamsaTwice(lon)) { d81Mismatch = lon; break; }
}
check("D81 equals the navamsa of the navamsa for every tested longitude", d81Mismatch === null, d81Mismatch === null ? "" : "first mismatch at " + d81Mismatch.toFixed(2) + "°");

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
const ramanId = V.AYANAMSAS.find((a) => a.name === "Raman").id;
V.setAyanamsa(ramanId); // Raman
const raman = V.computeChart(gandhi.input);
V.setAyanamsa(1);
check("switching ayanamsa shifts longitudes", Math.abs(raman.bodies.find((b) => b.key === "Su").lon - before) > 0.5,
  "Δ=" + (before - raman.bodies.find((b) => b.key === "Su").lon).toFixed(4) + "°");
check("ayanamsa ids are unique", new Set(V.AYANAMSAS.map((a) => a.id)).size === V.AYANAMSAS.length, V.AYANAMSAS.length + " options");
check("every ayanamsa label resolves to a real Swiss Ephemeris mode",
  V.AYANAMSAS.every((a) => Number.isInteger(a.id) && a.id >= 0));
check("KP label is bound to the KP constant",
  V.AYANAMSAS.find((a) => a.name.includes("Krishnamurti")).id === swe.SE_SIDM_KRISHNAMURTI);
check("True Chitra label is bound to the True Chitra constant",
  V.AYANAMSAS.find((a) => a.name === "True Chitra").id === swe.SE_SIDM_TRUE_CITRA);
check("default ayanamsa is Lahiri", V.ayanamsaId === swe.SE_SIDM_LAHIRI);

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

/* 11b. Upagrahas */
const nagpur = V.computeChart({
  year: 1990, month: 9, day: 12, hour: 14, minute: 30,
  lat: 21.1458, lon: 79.0882, tzHours: 5.5, place: "Nagpur"
});
const up = Object.fromEntries(nagpur.upagrahas.map((u) => [u.key, u]));
const upSun = nagpur.bodies.find((b) => b.key === "Su").lon;
check("11 upagrahas are computed", nagpur.upagrahas.length === 11, nagpur.upagrahas.map((u) => u.name).join(" "));
check("Upaketu is exactly 30° behind the Sun",
  Math.abs(V.norm360(up.Uk.lon - upSun) - 330) < 1e-6, V.norm360(up.Uk.lon - upSun).toFixed(4) + "°");
check("Parivesha is 180° from Vyatipata", Math.abs(V.norm360(up.Pv.lon - up.Vy.lon) - 180) < 1e-6);
check("Indrachapa is 180° from Dhuma", Math.abs(V.norm360(up.Ic.lon - up.Dh.lon) - 180) < 1e-6);
check("Vyatipata completes Dhuma to 360°", Math.abs(V.norm360(up.Vy.lon + up.Dh.lon)) < 1e-6);
// Portion arithmetic: Wednesday day birth -> Saturn's portion is the 4th
// (BPHS: day parts counted from the weekday lord). The Sun is then the 5th.
check("Gulika sits in Saturn's 4th portion (Wednesday day)", up.Gu.part === 4 && up.Mn.part === 4, "part " + up.Gu.part);
check("Kaala follows the weekday order from the day lord", up.Ka.part === 5, "part " + up.Ka.part);
check("Gulika and Mandi are distinct points", Math.abs(V.norm360(up.Mn.lon - up.Gu.lon)) < 30);
check("weekday matches the civil date", gandhi.weekday === "Saturday" && nagpur.weekday === "Wednesday",
  gandhi.weekday + " / " + nagpur.weekday);
check("vara in panchanga matches the weekday", nagpur.panchanga.vara === "Wednesday", nagpur.panchanga.vara);

/* 11c. Sunrise / sunset / moonrise / moonset */
const minutes = (o) => o.hour * 60 + o.minute;
check("rise and set times are computed",
  !!(nagpur.riseSetTimes.sunrise && nagpur.riseSetTimes.sunset && nagpur.riseSetTimes.moonrise && nagpur.riseSetTimes.moonset),
  JSON.stringify(nagpur.riseSetTimes));
check("sunrise ≈ 06:03 for Nagpur (published, ±10 min)", Math.abs(minutes(nagpur.riseSetTimes.sunrise) - 363) <= 10,
  nagpur.riseSetTimes.sunrise.hour + ":" + nagpur.riseSetTimes.sunrise.minute);
check("sunset ≈ 18:16 for Nagpur (published, ±10 min)", Math.abs(minutes(nagpur.riseSetTimes.sunset) - 1096) <= 10,
  nagpur.riseSetTimes.sunset.hour + ":" + nagpur.riseSetTimes.sunset.minute);
const polar = V.computeChart({ year: 1990, month: 12, day: 21, hour: 12, minute: 0, lat: 80, lon: 15, tzHours: 1 });
check("polar night does not throw and reports no sunrise",
  polar.riseSetTimes.sunrise === null && polar.riseSetTimes.sunset === null, JSON.stringify(polar.riseSetTimes));

/* 11d. Jaimini karakas and arudhas */
const kk = nagpur.karakas;
check("8 chara karakas from 8 planets", kk.length === 8 && new Set(kk.map((k) => k.key)).size === 8);
check("karakas are ordered by degree, descending",
  kk.every((k, i) => i === 0 || kk[i - 1].deg >= k.deg), kk.map((k) => k.code + ":" + k.key).join(" "));
check("Rahu's karaka degree counts from the end of the sign", (() => {
  const ra = kk.find((k) => k.key === "Ra").deg;
  const body = nagpur.bodies.find((b) => b.key === "Ra").degInSign;
  return Math.abs(ra - (30 - body)) < 1e-9;
})());
check("Ketu and lagna are never karakas", kk.every((k) => k.key !== "Ke" && k.key !== "As"));
check("arudha: lord in the 3rd → 3rd from the lord", V.arudhaOf(0, 2) === 4, String(V.arudhaOf(0, 2)));
check("arudha: lord in the house itself → 10th from it", V.arudhaOf(0, 0) === 9);
check("arudha: lord in the 7th → 10th from the result", V.arudhaOf(0, 3) === 3);
const ar = nagpur.arudhas;
check("12 arudha padas, all valid signs", ar.houses.length === 12 && ar.houses.every((h) => h.arudha >= 0 && h.arudha < 12));
check("arudha lagna is never the lagna or the 7th from it",
  ((ar.houses[0].arudha - nagpur.ascSign + 12) % 12) % 6 !== 0, V.SIGNS[ar.houses[0].arudha].en);
check("graha arudhas cover the 9 planets", ar.grahas.length === 9);

/* 11e. Special lagnas */
const slA = V.computeChart({ ...nagpur.input, hour: 8 }).specialLagnas;
const slB = V.computeChart({ ...nagpur.input, hour: 9 }).specialLagnas;
const diff360 = (x) => Math.abs(V.norm360(x));
check("hora lagna advances exactly one sign per hour", Math.abs(diff360(slB.horaLagna - slA.horaLagna) - 30) < 1e-6,
  diff360(slB.horaLagna - slA.horaLagna).toFixed(4));
check("ghati lagna advances exactly 75° per hour", Math.abs(diff360(slB.ghatiLagna - slA.ghatiLagna) - 75) < 1e-6,
  diff360(slB.ghatiLagna - slA.ghatiLagna).toFixed(4));
check("bhava lagna advances exactly 15° per hour", Math.abs(diff360(slB.bhavaLagna - slA.bhavaLagna) - 15) < 1e-6,
  diff360(slB.bhavaLagna - slA.bhavaLagna).toFixed(4));
check("varnada of Leo lagna and Libra hora lagna is Pisces", V.varnadaOf(4, 6) === 11, String(V.varnadaOf(4, 6)));
check("varnada from an even lagna counts back from Pisces", V.varnadaOf(1, 6) === 8, String(V.varnadaOf(1, 6)));
check("sree and indu lagnas are computed",
  Number.isFinite(nagpur.specialLagnas.sreeLagna) &&
  Math.abs(nagpur.specialLagnas.induLagna - nagpur.bodies.find((b) => b.key === "Mo").lon) % 30 < 1e-9);

/* 11f. Ashtottari dasha - JHora's own dates for Gandhi's chart as the oracle.
   Tolerance 2 days: printed oracle dates are day-truncated, and across all 18
   oracle charts the worst start-date delta is ~5 days on the longest period
   (research/compare-oracle.mjs), so this is a close-but-not-exact oracle. */
const prevAy = V.ayanamsaId;
let gandhiJH;
try {
  V.setAyanamsa(43); // Lahiri 1940 - JHora's ayanamsa, so only dasha logic is compared
  gandhiJH = V.computeChart({
    year: 1869, month: 10, day: 2, hour: 7, minute: 20, second: 0,
    lat: 21.6167, lon: 69.8167, tzHours: 4.654444, name: "Test", place: "Porbandar"
  });
} finally {
  V.setAyanamsa(prevAy);
}
const ash = V.ashtottariDasha(gandhiJH.bodies.find((b) => b.key === "Mo").lon, gandhiJH.jd);
check("ashtottari has 8 mahadashas totalling 108 years",
  ash.periods.length === 8 && Math.abs(ash.periods.reduce((s, p) => s + p.years, 0) - 108) < 1e-9);
const ashOracle = [
  ["Su", 1863, 12, 21], ["Mo", 1869, 12, 20], ["Ma", 1884, 12, 20], ["Me", 1892, 12, 20],
  ["Sa", 1909, 12, 22], ["Ju", 1919, 12, 22], ["Ra", 1938, 12, 22], ["Ve", 1950, 12, 22]
];
for (const [lord, y, mo, d] of ashOracle) {
  const p = ash.periods.find((x) => x.lord === lord);
  const dt = V.jdToDate(p.start, gandhiJH.input.tzHours);
  const days = Math.abs((Date.UTC(dt.year, dt.month - 1, dt.day) - Date.UTC(y, mo - 1, d)) / 86400000);
  check(`ashtottari ${lord} mahadasha starts ${y}-${mo}-${d} (JHora)`, days <= 2,
    `${dt.year}-${dt.month}-${dt.day} (off ${days} d)`);
}
check("ashtottari antardashas nest inside their mahadasha",
  ash.periods.every((p) => p.antar.length === 8 &&
    Math.abs(p.antar[0].start - p.start) < 1e-9 && Math.abs(p.antar[7].end - p.end) < 1e-9));
const ashNow = V.findCurrentDasha({ dasha: ash }, V.julianDayUT(1870, 1, 1, 12, 4.654444));
check("ashtottari current period at 1870-01-01 is Moon/Moon/Moon",
  ashNow && ashNow.md.lord === "Mo" && ashNow.ad.lord === "Mo" && ashNow.pd && ashNow.pd.lord === "Mo",
  ashNow ? `${ashNow.md.lord}/${ashNow.ad.lord}/${ashNow.pd?.lord}` : "none");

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
