// Foundation tests: settings, chart records, .jhd import/export.
//   node app/tools/test-foundation.mjs
//
// The .jhd sample is synthesized from the field values documented in
// research/REVERSE-ENGINEERING.md section 5 (Gandhi's chart date is 2 Oct 1869;
// the coordinates and offset are the ones decoded from the real samples).
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const run = (p) => vm.runInThisContext(readFileSync(join(ROOT, p), "utf8"), { filename: p });
run("app/assets/js/core/settings.js");
run("app/assets/js/core/chart.js");
run("app/assets/js/tools/jhd.js");

const { Settings, Chart, Jhd } = globalThis.Hora;

let failures = 0;
const check = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
  if (!ok) failures++;
};
const near = (a, b, eps = 1e-4) => Math.abs(a - b) < eps;
const throws = (fn) => {
  try { fn(); return false; } catch (e) { return true; }
};

/* 1. Settings */
const s0 = Settings.create();
check("defaults are Lahiri + whole-sign + mean node",
  s0.ayanamsa === 1 && s0.houseSystem === "whole-sign" && s0.node === "mean", JSON.stringify(s0));
check("defaults are returned as a fresh object", Settings.create() !== Settings.create());
check("override keeps other defaults", Settings.create({ ayanamsa: 2 }).houseSystem === "whole-sign");
check("unknown house system is rejected", throws(() => Settings.create({ houseSystem: "vedic" })));
check("validate lists every bad field",
  Settings.validate({ ...Settings.DEFAULTS, houseSystem: "x", node: "y" }).length === 2);

/* 2. Chart records */
const rec = Chart.create({
  id: "chart-1", now: "2026-12-12T10:00:00.000Z", name: "Test chart",
  birth: { year: 1869, month: 10, day: 2, hour: 7, minute: 12, lat: 21.64, lon: 69.6, tz: 4.64, place: "Porbandar" },
  settings: { ayanamsa: 1 }
});
check("chart record is complete", rec.id === "chart-1" && rec.version === 1 && rec.birth.place === "Porbandar");
check("chart carries a settings snapshot", rec.settings.ayanamsa === 1 && rec.settings.houseSystem === "whole-sign");
check("chart timestamps use the injected clock", rec.createdAt === "2026-12-12T10:00:00.000Z" && rec.updatedAt === rec.createdAt);
check("chart validation accepts a good record", Chart.validate(rec).length === 0);
check("chart validation rejects impossible latitude",
  Chart.validate({ ...rec, birth: { ...rec.birth, lat: 95 } }).some((e) => e.includes("lat")));
check("create rejects invalid birth data", throws(() => Chart.create({ birth: { year: 1869, month: 13, day: 2, lat: 0, lon: 0, tz: 0 } })));
check("create rejects a non-numeric hour", throws(() => Chart.create({ birth: { year: 1869, month: 10, day: 2, hour: "abc", lat: 0, lon: 0, tz: 0 } })));
const upd = Chart.update(rec, { name: "Renamed", birth: { minute: 30 } }, "2026-12-12T11:00:00.000Z");
check("update keeps identity, refreshes timestamp",
  upd.id === rec.id && upd.createdAt === rec.createdAt && upd.updatedAt === "2026-12-12T11:00:00.000Z");
check("update merges birth fields", upd.birth.minute === 30 && upd.birth.hour === 7);
check("update rejects bad settings", throws(() => Chart.update(rec, { settings: { node: "sideways" } })));

/* 3. .jhd field decoding - values decoded from the real samples */
check("DD.MM 81.08 = 81°08'", near(Jhd.parseDdMm(81.08), 81 + 8 / 60));
check("DD.MM 16.10 = 16°10'", near(Jhd.parseDdMm(16.1), 16 + 10 / 60));
check("DD.MM 21.37 = 21°37'", near(Jhd.parseDdMm(21.37), 21 + 37 / 60));
check("DD.MM 69.49 = 69°49'", near(Jhd.parseDdMm(69.49), 69 + 49 / 60));
check("HH.MM 5.30 = 5h30m", near(Jhd.parseHhMm(5.3), 5.5));
check("HH.MM 4.392667 = 4h39m16s", near(Jhd.parseHhMm(4.392667), 4 + 39.2667 / 60, 1e-3));
check("DD.MM round trip", near(Jhd.parseDdMm(Jhd.toDdMm(-69.816667)), -69.816667));
check("HH.MM round trip", near(Jhd.parseHhMm(Jhd.toHhMm(5.5)), 5.5));
check("minutes never round to 60", Jhd.toDdMm(29.9999999) < 30.0001);

/* 4. Full .jhd parse */
const JHD = [
  "10", "2", "1869", "7.200000", "-4.392667", "-69.490000", "21.370000",
  "0.000000", "4.654444", "4.654444", "0", "0", "Porbandar", "India"
].join("\r\n") + "\r\n";
const f = Jhd.parse(JHD);
check("date fields parse", f.year === 1869 && f.month === 10 && f.day === 2);
check("birth time parses as HH.MM by default", f.hour === 7 && f.minute === 20 && f.second === 0);
check("offset is sign-flipped back to +04:39", near(f.tz, 4.654445, 1e-3));
check("longitude is sign-flipped back to east", near(f.lon, 69.816667));
check("latitude stays north positive", near(f.lat, 21.616667));
check("place and country parse", f.place === "Porbandar" && f.country === "India");
check("offset agrees with the decimal-hour lines", f.offsetConsistent === true);
check("decimal birth-time mode reads 7.2h as 07:12",
  (() => { const g = Jhd.parse(JHD, { birthTimeEncoding: "decimal" }); return g.hour === 7 && g.minute === 12; })());

/* 5. .jhd round trip and chart conversion */
const again = Jhd.parse(Jhd.format(f));
check("round trip keeps the date", again.year === f.year && again.month === f.month && again.day === f.day);
check("round trip keeps time within a second",
  Math.abs((again.hour * 3600 + again.minute * 60 + again.second) - (f.hour * 3600 + f.minute * 60 + f.second)) <= 1);
check("round trip keeps coordinates", near(again.lon, f.lon) && near(again.lat, f.lat));
check("round trip keeps the offset", near(again.tz, f.tz));
check("round trip keeps place", again.place === f.place && again.country === f.country);
const imported = Jhd.importChart(JHD, { ayanamsa: 2 });
check("import builds a chart record", imported.birth.year === 1869 && imported.birth.place === "Porbandar, India");
check("import applies the requested settings", imported.settings.ayanamsa === 2);
const exported = Jhd.parse(Jhd.exportChart(imported));
check("export writes back the same birth data",
  exported.year === 1869 && exported.month === 10 && exported.day === 2 && near(exported.lon, f.lon) && near(exported.tz, f.tz));

/* 6. Errors */
check("too few lines are rejected", throws(() => Jhd.parse("10\r\n2\r\n1869\r\n")));
check("a non-numeric field is rejected", throws(() => Jhd.parse(JHD.replace("1869", "abc"))));

console.log(failures === 0 ? "\nALL FOUNDATION TESTS PASSED" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
