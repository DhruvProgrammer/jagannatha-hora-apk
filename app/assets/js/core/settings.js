/* Hora - calculation settings model.
 *
 * One plain object carries every calculation option. A saved chart stores a
 * snapshot, so it always reproduces the numbers it was saved with.
 *
 * No dependencies. Loads before the engine modules.
 */
(function (global) {
  "use strict";

  // Defaults match Jagannatha Hora's defaults: Lahiri ayanamsa, whole-sign
  // houses, mean node, upper-limb sunrise, Gregorian dasha year.
  const DEFAULTS = Object.freeze({
    ayanamsa: 1,               // Swiss Ephemeris sid mode; 1 = Lahiri
    houseSystem: "whole-sign", // whole-sign | equal | sripati | placidus | koch
    node: "mean",              // mean | true
    sunrise: "upper-limb",     // upper-limb | center
    topocentric: false,
    outerPlanets: false,
    dashaYearLength: 365.2425,  // Gregorian 365.2425 | sidereal 365.25 | savana 360
    vargaScheme: "parashara"
  });

  const CHOICES = {
    houseSystem: ["whole-sign", "equal", "sripati", "placidus", "koch"],
    node: ["mean", "true"],
    sunrise: ["upper-limb", "center"],
    dashaYearLength: [365.2425, 365.25, 360],
    vargaScheme: ["parashara"]
  };

  /** Every problem with a settings object, as a list of messages. */
  function validate(settings) {
    const errors = [];
    const s = settings || {};
    if (!Number.isInteger(s.ayanamsa) || s.ayanamsa < 0) {
      errors.push("ayanamsa must be a non-negative integer (Swiss Ephemeris sid mode)");
    }
    for (const key of Object.keys(CHOICES)) {
      if (!CHOICES[key].includes(s[key])) {
        errors.push(`${key} must be one of: ${CHOICES[key].join(", ")}`);
      }
    }
    if (typeof s.topocentric !== "boolean") errors.push("topocentric must be boolean");
    if (typeof s.outerPlanets !== "boolean") errors.push("outerPlanets must be boolean");
    return errors;
  }

  /** A complete, validated settings object. Throws on invalid input. */
  function create(patch) {
    const merged = Object.assign({}, DEFAULTS, patch || {});
    const errors = validate(merged);
    if (errors.length) throw new Error("invalid settings: " + errors.join("; "));
    return merged;
  }

  const api = { DEFAULTS, CHOICES, create, validate };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.Hora = global.Hora || {};
  global.Hora.Settings = api;
})(typeof window !== "undefined" ? window : globalThis);
