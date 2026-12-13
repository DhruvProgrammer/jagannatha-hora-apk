/* Hora — Vedic astrology engine.
 *
 * Ephemeris: Swiss Ephemeris (WASM), Moshier mode — no data files required.
 * Sidereal zodiac via swe_set_sid_mode(), default Lahiri (Chitrapaksha), the
 * same ayanamsa family Jagannatha Hora defaults to.
 *
 * All algorithms here are the classical Parashara rules (public-domain
 * traditional astrology); no code or data from Jagannatha Hora is used.
 */
(function (global) {
  "use strict";

  /* ------------------------------------------------------------- tables --- */
  const SIGNS = [
    { en: "Aries", sa: "Mesha", ab: "Ar", glyph: "♈", lord: "Ma", element: "Fire", mode: "Movable" },
    { en: "Taurus", sa: "Vrishabha", ab: "Ta", glyph: "♉", lord: "Ve", element: "Earth", mode: "Fixed" },
    { en: "Gemini", sa: "Mithuna", ab: "Ge", glyph: "♊", lord: "Me", element: "Air", mode: "Dual" },
    { en: "Cancer", sa: "Karka", ab: "Cn", glyph: "♋", lord: "Mo", element: "Water", mode: "Movable" },
    { en: "Leo", sa: "Simha", ab: "Le", glyph: "♌", lord: "Su", element: "Fire", mode: "Fixed" },
    { en: "Virgo", sa: "Kanya", ab: "Vi", glyph: "♍", lord: "Me", element: "Earth", mode: "Dual" },
    { en: "Libra", sa: "Tula", ab: "Li", glyph: "♎", lord: "Ve", element: "Air", mode: "Movable" },
    { en: "Scorpio", sa: "Vrischika", ab: "Sc", glyph: "♏", lord: "Ma", element: "Water", mode: "Fixed" },
    { en: "Sagittarius", sa: "Dhanu", ab: "Sg", glyph: "♐", lord: "Ju", element: "Fire", mode: "Dual" },
    { en: "Capricorn", sa: "Makara", ab: "Cp", glyph: "♑", lord: "Sa", element: "Earth", mode: "Movable" },
    { en: "Aquarius", sa: "Kumbha", ab: "Aq", glyph: "♒", lord: "Sa", element: "Air", mode: "Fixed" },
    { en: "Pisces", sa: "Meena", ab: "Pi", glyph: "♓", lord: "Ju", element: "Water", mode: "Dual" }
  ];

  const PLANETS = [
    { key: "As", name: "Ascendant", ab: "As", glyph: "⬆", se: null, color: "#f5d68a" },
    { key: "Su", name: "Sun", ab: "Su", glyph: "☉", se: 0, color: "#ffb454" },
    { key: "Mo", name: "Moon", ab: "Mo", glyph: "☽", se: 1, color: "#cfe3ff" },
    { key: "Ma", name: "Mars", ab: "Ma", glyph: "♂", se: 4, color: "#ff6b6b" },
    { key: "Me", name: "Mercury", ab: "Me", glyph: "☿", se: 2, color: "#7ee08a" },
    { key: "Ju", name: "Jupiter", ab: "Ju", glyph: "♃", se: 5, color: "#ffd97d" },
    { key: "Ve", name: "Venus", ab: "Ve", glyph: "♀", se: 3, color: "#ff9ee0" },
    { key: "Sa", name: "Saturn", ab: "Sa", glyph: "♄", se: 6, color: "#9aa7ff" },
    { key: "Ra", name: "Rahu", ab: "Ra", glyph: "☊", se: 10, color: "#b39ddb" },
    { key: "Ke", name: "Ketu", ab: "Ke", glyph: "☋", se: null, color: "#8d9bb5" },
    { key: "Ur", name: "Uranus", ab: "Ur", glyph: "♅", se: 7, color: "#7fd4d4" },
    { key: "Ne", name: "Neptune", ab: "Ne", glyph: "♆", se: 8, color: "#7f9fd4" },
    { key: "Pl", name: "Pluto", ab: "Pl", glyph: "♇", se: 9, color: "#c98fb0" }
  ];

  const NAKSHATRAS = [
    ["Ashwini", "Ke"], ["Bharani", "Ve"], ["Krittika", "Su"], ["Rohini", "Mo"],
    ["Mrigashira", "Ma"], ["Ardra", "Ra"], ["Punarvasu", "Ju"], ["Pushya", "Sa"],
    ["Ashlesha", "Me"], ["Magha", "Ke"], ["Purva Phalguni", "Ve"], ["Uttara Phalguni", "Su"],
    ["Hasta", "Mo"], ["Chitra", "Ma"], ["Swati", "Ra"], ["Vishakha", "Ju"],
    ["Anuradha", "Sa"], ["Jyeshtha", "Me"], ["Mula", "Ke"], ["Purva Ashadha", "Ve"],
    ["Uttara Ashadha", "Su"], ["Shravana", "Mo"], ["Dhanishta", "Ma"], ["Shatabhisha", "Ra"],
    ["Purva Bhadrapada", "Ju"], ["Uttara Bhadrapada", "Sa"], ["Revati", "Me"]
  ].map(([name, lord], i) => ({ index: i, name, lord }));

  // Vimshottari: 120-year cycle
  const DASHA_ORDER = ["Ke", "Ve", "Su", "Mo", "Ma", "Ra", "Ju", "Sa", "Me"];
  const DASHA_YEARS = { Ke: 7, Ve: 20, Su: 6, Mo: 10, Ma: 7, Ra: 18, Ju: 16, Sa: 19, Me: 17 };
  const DASHA_TOTAL = 120;
  const YEAR_DAYS = 365.2425; // Gregorian mean year, as used for dasha lengths

  const TITHIS = [
    "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami",
    "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima"
  ];
  const KRISHNA_LAST = "Amavasya";
  const YOGAS = [
    "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda", "Sukarma",
    "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata", "Harshana", "Vajra",
    "Siddhi", "Vyatipata", "Variyana", "Parigha", "Shiva", "Siddha", "Sadhya", "Shubha",
    "Shukla", "Brahma", "Indra", "Vaidhriti"
  ];
  const KARANAS = [
    "Kimstughna", "Bava", "Balava", "Kaulava", "Taitila", "Gara", "Vanija", "Vishti",
    "Shakuni", "Chatushpada", "Naga"
  ];
  const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const VARA_LORD = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa"];

  // Exaltation (sign index, deep-exaltation degree); debilitation is 6 signs on.
  const EXALT = { Su: [0, 10], Mo: [1, 3], Ma: [9, 28], Me: [5, 15], Ju: [3, 5], Ve: [11, 27], Sa: [6, 20] };
  const OWN = {
    Su: [4], Mo: [3], Ma: [0, 7], Me: [2, 5], Ju: [8, 11], Ve: [1, 6], Sa: [9, 10],
    Ur: [10], Ne: [11], Pl: [7]
  };
  const MOOLATRIKONA = { Su: [4, 0, 20], Mo: [1, 4, 20], Ma: [0, 0, 12], Me: [5, 16, 20], Ju: [8, 0, 10], Ve: [6, 0, 5], Sa: [10, 0, 20] };

  // Ayanamsas are resolved from the Swiss Ephemeris sid-mode constants after
  // init(), so a label can never drift from its numeric id. Ordered by how
  // often each is used in practice.
  const AYANAMSA_DEFS = [
    ["LAHIRI", "Lahiri (Chitrapaksha)"],
    ["KRISHNAMURTI", "Krishnamurti (KP)"],
    ["RAMAN", "Raman"],
    ["FAGAN_BRADLEY", "Fagan / Bradley"],
    ["YUKTESHWAR", "Yukteshwar"],
    ["JN_BHASIN", "J.N. Bhasin"],
    ["TRUE_CITRA", "True Chitra"],
    ["TRUE_REVATI", "True Revati"],
    ["TRUE_PUSHYA", "True Pushya"],
    ["SURYASIDDHANTA", "Surya Siddhanta"],
    ["SURYASIDDHANTA_MSUN", "Surya Siddhanta (mean Sun)"],
    ["SS_CITRA", "S.S. Citra"],
    ["SS_REVATI", "S.S. Revati"],
    ["ARYABHATA", "Aryabhata"],
    ["ARYABHATA_522", "Aryabhata 522"],
    ["LAHIRI_1940", "Lahiri 1940"],
    ["LAHIRI_ICRC", "Lahiri ICRC"],
    ["GALCENT_0SAG", "Galactic Centre (0° Sag)"],
    ["GALEQU_IAU1958", "Galactic Equator (IAU 1958)"],
    ["ALDEBARAN_15TAU", "Aldebaran 15° Taurus"],
    ["HIPPARCHOS", "Hipparchos"],
    ["J2000", "J2000"],
    ["J1900", "J1900"],
    ["B1950", "B1950"]
  ];
  const AYANAMSAS = [];
  function resolveAyanamsas() {
    AYANAMSAS.length = 0;
    for (const [key, name] of AYANAMSA_DEFS) {
      const id = swe && swe["SE_SIDM_" + key];
      if (Number.isInteger(id)) AYANAMSAS.push({ id, name });
      else if (swe) console.warn("unknown ayanamsa sid mode:", key);
    }
  }

  /* ------------------------------------------------------------- vargas --- */
  const modeOf = (s) => SIGNS[s].mode;
  const elemOf = (s) => SIGNS[s].element;
  const ELEM_START = { Fire: 0, Earth: 9, Air: 6, Water: 3 };
  const MODE_START = { Movable: 0, Fixed: 4, Dual: 8 };

  const VARGAS = [
    { n: 1, name: "Rasi", sa: "D-1", use: "Body, self, overall life" },
    { n: 2, name: "Hora", sa: "D-2", use: "Wealth, sustenance" },
    { n: 3, name: "Drekkana", sa: "D-3", use: "Siblings, courage" },
    { n: 4, name: "Chaturthamsa", sa: "D-4", use: "Home, property, fortune" },
    { n: 5, name: "Panchamsa", sa: "D-5", use: "Fame, authority, power" },
    { n: 6, name: "Shashtamsa", sa: "D-6", use: "Health, disputes" },
    { n: 7, name: "Saptamsa", sa: "D-7", use: "Children, creativity" },
    { n: 8, name: "Ashtamsa", sa: "D-8", use: "Longevity, upheavals" },
    { n: 9, name: "Navamsa", sa: "D-9", use: "Spouse, dharma, inner strength" },
    { n: 10, name: "Dasamsa", sa: "D-10", use: "Career, status" },
    { n: 11, name: "Rudramsa", sa: "D-11", use: "Gains, destruction" },
    { n: 12, name: "Dwadasamsa", sa: "D-12", use: "Parents, ancestry" },
    { n: 16, name: "Shodasamsa", sa: "D-16", use: "Vehicles, comforts" },
    { n: 20, name: "Vimsamsa", sa: "D-20", use: "Worship, spiritual practice" },
    { n: 24, name: "Siddhamsa", sa: "D-24", use: "Learning, scholarship" },
    { n: 27, name: "Bhamsa", sa: "D-27", use: "Strengths, weaknesses" },
    { n: 30, name: "Trimsamsa", sa: "D-30", use: "Misfortunes, health risks" },
    { n: 40, name: "Khavedamsa", sa: "D-40", use: "Maternal legacy" },
    { n: 45, name: "Akshavedamsa", sa: "D-45", use: "Paternal legacy, character" },
    { n: 60, name: "Shashtyamsa", sa: "D-60", use: "Karma, final verdict" },
    { n: 81, name: "Nava-Navamsa", sa: "D-81", use: "Navamsa of the navamsa" }
  ];

  function vargaSign(lon, n) {
    const s = Math.floor(lon / 30) % 12;
    const d = lon - s * 30;
    const odd = s % 2 === 0; // Aries.. = odd-numbered signs (1,3,5..)
    const part = Math.floor(d / (30 / n));
    switch (n) {
      case 1: return s;
      case 2: { // Parashara hora: Sun/Moon halves
        const sunHora = odd ? part === 0 : part === 1;
        return sunHora ? 4 : 3; // Leo : Cancer
      }
      case 3: return (s + [0, 4, 8][part]) % 12;
      case 4: return (s + [0, 3, 6, 9][part]) % 12;
      case 5: return (odd ? [0, 10, 8, 2, 6] : [1, 5, 11, 9, 7])[part];
      case 6: return (s + part) % 12;
      case 7: return (s + part + (odd ? 0 : 6)) % 12;
      case 8: return (MODE_START[modeOf(s)] + part) % 12;
      case 9: return (s * 9 + part) % 12;
      case 10: return (s + part + (odd ? 0 : 8)) % 12;
      case 11: return ((12 - s) % 12 + part) % 12; // reverse count from Aries, then forward
      case 12: return (s + part) % 12;
      case 16: return (MODE_START[modeOf(s)] + part) % 12;
      case 20: return (({ Movable: 0, Fixed: 8, Dual: 4 })[modeOf(s)] + part) % 12;
      case 24: return ((odd ? 4 : 3) + part) % 12;
      case 27: return (ELEM_START[elemOf(s)] + part) % 12;
      case 30: { // unequal 5/5/7/5/8 divisions
        const oddMap = [[5, 0], [10, 10], [17, 8], [22, 2], [30, 6]];
        const evenMap = [[5, 1], [10, 5], [17, 11], [22, 9], [30, 7]];
        const map = odd ? oddMap : evenMap;
        for (const [limit, sign] of map) if (d < limit) return sign;
        return map[map.length - 1][1];
      }
      case 40: return ((odd ? 0 : 6) + part) % 12;
      case 45: return (MODE_START[modeOf(s)] + part) % 12;
      case 60: return (s + part) % 12;
      case 81: return (s * 9 + part) % 12; // navamsa applied twice (81 ≡ 9 mod 12)
      default: return (s + part) % 12;
    }
  }

  /* -------------------------------------------------------------- engine --- */
  let swe = null;
  let sidMode = 1;
  let nodeMode = "mean"; // "mean" (SE_MEAN_NODE=10) | "true" (SE_TRUE_NODE=11)
  const FLAGS = () => swe.SEFLG_MOSEPH | swe.SEFLG_SPEED | swe.SEFLG_SIDEREAL;

  async function init() {
    if (swe) return swe;
    swe = await global.SwephLoader.load();
    resolveAyanamsas();
    swe.swe_set_sid_mode(sidMode, 0, 0);
    return swe;
  }

  function setAyanamsa(id) {
    sidMode = id;
    if (swe) swe.swe_set_sid_mode(id, 0, 0);
  }

  function setNodeMode(mode) { nodeMode = mode === "true" ? "true" : "mean"; }

  const norm360 = (x) => ((x % 360) + 360) % 360;
  // Swiss Ephemeris swe_day_of_week() returns 0 = Monday; the app's tables are
  // Sunday-first, so shift by one.
  const weekdayOf = (jd) => (swe.swe_day_of_week(jd) + 1) % 7;

  function nakshatraOf(lon) {
    const span = 360 / 27;
    const i = Math.floor(norm360(lon) / span);
    const within = norm360(lon) - i * span;
    const pada = Math.floor(within / (span / 4)) + 1;
    return { ...NAKSHATRAS[i], pada, elapsed: within / span };
  }

  function dignityOf(key, lon) {
    const s = Math.floor(lon / 30) % 12;
    const d = lon - s * 30;
    if (EXALT[key]) {
      if (EXALT[key][0] === s) return "Exalted";
      if ((EXALT[key][0] + 6) % 12 === s) return "Debilitated";
    }
    if (MOOLATRIKONA[key]) {
      const [ms, a, b] = MOOLATRIKONA[key];
      if (ms === s && d >= a && d < b) return "Moolatrikona";
    }
    if (OWN[key] && OWN[key].includes(s)) return "Own sign";
    return "";
  }

  function dms(deg, showSeconds) {
    const d = Math.floor(deg);
    const mFull = (deg - d) * 60;
    const m = Math.floor(mFull);
    const s = Math.round((mFull - m) * 60);
    if (s === 60) return `${d}°${String(m + 1).padStart(2, "0")}'00"`;
    return showSeconds === false
      ? `${d}°${String(m).padStart(2, "0")}'`
      : `${d}°${String(m).padStart(2, "0")}'${String(s).padStart(2, "0")}"`;
  }

  /** Julian day (UT) for a local wall-clock birth moment. */
  function julianDayUT(y, m, d, hoursLocal, tzHours) {
    return swe.swe_julday(y, m, d, hoursLocal - tzHours, 1);
  }

  function jdToDate(jd, tzHours) {
    const r = swe.swe_revjul(jd + tzHours / 24, 1);
    let hh = r.hour;
    let h = Math.floor(hh);
    let mi = Math.floor((hh - h) * 60);
    let ss = Math.round(((hh - h) * 60 - mi) * 60);
    if (ss >= 60) { ss -= 60; mi += 1; }
    if (mi >= 60) { mi -= 60; h += 1; }
    return { year: r.year, month: r.month, day: r.day, hour: h % 24, minute: mi, second: ss };
  }

  function fmtDate(o) {
    const mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][o.month - 1];
    return `${String(o.day).padStart(2, "0")} ${mo} ${o.year}`;
  }
  function fmtDateTime(o) {
    return `${fmtDate(o)} · ${String(o.hour).padStart(2, "0")}:${String(o.minute).padStart(2, "0")}`;
  }

  /**
   * Full chart. `input` = {year, month, day, hour, minute, second, lat, lon, tzHours, name, place}
   */
  function computeChart(input) {
    if (!swe) throw new Error("engine not initialised");
    const hoursLocal = input.hour + input.minute / 60 + (input.second || 0) / 3600;
    const jd = julianDayUT(input.year, input.month, input.day, hoursLocal, input.tzHours);
    const ayanamsa = swe.swe_get_ayanamsa_ut(jd);

    const raw = swe.swe_houses_ex(jd, FLAGS(), input.lat, input.lon, "W");
    const hd = raw && raw.data ? raw.data : raw;
    const ascmc = hd.ascmc || hd.ascmcArray || [];
    // SEFLG_SIDEREAL is set, so swe_houses_ex already returns sidereal angles.
    const ascSid = norm360(ascmc[0]);
    const mcSid = norm360(ascmc[1]);
    const ascSign = Math.floor(ascSid / 30);

    const bodies = [];
    for (const p of PLANETS) {
      let lon, speed = 0, lat = 0, dist = 0;
      if (p.key === "As") { lon = ascSid; }
      else if (p.key === "Ke") {
        const ra = bodies.find((b) => b.key === "Ra");
        lon = norm360(ra.lon + 180); speed = ra.speed;
      } else {
        const seId = p.key === "Ra" ? (nodeMode === "true" ? 11 : 10) : p.se;
        const r = swe.swe_calc_ut(jd, seId, FLAGS());
        // The WASM wrapper returns the raw 6-double array:
        // [longitude, latitude, distance, lonSpeed, latSpeed, distSpeed]
        if (Array.isArray(r)) {
          lon = r[0]; lat = r[1]; dist = r[2]; speed = r[3];
        } else {
          lon = r.longitude; lat = r.latitude; dist = r.distance; speed = r.longitudeSpeed;
        }
        lon = norm360(lon);
      }
      const sign = Math.floor(lon / 30) % 12;
      const degInSign = lon - sign * 30;
      const nak = nakshatraOf(lon);
      bodies.push({
        key: p.key, name: p.name, ab: p.ab, glyph: p.glyph, color: p.color,
        lon, sign, degInSign, speed, lat, dist,
        retro: p.key !== "As" && p.key !== "Ra" && p.key !== "Ke" && speed < 0,
        house: p.key === "As" ? 1 : ((sign - ascSign + 12) % 12) + 1,
        nakshatra: nak.name, nakIndex: nak.index, pada: nak.pada, nakLord: nak.lord,
        dignity: dignityOf(p.key, lon),
        vargas: VARGAS.reduce((acc, v) => { acc[v.n] = vargaSign(lon, v.n); return acc; }, {})
      });
    }

    const sun = bodies.find((b) => b.key === "Su");
    const moon = bodies.find((b) => b.key === "Mo");

    return {
      input, jd, ayanamsa, nodeMode, ayanamsaName: (AYANAMSAS.find((a) => a.id === sidMode) || {}).name || "custom",
      ascSid, ascSign, mcSid, bodies,
      houses: Array.from({ length: 12 }, (_, i) => (ascSign + i) % 12),
      panchanga: panchangaOf(sun.lon, moon.lon, jd, input.tzHours),
      dasha: vimshottari(moon.lon, jd),
      upagrahas: upagrahasOf(input, jd, sun.lon),
      riseSetTimes: riseSetTimes(input, jd),
      karakas: karakasOf(bodies),
      arudhas: arudhasOf({ ascSign, bodies }),
      specialLagnas: specialLagnasOf(input, jd, ascSid, moon.lon),
      weekday: WEEKDAYS[weekdayOf(jd)],
      varaLord: VARA_LORD[weekdayOf(jd)]
    };
  }

  function panchangaOf(sunLon, moonLon, jd, tzHours) {
    const diff = norm360(moonLon - sunLon);
    const tithiIdx = Math.floor(diff / 12);
    const paksha = tithiIdx < 15 ? "Shukla" : "Krishna";
    const n = tithiIdx % 15;
    const tithiName = tithiIdx === 29 ? KRISHNA_LAST : TITHIS[n];
    const yogaIdx = Math.floor(norm360(sunLon + moonLon) / (360 / 27));
    const karanaIdx = Math.floor(diff / 6);
    const karanaName = karanaIdx === 0 ? KARANAS[0]
      : karanaIdx >= 57 ? KARANAS[8 + (karanaIdx - 57)]
      : KARANAS[1 + ((karanaIdx - 1) % 7)];
    const wd = weekdayOf(jd + tzHours / 24);
    return {
      tithi: `${paksha} ${tithiName}`, tithiIndex: tithiIdx + 1, paksha,
      tithiElapsed: (diff % 12) / 12,
      nakshatra: nakshatraOf(moonLon).name,
      nakshatraPada: nakshatraOf(moonLon).pada,
      yoga: YOGAS[yogaIdx],
      karana: karanaName,
      vara: WEEKDAYS[wd], varaLord: VARA_LORD[wd],
      moonSunAngle: diff
    };
  }

  /** Vimshottari mahadasha + antardasha from the Moon's nakshatra. */
  function vimshottari(moonLon, jdBirth) {
    const nak = nakshatraOf(moonLon);
    const startLord = nak.lord;
    const startIdx = DASHA_ORDER.indexOf(startLord);
    const balanceYears = (1 - nak.elapsed) * DASHA_YEARS[startLord];
    const firstStart = jdBirth - (nak.elapsed * DASHA_YEARS[startLord]) * YEAR_DAYS;

    const periods = [];
    let cursor = firstStart;
    for (let i = 0; i < 9; i++) {
      const lord = DASHA_ORDER[(startIdx + i) % 9];
      const years = DASHA_YEARS[lord];
      const start = cursor;
      const end = start + years * YEAR_DAYS;
      const antar = [];
      let ac = start;
      const li = DASHA_ORDER.indexOf(lord);
      for (let j = 0; j < 9; j++) {
        const al = DASHA_ORDER[(li + j) % 9];
        const ay = (years * DASHA_YEARS[al]) / DASHA_TOTAL;
        antar.push({ lord: al, start: ac, end: ac + ay * YEAR_DAYS, years: ay });
        ac += ay * YEAR_DAYS;
      }
      periods.push({
        lord, years, start, end, antar,
        atBirth: i === 0, balanceYears: i === 0 ? balanceYears : years
      });
      cursor = end;
    }
    return { startLord, balanceYears, balanceLord: startLord, nakshatra: nak.name, pada: nak.pada, periods };
  }

  function findCurrentDasha(chart, jdNow) {
    const dasha = chart.dasha;
    const md = dasha.periods.find((p) => jdNow >= p.start && jdNow < p.end);
    if (!md) return null;
    const ad = md.antar.find((p) => jdNow >= p.start && jdNow < p.end);
    const pd = ad ? (() => {
      if (dasha.system === "yogini") {
        const li = YOGINIS.findIndex((y) => y.lord === ad.lord);
        let c = ad.start;
        for (let k = 0; k < 8; k++) {
          const y = YOGINIS[(li + k) % 8];
          const yrs = (ad.years * y.years) / 36;
          const e = c + yrs * YEAR_DAYS;
          if (jdNow >= c && jdNow < e) return { lord: y.lord, name: y.name, start: c, end: e };
          c = e;
        }
        return null;
      }
      if (dasha.system === "ashtottari") {
        const li = ASH_ORDER.indexOf(ad.lord);
        let c = ad.start;
        for (let k = 0; k < 8; k++) {
          const l = ASH_ORDER[(li + k) % 8];
          const yrs = (ad.years * ASH_YEARS[l]) / ASH_TOTAL;
          const e = c + yrs * YEAR_DAYS;
          if (jdNow >= c && jdNow < e) return { lord: l, start: c, end: e };
          c = e;
        }
        return null;
      }
      const li = DASHA_ORDER.indexOf(ad.lord);
      let c = ad.start;
      for (let k = 0; k < 9; k++) {
        const l = DASHA_ORDER[(li + k) % 9];
        const yrs = (ad.years * DASHA_YEARS[l]) / DASHA_TOTAL;
        const e = c + yrs * YEAR_DAYS;
        if (jdNow >= c && jdNow < e) return { lord: l, start: c, end: e };
        c = e;
      }
      return null;
    })() : null;
    return { md, ad, pd };
  }

  /* ------------------------------------------------ sunrise + upagrahas --- */
  function riseSet(jdUT, lat, lon, isRise, ipl) {
    // Jagannatha Hora's definition: Hindu rising (disc centre). Verified against
    // its own sunrise output to within 2 seconds (see research/compare-oracle.mjs).
    const flag = (isRise ? swe.SE_CALC_RISE : swe.SE_CALC_SET) | swe.SE_BIT_HINDU_RISING | swe.SE_BIT_DISC_CENTER;
    const body = ipl == null ? swe.SE_SUN : ipl;
    try {
      const r = swe.swe_rise_trans(jdUT, body, null, swe.SEFLG_MOSEPH, flag, [lon, lat, 0], 1013.25, 20);
      return typeof r === "number" ? r : (r && r.tret != null ? r.tret : r && r[1]);
    } catch (e) {
      return null; // polar day/night: no rise or set on this day
    }
  }

  /** Julian day (UT) of local midnight for the day containing jd. */
  function localMidnight(jd, tzHours) {
    return Math.floor(jd + tzHours / 24 - 0.5) + 0.5 - tzHours / 24;
  }

  /** Sun and Moon rise/set for the birth day, as local clock times. */
  function riseSetTimes(input, jd) {
    const m = localMidnight(jd, input.tzHours);
    const at = (ipl, isRise) => {
      const t = riseSet(m, input.lat, input.lon, isRise, ipl);
      // A polar day/night can hand back an event far outside the day - reject it.
      return Number.isFinite(t) && Math.abs(t - m) < 1.5 ? jdToDate(t, input.tzHours) : null;
    };
    return {
      sunrise: at(swe.SE_SUN, true), sunset: at(swe.SE_SUN, false),
      moonrise: at(swe.SE_MOON, true), moonset: at(swe.SE_MOON, false)
    };
  }

  function ascAt(jd, lat, lon) {
    const raw = swe.swe_houses_ex(jd, FLAGS(), lat, lon, "W");
    const hd = raw && raw.data ? raw.data : raw;
    return norm360((hd.ascmc || hd.ascmcArray || [])[0]);
  }

  // Saturn's part of the 8 (BPHS ch. 3: day counted from the weekday lord,
  // night from the lord of the 5th weekday), indexed by weekday 0=Sun..6=Sat.
  const GULIKA_PART = { day: [7, 6, 5, 4, 3, 2, 1], night: [3, 2, 1, 7, 6, 5, 4] };

  /**
   * Classical upagrahas. The six time-based ones need sunrise and sunset at
   * the birth place; the five Sun-based ones are pure offsets from the Sun.
   * Gulika is the ascendant at the start of Saturn's part and Mandi at its
   * middle (the Jagannatha Hora convention); Kaala, Mrityu, Ardhaprahara and
   * Yamakantaka sit at the middle of the Sun/Mars/Mercury/Jupiter parts.
   */
  function upagrahasOf(input, jd, sunLon) {
    const { lat, lon, tzHours } = input;
    const midnight = localMidnight(jd, tzHours);
    const srToday = riseSet(midnight, lat, lon, true);
    const srYesterday = riseSet(midnight - 1.1, lat, lon, true);
    const vedicSunrise = jd < srToday ? srYesterday : srToday;
    const sunset = Number.isFinite(vedicSunrise) ? riseSet(vedicSunrise, lat, lon, false) : NaN;
    const nextSunrise = Number.isFinite(sunset) ? riseSet(sunset, lat, lon, true) : NaN;

    const points = [];
    if (Number.isFinite(vedicSunrise) && Number.isFinite(sunset) && Number.isFinite(nextSunrise)) {
      const isDay = jd < sunset;
      const start = isDay ? vedicSunrise : sunset;
      const span = (isDay ? sunset : nextSunrise) - start;
      const wd = weekdayOf(vedicSunrise + tzHours / 24);
      const startLord = isDay ? wd : (wd + 4) % 7; // night starts from the 5th weekday
      const partOf = (planetIdx) => ((planetIdx - startLord + 7) % 7) + 1;
      const satPart = (isDay ? GULIKA_PART.day : GULIKA_PART.night)[wd];
      const atStart = (part) => start + ((part - 1) * span) / 8;
      const atMiddle = (part) => start + ((part - 0.5) * span) / 8;
      points.push(
        { key: "Gu", name: "Gulika", part: satPart, lon: ascAt(atStart(satPart), lat, lon) },
        { key: "Mn", name: "Mandi", part: satPart, lon: ascAt(atMiddle(satPart), lat, lon) },
        { key: "Ka", name: "Kaala", part: partOf(0), lon: ascAt(atMiddle(partOf(0)), lat, lon) },
        { key: "Mr", name: "Mrityu", part: partOf(2), lon: ascAt(atMiddle(partOf(2)), lat, lon) },
        { key: "Ap", name: "Ardhaprahara", part: partOf(3), lon: ascAt(atMiddle(partOf(3)), lat, lon) },
        { key: "Yg", name: "Yamakantaka", part: partOf(4), lon: ascAt(atMiddle(partOf(4)), lat, lon) }
      );
    }

    const dhuma = norm360(sunLon + 133 + 20 / 60);
    const vyatipata = norm360(360 - dhuma);
    const parivesha = norm360(vyatipata + 180);
    const indrachapa = norm360(360 - parivesha);
    points.push(
      { key: "Dh", name: "Dhuma", lon: dhuma },
      { key: "Vy", name: "Vyatipata", lon: vyatipata },
      { key: "Pv", name: "Parivesha", lon: parivesha },
      { key: "Ic", name: "Indrachapa", lon: indrachapa },
      { key: "Uk", name: "Upaketu", lon: norm360(indrachapa + 16 + 40 / 60) }
    );
    return points.map((p) => {
      const sign = Math.floor(p.lon / 30) % 12;
      return { ...p, sign, degInSign: p.lon - sign * 30 };
    });
  }

  /* ------------------------------------------------ special lagnas --- */
  // Kalas (rays) of the planets, for the Indu lagna (Uttara Kalamrita 4).
  const KALAS = { Su: 30, Mo: 16, Ma: 6, Me: 8, Ju: 10, Ve: 12, Sa: 1 };

  function calcLon(jd, ipl) {
    const r = swe.swe_calc_ut(jd, ipl, FLAGS());
    return norm360(Array.isArray(r) ? r[0] : r.longitude);
  }

  /**
   * Varnada lagna: number both signs (odd forward from Aries, even backward
   * from Pisces); add when both have the same parity, subtract otherwise;
   * count the result out - forward from Aries for an odd lagna, backward
   * from Pisces for an even one (BPHS 5.10-13).
   */
  function varnadaOf(a, b) {
    const oddA = a % 2 === 0, oddB = b % 2 === 0;
    const numA = oddA ? a + 1 : 12 - a;
    const numB = oddB ? b + 1 : 12 - b;
    const total = oddA === oddB ? numA + numB : Math.abs(numA - numB);
    return oddA ? (total - 1) % 12 : (12 - total) % 12;
  }

  /** Special lagnas: timed ones from the Sun at sunrise (BPHS 5), plus Sree/Indu. */
  function specialLagnasOf(input, jd, ascSid, moonLon) {
    const out = {};
    const m = localMidnight(jd, input.tzHours);
    const srToday = riseSet(m, input.lat, input.lon, true);
    const srYesterday = riseSet(m - 1.1, input.lat, input.lon, true);
    const sunrise = jd < srToday ? srYesterday : srToday;
    if (Number.isFinite(sunrise)) {
      const sunAtSunrise = calcLon(sunrise, 0);
      const ghatis = (jd - sunrise) * 60; // one ghati = 24 minutes = 1/60 of a day
      out.bhavaLagna = norm360(sunAtSunrise + (ghatis / 5) * 30);
      out.horaLagna = norm360(sunAtSunrise + (ghatis / 2.5) * 30);
      out.ghatiLagna = norm360(sunAtSunrise + ghatis * 30);
      out.sunrise = sunrise;
    }
    // Sree lagna: lagna advanced by the Moon's crossed share of its nakshatra.
    const nak = nakshatraOf(moonLon);
    out.sreeLagna = norm360(ascSid + nak.elapsed * 360);
    // Indu lagna: kalas of the 9th lords from lagna and Moon, counted from Moon.
    // JHora keeps Moon's exact longitude and shifts only the sign.
    const l9 = SIGNS[(Math.floor(ascSid / 30) + 8) % 12].lord;
    const m9 = SIGNS[(Math.floor(moonLon / 30) + 8) % 12].lord;
    const rem = (KALAS[l9] + KALAS[m9] - 1) % 12;
    out.induLagna = norm360(moonLon + rem * 30);
    if (Number.isFinite(out.horaLagna)) {
      // JHora shows the varnada sign with the lagna's own degrees preserved.
      out.varnadaLagna = norm360(varnadaOf(Math.floor(ascSid / 30), Math.floor(out.horaLagna / 30)) * 30 + (ascSid % 30));
    }
    return out;
  }

  /* ------------------------------------------------------ jaimini --- */
  const KARAKA_CODES = ["AK", "AmK", "BK", "MK", "PiK", "PK", "GK", "DK"];
  const CORE_PLANETS = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke"];

  /**
   * Chara karakas: the 8 planets (7 grahas + Rahu, never Ketu or lagna) ranked
   * by degree within their sign, descending. Rahu counts from the end of the
   * sign (30° - degree). Equal degrees fall back to planetary order.
   */
  function karakasOf(bodies) {
    const order = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra"];
    const list = bodies
      .filter((b) => order.includes(b.key))
      .map((b) => ({ key: b.key, deg: b.key === "Ra" ? 30 - b.degInSign : b.degInSign }));
    list.sort((a, b) => (b.deg - a.deg) || (order.indexOf(a.key) - order.indexOf(b.key)));
    return list.map((p, i) => ({ code: KARAKA_CODES[i], key: p.key, deg: p.deg }));
  }

  /**
   * Arudha pada of a house: count from the house to its lord, then the same
   * count again from the lord. If the result falls in the house itself or the
   * 7th from it, take the 10th from the result instead (Jaimini exception).
   */
  function arudhaOf(sign, lordSign) {
    const dist = (lordSign - sign + 12) % 12;
    let a = (lordSign + dist) % 12;
    const fromHouse = (a - sign + 12) % 12;
    if (fromHouse === 0 || fromHouse === 6) a = (a + 9) % 12;
    return a;
  }

  const ARUDHA_CODES = ["AL", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "UL"];

  /** Arudhas of the 12 houses plus graha arudhas, all in the rasi chart. */
  function arudhasOf(chart) {
    const pos = {};
    for (const b of chart.bodies) pos[b.key] = b.sign;
    const houses = ARUDHA_CODES.map((code, i) => {
      const sign = (chart.ascSign + i) % 12;
      const lord = SIGNS[sign].lord;
      return { code, house: i + 1, sign, lord, arudha: arudhaOf(sign, pos[lord]) };
    });
    const grahas = Object.keys(pos).filter((k) => CORE_PLANETS.includes(k)).map((k) => ({
      key: k, sign: pos[k], arudha: arudhaOf(pos[k], pos[SIGNS[pos[k]].lord])
    }));
    return { houses, grahas };
  }

  /* ------------------------------------------------- ashtakavarga --- */
  /* Bhinnashtakavarga: for each of the 7 planets, the houses (counted from
   * each of 8 reference points) that contribute a bindu. Classical BPHS tables.
   * Reference order: Su, Mo, Ma, Me, Ju, Ve, Sa, As (lagna).
   * Invariant: each planet's total is fixed, and all 7 sum to 337. */
  const AV_REF = ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "As"];
  const AV_TABLES = {
    Su: { Su: [1, 2, 4, 7, 8, 9, 10, 11], Mo: [3, 6, 10, 11], Ma: [1, 2, 4, 7, 8, 9, 10, 11],
          Me: [3, 5, 6, 9, 10, 11, 12], Ju: [5, 6, 9, 11], Ve: [6, 7, 12],
          Sa: [1, 2, 4, 7, 8, 9, 10, 11], As: [3, 4, 6, 10, 11, 12] },
    Mo: { Su: [3, 6, 7, 8, 10, 11], Mo: [1, 3, 6, 7, 10, 11], Ma: [2, 3, 5, 6, 9, 10, 11],
          Me: [1, 3, 4, 5, 7, 8, 10, 11], Ju: [1, 4, 7, 8, 10, 11, 12], Ve: [3, 4, 5, 7, 9, 10, 11],
          Sa: [3, 5, 6, 11], As: [3, 6, 10, 11] },
    Ma: { Su: [3, 5, 6, 10, 11], Mo: [3, 6, 11], Ma: [1, 2, 4, 7, 8, 10, 11],
          Me: [3, 5, 6, 11], Ju: [6, 10, 11, 12], Ve: [6, 8, 11, 12],
          Sa: [1, 4, 7, 8, 9, 10, 11], As: [1, 3, 6, 10, 11] },
    Me: { Su: [5, 6, 9, 11, 12], Mo: [2, 4, 6, 8, 10, 11], Ma: [1, 2, 4, 7, 8, 9, 10, 11],
          Me: [1, 3, 5, 6, 9, 10, 11, 12], Ju: [6, 8, 11, 12], Ve: [1, 2, 3, 4, 5, 8, 9, 11],
          Sa: [1, 2, 4, 7, 8, 9, 10, 11], As: [1, 2, 4, 6, 8, 10, 11] },
    Ju: { Su: [1, 2, 3, 4, 7, 8, 9, 10, 11], Mo: [2, 5, 7, 9, 11], Ma: [1, 2, 4, 7, 8, 10, 11],
          Me: [1, 2, 4, 5, 6, 9, 10, 11], Ju: [1, 2, 3, 4, 7, 8, 10, 11], Ve: [2, 5, 6, 9, 10, 11],
          Sa: [3, 5, 6, 12], As: [1, 2, 4, 5, 6, 7, 9, 10, 11] },
    Ve: { Su: [8, 11, 12], Mo: [1, 2, 3, 4, 5, 8, 9, 11, 12], Ma: [3, 5, 6, 9, 11, 12],
          Me: [3, 5, 6, 9, 11], Ju: [5, 8, 9, 10, 11], Ve: [1, 2, 3, 4, 5, 8, 9, 10, 11],
          Sa: [3, 4, 5, 8, 9, 10, 11], As: [1, 2, 3, 4, 5, 8, 9, 11] },
    Sa: { Su: [1, 2, 4, 7, 8, 10, 11], Mo: [3, 6, 11], Ma: [3, 5, 6, 10, 11, 12],
          Me: [6, 8, 9, 10, 11, 12], Ju: [5, 6, 11, 12], Ve: [6, 11, 12],
          Sa: [3, 5, 6, 11], As: [1, 3, 4, 6, 10, 11] }
  };
  const AV_EXPECTED_TOTAL = { Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 };

  /** Bhinnashtakavarga for all 7 planets + Sarvashtakavarga, by sign index. */
  function ashtakavarga(chart) {
    const pos = {};
    for (const b of chart.bodies) pos[b.key] = b.sign;
    const bhinna = {};
    for (const planet of Object.keys(AV_TABLES)) {
      const points = new Array(12).fill(0);
      const detail = {};
      for (const ref of AV_REF) {
        const from = pos[ref];
        const row = new Array(12).fill(0);
        for (const h of AV_TABLES[planet][ref]) {
          const sign = (from + h - 1) % 12;
          points[sign] += 1;
          row[sign] = 1;
        }
        detail[ref] = row;
      }
      bhinna[planet] = { points, detail, total: points.reduce((a, b) => a + b, 0) };
    }
    const sarva = new Array(12).fill(0);
    for (const p of Object.keys(bhinna)) bhinna[p].points.forEach((v, i) => { sarva[i] += v; });
    return {
      bhinna, sarva,
      sarvaTotal: sarva.reduce((a, b) => a + b, 0),
      referenceOrder: AV_REF,
      expectedTotals: AV_EXPECTED_TOTAL
    };
  }

  /* ---------------------------------------------------- yogini dasa --- */
  /* 36-year cycle of 8 yoginis. Start: (nakshatra number + 3) mod 8. */
  const YOGINIS = [
    { name: "Mangala", lord: "Mo", years: 1 },
    { name: "Pingala", lord: "Su", years: 2 },
    { name: "Dhanya", lord: "Ju", years: 3 },
    { name: "Bhramari", lord: "Ma", years: 4 },
    { name: "Bhadrika", lord: "Me", years: 5 },
    { name: "Ulka", lord: "Sa", years: 6 },
    { name: "Siddha", lord: "Ve", years: 7 },
    { name: "Sankata", lord: "Ra", years: 8 }
  ];

  function yoginiDasha(moonLon, jdBirth) {
    const nak = nakshatraOf(moonLon);
    const startIdx = (nak.index + 1 + 3) % 8; // 1-based nakshatra number + 3
    const first = YOGINIS[startIdx];
    const firstStart = jdBirth - nak.elapsed * first.years * YEAR_DAYS;
    const periods = [];
    let cursor = firstStart;
    // One 36-year cycle rarely reaches the present day, so emit 3 cycles
    // (108 years) — the same coverage convention Vimshottari's 120 gives.
    const CYCLES = 3;
    for (let cyc = 0; cyc < CYCLES * 8; cyc++) {
      const i = cyc % 8;
      const y = YOGINIS[(startIdx + i) % 8];
      const start = cursor, end = start + y.years * YEAR_DAYS;
      const antar = [];
      let ac = start;
      const li = YOGINIS.findIndex((x) => x.name === y.name);
      for (let j = 0; j < 8; j++) {
        const a = YOGINIS[(li + j) % 8];
        const ay = (y.years * a.years) / 36;
        antar.push({ lord: a.lord, name: a.name, start: ac, end: ac + ay * YEAR_DAYS, years: ay });
        ac += ay * YEAR_DAYS;
      }
      periods.push({
        name: y.name, lord: y.lord, years: y.years, start, end, antar,
        cycle: Math.floor(cyc / 8) + 1,
        atBirth: cyc === 0, balanceYears: cyc === 0 ? (1 - nak.elapsed) * y.years : y.years
      });
      cursor = end;
    }
    return { system: "yogini", cycle: 36, cycles: CYCLES, startLord: first.lord, startName: first.name,
             nakshatra: nak.name, pada: nak.pada, balanceYears: (1 - nak.elapsed) * first.years,
             balanceLord: first.lord, periods };
  }

  /* ---------------------------------------------------- ashtottari --- */
  // Nakshatra groups per lord as used by Jagannatha Hora 8.0. The mapping was
  // derived from JHora's own Ashtottari output for all 27 nakshatras (see
  // research/JHORA-8.0-INVENTORY.md; generated by research/gen-nakshatra-charts.mjs
  // and harvested into research/oracle-nak/).
  const ASH_ORDER = ["Su", "Mo", "Ma", "Me", "Sa", "Ju", "Ra", "Ve"];
  const ASH_YEARS = { Su: 6, Mo: 15, Ma: 8, Me: 17, Sa: 10, Ju: 19, Ra: 12, Ve: 21 };
  const ASH_TOTAL = 108;
  const NAK_SPAN = 360 / 27;
  const ASH_GROUPS = [
    { lord: "Ra", start: 25, count: 4 }, // U.Bhadrapada, Revati, Ashwini, Bharani
    { lord: "Ve", start: 2, count: 3 },  // Krittika .. Mrigashira
    { lord: "Su", start: 5, count: 4 },  // Ardra .. Ashlesha
    { lord: "Mo", start: 9, count: 3 },  // Magha .. U.Phalguni
    { lord: "Ma", start: 12, count: 4 }, // Hasta .. Vishakha
    { lord: "Me", start: 16, count: 3 }, // Anuradha .. Mula
    { lord: "Sa", start: 19, count: 3 }, // P.Ashadha .. Shravana
    { lord: "Ju", start: 22, count: 3 }  // Dhanishta .. P.Bhadrapada
  ];

  // The balance is measured across the whole nakshatra group of the Moon.
  function ashtottariStart(moonLon) {
    const lon = norm360(moonLon);
    if (!Number.isFinite(lon)) throw new Error("ashtottari: moon longitude must be a finite number");
    const nakIdx = Math.floor(lon / NAK_SPAN);
    const g = ASH_GROUPS.find((x) => ((nakIdx - x.start + 27) % 27) < x.count);
    const elapsed = norm360(lon - g.start * NAK_SPAN) / (g.count * NAK_SPAN);
    return { lord: g.lord, elapsed };
  }

  function ashtottariDasha(moonLon, jdBirth) {
    const { lord: startLord, elapsed } = ashtottariStart(moonLon);
    const startIdx = ASH_ORDER.indexOf(startLord);
    const startYears = ASH_YEARS[startLord];
    const firstStart = jdBirth - elapsed * startYears * YEAR_DAYS;
    const periods = [];
    let cursor = firstStart;
    for (let i = 0; i < 8; i++) {
      const lord = ASH_ORDER[(startIdx + i) % 8];
      const years = ASH_YEARS[lord];
      const start = cursor, end = start + years * YEAR_DAYS;
      const antar = [];
      let ac = start;
      const li = ASH_ORDER.indexOf(lord);
      for (let j = 0; j < 8; j++) {
        const al = ASH_ORDER[(li + j) % 8];
        const ay = (years * ASH_YEARS[al]) / ASH_TOTAL;
        antar.push({ lord: al, start: ac, end: ac + ay * YEAR_DAYS, years: ay });
        ac += ay * YEAR_DAYS;
      }
      periods.push({
        lord, years, start, end, antar,
        atBirth: i === 0, balanceYears: i === 0 ? (1 - elapsed) * years : years
      });
      cursor = end;
    }
    return { system: "ashtottari", cycle: ASH_TOTAL, startLord, periods,
      balanceYears: (1 - elapsed) * startYears };
  }

  const api = {
    init, setAyanamsa, setNodeMode, computeChart, vimshottari, yoginiDasha, ashtottariDasha, findCurrentDasha,
    panchangaOf, ashtakavarga, vargaSign, nakshatraOf, dignityOf, julianDayUT, jdToDate,
    fmtDate, fmtDateTime, dms, norm360, riseSet, upagrahasOf, riseSetTimes, localMidnight,
    karakasOf, arudhaOf, arudhasOf, KARAKA_CODES, ARUDHA_CODES,
    specialLagnasOf, varnadaOf,
    SIGNS, PLANETS, NAKSHATRAS, VARGAS, AYANAMSAS, DASHA_ORDER, DASHA_YEARS, WEEKDAYS,
    YOGINIS, ASH_ORDER, ASH_YEARS, ASH_GROUPS, AV_TABLES, AV_REF, AV_EXPECTED_TOTAL,
    get engine() { return swe; },
    get ayanamsaId() { return sidMode; },
    get nodeMode() { return nodeMode; }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.Vedic = api;
})(typeof window !== "undefined" ? window : globalThis);
