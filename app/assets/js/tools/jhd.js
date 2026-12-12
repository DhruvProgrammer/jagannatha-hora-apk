/* Hora - Jagannatha Hora .jhd chart file reader/writer.
 *
 * The format was decoded in research/REVERSE-ENGINEERING.md section 5:
 * plain ASCII, one field per line, CRLF.
 *
 *   1 month        2 day          3 year        4 local birth time
 *   5 UTC offset   6 longitude    7 latitude    8 reserved (0.000000)
 *   9 UTC offset (decimal hours)  10 same     11 flag   12 atlas place id
 *   13 place name  14 country     15-18 optional pressure/temperature block
 *
 * Angles are stored as DD.MM (degrees.minutes), not decimal degrees, and the
 * offset/longitude are sign-flipped (east negative). Birth time on line 4 is
 * ambiguous - HH.MM or decimal hours both fit the samples - so callers can
 * pick the encoding; HH.MM is the default because every other numeric field
 * in the file uses dot notation.
 *
 * Depends on: core/chart.js (Hora.Chart) for importChart/exportChart.
 */
(function (global) {
  "use strict";

  /** "DD.MM" (degrees.minutes) -> decimal degrees, sign preserved. */
  function parseDdMm(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) throw new Error("not a number: " + value);
    const sign = v < 0 ? -1 : 1;
    const abs = Math.abs(v);
    const deg = Math.floor(abs);
    const min = (abs - deg) * 100;
    return sign * (deg + min / 60);
  }

  /** "HH.MM" (hours.minutes) -> decimal hours, sign preserved. */
  function parseHhMm(value) {
    const v = Number(value);
    if (!Number.isFinite(v)) throw new Error("not a number: " + value);
    const sign = v < 0 ? -1 : 1;
    const abs = Math.abs(v);
    const h = Math.floor(abs);
    const min = (abs - h) * 100;
    return sign * (h + min / 60);
  }

  const round6 = (x) => Math.round(x * 1e6) / 1e6;

  function toDdMm(deg) {
    const sign = deg < 0 ? -1 : 1;
    let abs = Math.abs(deg);
    let d = Math.floor(abs);
    let m = round6((abs - d) * 60);
    if (m >= 60) { d += 1; m -= 60; }
    return round6(sign * (d + m / 100));
  }

  function toHhMm(hours) {
    const sign = hours < 0 ? -1 : 1;
    let abs = Math.abs(hours);
    let h = Math.floor(abs);
    let m = round6((abs - h) * 60);
    if (m >= 60) { h += 1; m -= 60; }
    return round6(sign * (h + m / 100));
  }

  /**
   * Parse a .jhd file.
   * options.birthTimeEncoding = "hhmm" (default) | "decimal"
   */
  function parse(text, options) {
    const opts = options || {};
    const lines = String(text).split(/\r?\n/);
    // Drop only the artifact of the final newline - the country line itself
    // may legitimately be empty.
    if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
    if (lines.length < 14) throw new Error(`.jhd needs 14 lines, found ${lines.length}`);
    const num = (i, what) => {
      const v = Number(lines[i]);
      if (!Number.isFinite(v)) throw new Error(`line ${i + 1} (${what}) is not a number: "${lines[i]}"`);
      return v;
    };

    const encoding = opts.birthTimeEncoding === "decimal" ? "decimal" : "hhmm";
    const month = num(0, "month"), day = num(1, "day"), year = num(2, "year");
    const timeHours = encoding === "hhmm" ? parseHhMm(lines[3]) : num(3, "birth time");
    const tz = -parseHhMm(lines[4]);              // stored east-negative
    const lon = -parseDdMm(lines[5]);             // stored east-negative
    const lat = parseDdMm(lines[6]);
    const tzDecimal = Number(lines[8]);

    const totalSeconds = Math.round(timeHours * 3600);
    const hour = Math.floor(totalSeconds / 3600) % 24;
    const minute = Math.floor((totalSeconds % 3600) / 60);
    const second = totalSeconds % 60;

    return {
      year, month, day, hour, minute, second,
      tz: round6(tz),
      lon: round6(lon),
      lat: round6(lat),
      place: lines[12].trim(),
      country: lines[13].trim(),
      placeId: Number(lines[11]) || 0,
      flag: Number(lines[10]) || 0,
      reserved: Number(lines[7]) || 0,
      birthTimeEncoding: encoding,
      offsetConsistent: !Number.isFinite(tzDecimal) || Math.abs(tzDecimal - tz) < 1e-3,
      extra: lines.slice(14).map((l) => l.trim()).filter(Boolean)
    };
  }

  /** Serialise the same field object back to .jhd (CRLF, JHora-compatible). */
  function format(fields) {
    const f = fields || {};
    const totalSeconds = f.hour * 3600 + (f.minute || 0) * 60 + (f.second || 0);
    const hours = totalSeconds / 3600;
    const timeField = f.birthTimeEncoding === "decimal" ? hours.toFixed(6) : toHhMm(hours).toFixed(6);
    const tz = Number(f.tz) || 0;
    const lines = [
      String(f.month), String(f.day), String(f.year), timeField,
      toHhMm(-tz).toFixed(6),
      toDdMm(-(Number(f.lon) || 0)).toFixed(6),
      toDdMm(Number(f.lat) || 0).toFixed(6),
      (Number(f.reserved) || 0).toFixed(6),
      tz.toFixed(6),
      tz.toFixed(6),
      String(f.flag || 0),
      String(f.placeId || 0),
      String(f.place || ""),
      String(f.country || "")
    ];
    if (f.extra && f.extra.length) lines.push(...f.extra);
    return lines.join("\r\n") + "\r\n";
  }

  /** Parse a .jhd file into a Hora chart record. */
  function importChart(text, settings, options) {
    const C = global.Hora && global.Hora.Chart;
    if (!C) throw new Error("Hora.Chart is not loaded");
    const f = parse(text, options);
    return C.create({
      name: f.place ? `${f.place} chart` : "Imported chart",
      birth: {
        year: f.year, month: f.month, day: f.day, hour: f.hour, minute: f.minute,
        second: f.second, place: [f.place, f.country].filter(Boolean).join(", "),
        lat: f.lat, lon: f.lon, tz: f.tz, tzName: null
      },
      settings
    });
  }

  /** Write a Hora chart record as a .jhd file. */
  function exportChart(record) {
    const b = record.birth;
    return format({
      year: b.year, month: b.month, day: b.day, hour: b.hour,
      minute: b.minute, second: b.second, tz: b.tz, lon: b.lon, lat: b.lat,
      place: b.place || "", country: "",
      birthTimeEncoding: "hhmm"
    });
  }

  const api = {
    parse, format, importChart, exportChart,
    parseDdMm, parseHhMm, toDdMm, toHhMm
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.Hora = global.Hora || {};
  global.Hora.Jhd = api;
})(typeof window !== "undefined" ? window : globalThis);
