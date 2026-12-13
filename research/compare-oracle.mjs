// Compares our engine against Jagannatha Hora's own "Copy complete
// calculations" dumps (research/oracle/*.txt) for the same .jhd charts.
//   node research/compare-oracle.mjs
// Raw dumps and .jhd files stay local; this prints the agreement summary.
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

const JH = "C:\\Program Files (x86)\\Jagannatha Hora\\data";
const SIGNS = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"];
const signLon = (sign, d, m, s) => SIGNS.indexOf(sign) * 30 + d + m / 60 + s / 3600;
const diff = (a, b) => Math.abs(V.norm360(a - b + 180) - 180);
const arcsec = (a, b) => diff(a, b) * 3600;

function ddmm(v) {
  const s = Math.sign(v), a = Math.abs(v);
  const d = Math.floor(a), m = (a - d) * 100;
  return s * (d + m / 60 + (m % 1) * 100 / 3600);
}
const MONTHS = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
function headerInput(dump) {
  const date = /^Date:\s+(\w+)\s+(\d+),\s+(\d+)/m.exec(dump);
  const time = /^Time:\s+(\d+):(\d+):(\d+)\s+(am|pm)/m.exec(dump);
  const tz = /^Time Zone:\s+(-?\d+):(\d+):(\d+)\s+\((East|West) of GMT\)/m.exec(dump);
  const place = /^Place:\s+(\d+)\s+([EW])\s+(\d+)'\s+(\d+)"?,\s+(\d+)\s+([NS])\s+(\d+)'\s+(\d+)"/m.exec(dump);
  if (!date || !time || !tz || !place) return null;
  let hour = +time[1] % 12;
  if (time[4] === "pm") hour += 12;
  const tzHours = (+tz[1] + +tz[2] / 60 + +tz[3] / 3600) * (tz[4] === "East" ? 1 : -1);
  const lon = (+place[1] + +place[3] / 60 + +place[4] / 3600) * (place[2] === "E" ? 1 : -1);
  const lat = (+place[5] + +place[7] / 60 + +place[8] / 3600) * (place[6] === "N" ? 1 : -1);
  return { year: +date[3], month: MONTHS[date[1]], day: +date[2], hour, minute: +time[2], second: +time[3], tzHours, lon, lat };
}

function parseJhd(text) {
  const L = text.split(/\r?\n/);
  const tz = L[8] !== undefined && L[8] !== "" ? -Number(L[8]) : -ddmm(Number(L[4]));
  return {
    month: +L[0], day: +L[1], year: +L[2], hour: +L[3],
    tzHours: tz,
    lon: ddmm(-Number(L[5])), lat: ddmm(Number(L[6])),
    place: L[12] || "unknown",
  };
}

const posRe = /^(Lagna|Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)\b[^0-9]*?(\d+)\s(Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)\s(\d+)'\s(\d+)\.(\d+)"/;
const slRe = /^(Bhava Lagna|Hora Lagna|Ghati Lagna|Varnada Lagna|Sree Lagna|Indu Lagna)\s+(\d+)\s(Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)\s(\d+)'\s(\d+)\.(\d+)"/;
const ayRe = /^Ayanamsa:\s+(\d+)-(\d+)-([\d.]+)/m;

const KEY = { Lagna: "As", Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju", Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke" };
const SLKEY = { "Bhava Lagna": "bhavaLagna", "Hora Lagna": "horaLagna", "Ghati Lagna": "ghatiLagna", "Varnada Lagna": "varnadaLagna", "Sree Lagna": "sreeLagna", "Indu Lagna": "induLagna" };
const slWorst = {};


let charts = 0, compared = 0;
const worst = { body: 0, sl: 0, ay: 0, ash: 0 };
const worstRows = [];
const rows = [];
for (const f of readdirSync(join(ROOT, "research", "oracle")).filter((f) => f.endsWith(".txt"))) {
  const name = f.replace(/\.txt$/, "");
  const dump = readFileSync(join(ROOT, "research", "oracle", f), "latin1");
  const input = headerInput(dump);
  if (!input) { console.log("  no header:", name); continue; }
  const chart = V.computeChart(input);
  charts++;
  const bodyByKey = Object.fromEntries(chart.bodies.map((b) => [b.key, b.lon]));
  const seen = new Set();
  for (const line of dump.split(/\r?\n/)) {
    let m;
    if ((m = posRe.exec(line))) {
      const key = KEY[m[1]];
      if (seen.has(key)) continue;
      seen.add(key);
      const jh = signLon(m[3], +m[2], +m[4], +m[5]);
      const ours = bodyByKey[key];
      if (Number.isFinite(ours)) {
        const d = arcsec(ours, jh);
        compared++;
        worstRows.push({ chart: name, body: m[1], d, ours, jh });
        if (d > worst.body) { worst.body = d; }
      }
    } else if ((m = slRe.exec(line))) {
      const jh = signLon(m[3], +m[2], +m[4], +m[5]);
      const ours = chart.specialLagnas?.[SLKEY[m[1]]];
      if (Number.isFinite(ours)) {
        const d = arcsec(ours, jh);
        if (!slWorst[m[1]] || d > slWorst[m[1]]) slWorst[m[1]] = d;
      }
    }
  }
  const ay = ayRe.exec(dump);
  if (ay) {
    const jh = signLon("Ar", +ay[1], +ay[2], +ay[3]);
    worst.ay = Math.max(worst.ay, arcsec(chart.ayanamsa, jh));
  }

  // Ashtottari mahadasha starts vs JHora's printed dates.
  const ash = V.ashtottariDasha(chart.bodies.find((b) => b.key === "Mo").lon, chart.jd);
  const ashLords = { Sun: "Su", Moon: "Mo", Mars: "Ma", Merc: "Me", Sat: "Sa", Jup: "Ju", Rah: "Ra", Ven: "Ve" };
  let inAsh = false, seenAsh = new Set();
  for (const line of dump.split(/\r?\n/)) {
    if (line.startsWith("Ashtottari Dasa")) { inAsh = true; continue; }
    if (!inAsh) continue;
    const am = /^(Sun|Moon|Mars|Merc|Sat|Jup|Rah|Ven)\s+\w{3,5}\s+(\d{4})-(\d{2})-(\d{2})/.exec(line);
    if (!am) continue;
    const lord = ashLords[am[1]];
    if (seenAsh.has(lord)) continue;
    seenAsh.add(lord);
    const p = ash.periods.find((x) => x.lord === lord);
    if (!p) continue;
    const dt = V.jdToDate(p.start, input.tzHours);
    const jhMs = Date.UTC(+am[2], +am[3] - 1, +am[4]);
    const ourMs = Date.UTC(dt.year, dt.month - 1, dt.day);
    const days = Math.abs(ourMs - jhMs) / 86400000;
    worst.ash = Math.max(worst.ash, days);
    if (days > 2.5) console.log(`  ashtottari ${name} ${lord}: ${days} d`);
  }
  if (seenAsh.size !== 8) console.log(`  ashtottari ${name}: only ${seenAsh.size} mahadashas found`);
}
console.log(`charts compared: ${charts}, body positions: ${compared}`);
console.log(`worst body delta:  ${worst.body.toFixed(2)} arcsec`);
console.log(`worst special-lagna delta: ${worst.sl.toFixed(2)} arcsec`);
console.log(`worst ayanamsa delta: ${worst.ay.toFixed(2)} arcsec`);
console.log(`worst ashtottari md date delta: ${worst.ash.toFixed(1)} days`);
for (const [k, v] of Object.entries(slWorst)) console.log(`  special lagna ${k}: worst ${v.toFixed(1)}"`);
for (const r of worstRows.sort((a, b) => b.d - a.d).slice(0, 10)) {
  console.log(`  ${r.chart} ${r.body}: ${r.d.toFixed(1)}" ours=${r.ours.toFixed(3)} jhora=${r.jh.toFixed(3)}`);
}
