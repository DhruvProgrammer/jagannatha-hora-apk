/* Hora - chart record model.
 *
 * A chart is birth data plus a settings snapshot plus a little metadata.
 * Records are plain JSON so the library can live in localStorage, be backed
 * up to a file, or come from a JHora .jhd import.
 *
 * Depends on: core/settings.js (Hora.Settings).
 */
(function (global) {
  "use strict";

  const VERSION = 1;

  const toInt = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : NaN;
  };
  const toNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  };
  const toStr = (v) => (v == null ? "" : String(v).trim());

  function newId() {
    const c = global.crypto;
    if (c && typeof c.randomUUID === "function") return c.randomUUID();
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 10);
  }

  function normalizeBirth(birth) {
    const b = birth || {};
    return {
      year: toInt(b.year),
      month: toInt(b.month),
      day: toInt(b.day),
      hour: b.hour == null ? 0 : toInt(b.hour),
      minute: b.minute == null ? 0 : toInt(b.minute),
      second: b.second == null ? 0 : toInt(b.second),
      place: toStr(b.place),
      lat: toNum(b.lat),
      lon: toNum(b.lon),
      tz: toNum(b.tz),
      tzName: b.tzName ? toStr(b.tzName) : null
    };
  }

  /** Problems with one chart record, as a list of messages. */
  function validate(record) {
    const errors = [];
    if (!record || typeof record !== "object") return ["record must be an object"];
    if (!record.id) errors.push("id is required");
    if (record.version !== VERSION) errors.push(`version must be ${VERSION}`);
    const b = record.birth || {};
    if (!Number.isInteger(b.year) || b.year < 1 || b.year > 9999) errors.push("birth.year must be 1..9999");
    if (!Number.isInteger(b.month) || b.month < 1 || b.month > 12) errors.push("birth.month must be 1..12");
    if (!Number.isInteger(b.day) || b.day < 1 || b.day > 31) errors.push("birth.day must be 1..31");
    if (!Number.isInteger(b.hour) || b.hour < 0 || b.hour > 23) errors.push("birth.hour must be 0..23");
    if (!Number.isInteger(b.minute) || b.minute < 0 || b.minute > 59) errors.push("birth.minute must be 0..59");
    if (!Number.isInteger(b.second) || b.second < 0 || b.second > 59) errors.push("birth.second must be 0..59");
    if (!Number.isFinite(b.lat) || b.lat < -90 || b.lat > 90) errors.push("birth.lat must be -90..90");
    if (!Number.isFinite(b.lon) || b.lon < -180 || b.lon > 180) errors.push("birth.lon must be -180..180");
    if (!Number.isFinite(b.tz) || b.tz < -14 || b.tz > 14) errors.push("birth.tz must be -14..14 hours");
    const S = global.Hora && global.Hora.Settings;
    if (S) for (const e of S.validate(record.settings)) errors.push("settings." + e);
    return errors;
  }

  /**
   * A validated chart record.
   * attrs = { birth, settings?, name?, gender?, notes?, id?, now? }
   * `now` (ISO timestamp) is injectable so tests are deterministic.
   */
  function create(attrs) {
    const a = attrs || {};
    const S = global.Hora && global.Hora.Settings;
    if (!S) throw new Error("Hora.Settings is not loaded");
    const stamp = a.now || new Date().toISOString();
    const record = {
      version: VERSION,
      id: a.id || newId(),
      name: toStr(a.name) || "Untitled chart",
      gender: a.gender ? toStr(a.gender) : "",
      notes: a.notes ? toStr(a.notes) : "",
      birth: normalizeBirth(a.birth),
      settings: S.create(a.settings),
      createdAt: a.createdAt || stamp,
      updatedAt: stamp
    };
    const errors = validate(record);
    if (errors.length) throw new Error("invalid chart: " + errors.join("; "));
    return record;
  }

  /** Update the mutable fields, keep id/createdAt, refresh updatedAt. */
  function update(record, patch, now) {
    const next = Object.assign({}, record, patch, {
      id: record.id,
      version: VERSION,
      createdAt: record.createdAt,
      updatedAt: now || new Date().toISOString()
    });
    if (patch && patch.birth) next.birth = normalizeBirth(Object.assign({}, record.birth, patch.birth));
    if (patch && patch.settings) next.settings = global.Hora.Settings.create(Object.assign({}, record.settings, patch.settings));
    const errors = validate(next);
    if (errors.length) throw new Error("invalid chart: " + errors.join("; "));
    return next;
  }

  const api = { VERSION, create, update, validate, normalizeBirth };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.Hora = global.Hora || {};
  global.Hora.Chart = api;
})(typeof window !== "undefined" ? window : globalThis);
