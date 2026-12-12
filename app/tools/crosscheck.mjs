// Independent accuracy cross-check.
// Swiss Ephemeris (Moshier, what the APK uses) vs astronomy-engine (MIT, a
// completely separate VSOP87/ELP implementation) for planets, and vs a numeric
// horizon search for the ascendant.
//   npm i --prefix /opt/xcheck astronomy-engine
//   node app/tools/crosscheck.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const run = (p) => vm.runInThisContext(readFileSync(join(ROOT, p), "utf8"), { filename: p });
run("app/assets/vendor/sweph.js");
run("app/assets/js/vedic.js");
const V = globalThis.Vedic;
const swe = await V.init();

// Self-bootstrapping: the sandbox is ephemeral, so fetch the reference
// ephemeris if it is not already installed.
const require = createRequire("/opt/xcheck/");
let A;
try { A = require("astronomy-engine"); }
catch {
  const { execSync } = await import("node:child_process");
  const { mkdirSync } = await import("node:fs");
  mkdirSync("/opt/xcheck", { recursive: true });
  console.log("installing reference ephemeris (astronomy-engine)…");
  execSync("npm i --silent --no-audit --no-fund --prefix /opt/xcheck astronomy-engine",
    { stdio: "inherit", timeout: 300000 });
  A = require("astronomy-engine");
}

const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const norm = (x) => ((x % 360) + 360) % 360;
const angDiff = (a, b) => { let d = norm(a - b); return d > 180 ? d - 360 : d; };

function jdFromUtcDate(d) {
  return swe.swe_julday(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(),
    d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600, 1);
}

// astronomy-engine geocentric ecliptic longitude of date (tropical)
function aeLongitude(body, date) {
  if (body === "Sun") {
    return norm(A.SunPosition(date).elon);
  }
  if (body === "Moon") {
    const v = A.GeoMoon(date);
    const e = A.Ecliptic(v);
    return norm(e.elon);
  }
  const v = A.GeoVector(body, date, true);
  return norm(A.Ecliptic(v).elon);
}

// Independent ascendant: scan the ecliptic for the point on the eastern horizon.
function ascendantNumeric(date, lat, lon) {
  const eps = A.e_tilt(date).tobl * D2R;      // true obliquity of date
  const gast = A.SiderealTime(date) * 15;      // degrees
  const lst = norm(gast + lon);
  const obs = new A.Observer(lat, lon, 0);
  const altOf = (lam) => {
    const l = lam * D2R;
    const sinDec = Math.sin(eps) * Math.sin(l);
    const dec = Math.asin(sinDec);
    const ra = norm(Math.atan2(Math.cos(eps) * Math.sin(l), Math.cos(l)) * R2D);
    const H = norm(lst - ra) * D2R;
    const phi = lat * D2R;
    return Math.asin(Math.sin(phi) * sinDec + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) * R2D;
  };
  const hourAngle = (lam) => {
    const l = lam * D2R;
    const ra = norm(Math.atan2(Math.cos(eps) * Math.sin(l), Math.cos(l)) * R2D);
    let H = norm(lst - ra);
    return H > 180 ? H - 360 : H; // negative = east of the meridian (rising side)
  };
  let best = null;
  for (let lam = 0; lam < 360; lam += 0.5) {
    const a0 = altOf(lam), a1 = altOf(lam + 0.5);
    if (a0 * a1 < 0) { // a horizon crossing — could be rising (east) or setting (west)
      let lo = lam, hi = lam + 0.5;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (altOf(lo) * altOf(mid) <= 0) hi = mid; else lo = mid;
      }
      const root = (lo + hi) / 2;
      if (hourAngle(root) < 0) { best = root; break; } // eastern horizon = ascendant
    }
  }
  return best;
}

const CASES = [
  { label: "Porbandar 1869-10-02 07:12 LMT", lat: 21.64, lon: 69.6, tz: 69.6 / 15, local: [1869, 10, 2, 7, 12, 0] },
  { label: "Machilipatnam 1970-04-04 17:30 IST", lat: 16.1, lon: 81.08, tz: 5.5, local: [1970, 4, 4, 17, 30, 0] },
  { label: "London 2000-01-01 12:00 GMT", lat: 51.5, lon: -0.13, tz: 0, local: [2000, 1, 1, 12, 0, 0] },
  { label: "New York 2026-11-12 09:00 EST", lat: 40.71, lon: -74.01, tz: -5, local: [2026, 11, 12, 9, 0, 0] },
  { label: "Sydney 1995-07-15 22:45 AEST", lat: -33.87, lon: 151.21, tz: 10, local: [1995, 7, 15, 22, 45, 0] }
].map((c) => {
  const [y, mo, d, h, mi, s] = c.local;
  // local wall clock -> UTC, exactly as the app does
  const ms = Date.UTC(y, mo - 1, d, h, mi, s) - c.tz * 3600 * 1000;
  return { ...c, date: new Date(ms) };
});
const BODIES = [["Su", "Sun"], ["Mo", "Moon"], ["Ma", "Mars"], ["Me", "Mercury"], ["Ju", "Jupiter"], ["Ve", "Venus"], ["Sa", "Saturn"]];

let worstPlanet = 0, worstAsc = 0, fails = 0;
for (const c of CASES) {
  const jd = jdFromUtcDate(c.date);
  const aya = swe.swe_get_ayanamsa_ut(jd);
  console.log(`\n${c.label}   (ayanamsa ${aya.toFixed(5)}°)`);
  for (const [key, body] of BODIES) {
    const sw = swe.swe_calc_ut(jd, V.PLANETS.find((p) => p.key === key).se, swe.SEFLG_MOSEPH | swe.SEFLG_SPEED)[0];
    const ae = aeLongitude(body, c.date);
    const d = Math.abs(angDiff(sw, ae)) * 3600; // arcsec
    worstPlanet = Math.max(worstPlanet, d);
    const ok = d < 60;
    if (!ok) fails++;
    console.log(`  ${ok ? "ok " : "BAD"} ${body.padEnd(8)} sweph ${sw.toFixed(5)}°  astronomy-engine ${ae.toFixed(5)}°  Δ ${d.toFixed(2)}"`);
  }
  const chart = V.computeChart({
    year: c.local[0], month: c.local[1], day: c.local[2], hour: c.local[3], minute: c.local[4], second: 0,
    lat: c.lat, lon: c.lon, tzHours: c.tz
  });
  const ascTropical = norm(chart.ascSid + aya);
  const ascNum = ascendantNumeric(c.date, c.lat, c.lon);
  const da = Math.abs(angDiff(ascTropical, ascNum)) * 3600;
  worstAsc = Math.max(worstAsc, da);
  const okA = da < 120;
  if (!okA) fails++;
  console.log(`  ${okA ? "ok " : "BAD"} Ascendant  app(tropical) ${ascTropical.toFixed(5)}°  horizon-search ${ascNum.toFixed(5)}°  Δ ${da.toFixed(2)}"`);
  console.log(`      → sidereal lagna ${V.SIGNS[chart.ascSign].en} ${V.dms(chart.ascSid % 30)}`);
}

console.log(`\nworst planet Δ = ${worstPlanet.toFixed(2)} arcsec`);
console.log(`worst ascendant Δ = ${worstAsc.toFixed(2)} arcsec`);
console.log(fails === 0 ? "CROSS-CHECK PASSED" : `${fails} CROSS-CHECK FAILURE(S)`);
process.exit(fails ? 1 : 0);
