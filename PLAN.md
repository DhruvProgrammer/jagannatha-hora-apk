# PLAN.md - Hora: full Jagannatha Hora feature parity on Android

Status: **draft for approval**. No implementation starts until you give the green light.

## 1. The goal

Rebuild everything Jagannatha Hora 8.0 does, as a touch-first Android app, so a user
who knows JHora on the PC finds every feature on the phone.

Acceptance is your line: **"waah kya mast software hai, sidha PC ka maal phone me aagya"** -
a JHora user can open the app, import a chart, and find the same charts, dashas,
strengths, matching, transits and chakra views they use on the PC, without a network.

This is not a clone of JHora's code. It is a clean-room reimplementation of classical
jyotish algorithms, with JHora 8.0 used only as the feature reference and the test oracle.
No JHora code, help text, atlas data or binaries go into the app.

## 2. Where the app is today

| Area | Shipped now (Hora 1.1) |
|---|---|
| Ephemeris | Swiss Ephemeris 2.10.03 WASM, Moshier mode, sidereal |
| Vargas | 18 divisions D-1…D-60 (missing D-5, D-11, D-81) |
| Dashas | Vimshottari + Yogini, 2 levels in the UI (PD computed for "now") |
| Ashtakavarga | BAV + SAV only |
| Panchanga | tithi, nakshatra, yoga, karana, vara at the birth instant |
| Atlas | GeoNames cities5000, 70,029 places, DST-aware offset |
| Settings | 7 ayanamsas, mean/true node |
| UI | 6 tabs, one chart, localStorage library |
| Verification | 42 engine assertions, ephemeris cross-check, UI screenshots |

That is roughly 20% of JHora's surface. The remaining 80% is the project.

## 3. Ground rules

1. **Offline only.** No network permission, no analytics, no accounts. Everything ships in the APK.
2. **Clean-room.** Algorithm rules come from classical texts (BPHS, Jaimini Sutras, Phaladeepika,
   standard jyotish definitions). JHora's binary is a reference for *which* features exist and a
   black-box oracle for *what numbers it produces* - never a source for code, text or data.
3. **No copied assets.** No jhora.hlp text, no .adb atlas, no .se1 files, no icons from JHora.
4. **Every rule cited.** Each formula in code carries a comment naming its source (text, chapter,
   or "verified against JHora output").
5. **Keep it shippable.** Every phase ends with a working APK, not a half-migrated tree.
6. **Small dependencies.** Vanilla JS + Swiss Ephemeris only. No framework, no bundler if avoidable.

## 4. Feature inventory vs Jagannatha Hora 8.0

Legend: ✅ shipped · ◐ partial · ☐ planned · ◇ exists in JHora, needs verification from the
installer strings/help before we commit to it.

In Phase 0 this inventory was built from the strings study plus JHora's
published feature list; the authoritative checklist now lives in
[`docs/JHORA-FEATURES.md`](../docs/JHORA-FEATURES.md), with a status per item.

### 4.1 Chart input and records

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Manual birth entry (date, time, place, lat/lon/tz) | ✅ | ✅ | - |
| Gender and chart notes | ✅ | ☐ | 1 |
| Place atlas (world, incl. small towns) | ✅ (world .adb) | ◐ 70k cities | 1 |
| Import JHora `.jhd` chart files | ✅ | ☐ | 0 |
| Export `.jhd` / JSON / text report | ✅ | ☐ | 0 |
| Saved chart library (rename, edit, delete, sort) | ✅ | ◐ | 1 |
| Multiple charts open / compare | ✅ | ☐ | 4 |
| Birth-time rectification tools | ◇ | ☐ | 5 |

The `.jhd` format is already decoded in `research/REVERSE-ENGINEERING.md` section 5, so import
and export are a Phase 0 win: a JHora user can carry charts to the phone on day one.

### 4.2 Calculation settings

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Ayanamsa choice | ~30 options | ◐ 7 | 1 |
| Custom ayanamsa | ✅ | ☐ | 1 |
| House system (whole-sign, equal, Sripati, Placidus, Koch, …) | ✅ | ◐ whole-sign | 1 |
| Mean / true lunar node | ✅ | ✅ | - |
| Sunrise definition, topocentric option | ✅ | ☐ | 1 |
| Outer planets (Uranus, Neptune, Pluto) | ✅ | ☐ | 1 |
| Dasha year length (365.25 / 360 / 365.2425) | ✅ | ◐ fixed | 2 |
| Varga scheme variants | ◇ | ☐ | 1 |
| Language / font | ◇ | ☐ | skip unless asked |

### 4.3 Chart display

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Divisional charts | D-1…D-81 | ◐ D-1…D-60 (18) | 1 |
| Chart styles | North, South, East, Western, table | ◐ North, South | 1 |
| Bhava chalit chart | ✅ | ☐ | 1 |
| Planetary positions table | ✅ | ✅ | - |
| Upagrahas (Gulika, Mandi, Dhuma, Vyatipata, …) | ✅ | ☐ | 1 |
| Special lagnas (Hora, Ghatika, Bhava, Sree, Indu, Varnada, Pranapada) | ✅ | ☐ | 1 |
| Karakas (Jaimini) | ✅ | ☐ | 1 |
| Arudha padas (incl. Upapada) | ✅ | ☐ | 1 |
| Aspects table (graha + rasi drishti) | ✅ | ☐ | 1 |
| Avasthas (Baladi, Deeptadi, Jagradadi, Lajjitadi) | ✅ | ☐ | 1 |
| House / bhava analysis view | ✅ | ☐ | 1 |
| Sudarshana chakra | ◇ | ☐ | 5 |
| Varga strip / varga view per planet | ✅ | ◐ strip only | 1 |

### 4.4 Dashas (the biggest block)

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Total dasha systems | 74 | ◐ 2 | 2 |
| Levels (MD / AD / PD / SD / …) | 5+ | ◐ 2 in UI | 2 |
| Dasha timeline for "now" | ✅ | ✅ | - |
| Dasha table at a glance, any date | ✅ | ◐ | 2 |
| Named families recovered from strings | Vimsottari, Ashtottari, Shodasottari, Dwadasottari, Panchottari, Sataabdika, Chara, Sthira, Narayana, Kalachakra, Kaala, Chakra, Shoola, Tara, Varnada, Moola, Yogini, Yogardha, Trikona, Parivritti, Paryaya, Patyayini, Naisargika, Mandooka, Lagnamsaka, Padanadamsa, Brahma, Karaka, Navamsa | ◐ Vimshottari, Yogini | 2 |

The exact list of 74 and each system's rule set are extracted in Phase 0 from the strings and
help index, then implemented family by family: nakshatra-based, rasi-based, year-based,
Jaimini, and the rest. Each system gets a golden test before it ships.

### 4.5 Ashtakavarga

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Bhinnashtakavarga | ✅ | ✅ | - |
| Sarvashtakavarga | ✅ | ✅ | - |
| Sodhya pinda (trikona + ekadhipatya shodhana) | ✅ | ☐ | 3 |
| Bhava-driven SAV | ✅ | ☐ | 3 |
| Ashtakavarga of transits | ✅ | ☐ | 3 |
| Prastara / dot matrix | ✅ | ✅ | - |

### 4.6 Strength and state

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Shadbala (sthana, dig, kala, chesta, naisargika, drik) | ✅ | ☐ | 1 |
| Bhava bala | ✅ | ☐ | 1 |
| Vimsopaka bala (shadvarga … vimsavarga) | ✅ | ☐ | 1 |
| Ishta / kashta phala | ✅ | ☐ | 1 |
| Graha yuddha (planetary war) | ✅ | ☐ | 1 |
| Longevity / ayurdaya | ◇ | ☐ | 4 |

### 4.7 Analysis and matching

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Yoga catalogue and detection | ✅ | ☐ | 4 |
| Nakshatra distribution | ✅ | ✅ | - |
| Dignity, vargottama, pushkara, combustion | ✅ | ◐ dignity | 1 |
| Horoscope matching (guna milan, 8 kutas, doshas) | ✅ | ☐ | 4 |
| Mangal dosha and compatibility details | ✅ | ☐ | 4 |
| KP sublords, significators, ruling planets | ◇ | ☐ | 5 |
| Laghu Parasari view | ✅ (string found) | ☐ | 4 |
| Nadi amsa analysis | ◇ | ☐ | 5 |

### 4.8 Panchanga, transits, tools

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Panchanga at birth moment | ✅ | ✅ | - |
| Day panchanga with sunrise/sunset | ✅ | ☐ | 1 |
| Rahu kalam, Gulika kalam, Yamaganda, Abhijit, Choghadiya, Hora | ✅ | ☐ | 1 |
| Panchanga / tithi finder for a date range | ✅ | ☐ | 5 |
| Transit chart for any date | ✅ | ☐ | 4 |
| Gochara from Moon/lagna, sade sati | ✅ | ☐ | 4 |
| Muhurta (electional astrology) | ◇ | ☐ | 5 |
| Prashna (horary) | ◇ | ☐ | 5 |
| Varshaphala / Tajika (annual chart) | ◇ | ☐ | 5 |
| Kala chakra | ✅ (string found) | ☐ | 5 |
| Kota chakra | ✅ (string found) | ☐ | 5 |
| Sarvatobhadra chakra | ◇ | ☐ | 5 |
| Ephemeris calculator (positions for any moment) | ◇ | ☐ | 5 |

### 4.9 Platform and UX

| Feature | JHora | Hora now | Phase |
|---|---|---|---|
| Native desktop printing | ✅ | n/a | - |
| Share / export chart (Android share sheet) | n/a | ☐ | 6 |
| In-app help | ✅ jhora.hlp | ☐ | 6 |
| Dark/light theme | n/a | ◐ dark only | 6 |
| Backup / restore library | ✅ files | ☐ | 1 |
| Offline, no permissions | n/a | ✅ | - |

## 5. Target architecture

### 5.1 Engine modules

Split `vedic.js` into modules, each an IIFE registering into a `Hora` namespace (same pattern as
today, with a `module.exports` fallback so Node tests keep working). Files load in dependency order
from `index.html`; no bundler.

```
app/assets/js/
  core/         astro.js (sweph, JD, ayanamsa, houses), settings.js, chart.js (record model),
                panchanga.js, vargas.js, dignity.js, nakshatra.js
  dashas/       registry.js + one file per family (vimshottari.js, ashtottari.js, chara.js,
                kalachakra.js, ...), levels.js (MD..SD recursion)
  analysis/     shadbala.js, ashtakavarga.js (BAV/SAV/sodhya), yogas.js, karakas.js,
                arudha.js, aspects.js, avasthas.js, vimsopaka.js, longevity.js
  tools/        matching.js, transit.js, muhurta.js, prashna.js, varshaphala.js,
                chakras.js, kp.js, jhd.js (import/export)
  data/         yoga-catalogue.js, dasha-defs.js, shadbala-tables.js, kuta-rules.js
  ui/           one view module per screen, router.js, charts/svg.js
```

### 5.2 UI information architecture

Six tabs cannot hold 40+ views. New shell:

```
[ Chart ] [ Dasha ] [ Analyze ] [ Tools ] [ Library ]
```

- **Chart** - wheel, varga picker, style, bhava-chalit toggle, quick planet table.
- **Dasha** - searchable system picker (74), timeline tree with expandable levels, "now" panel.
- **Analyze** - list of analysis screens: Shadbala, Ashtakavarga, Yogas, Karakas, Arudha,
  Aspects, Avasthas, Vimsopaka, Panchanga, KP.
- **Tools** - Matching, Transit, Muhurta, Prashna, Varshaphala, Chakras, Date tools, Ephemeris.
- **Library** - saved charts, import/export, settings, help, about.

Every screen gets a hash route (`#/analyze/shadbala`) so views are linkable and testable.
Tables scroll horizontally; long lists virtualize only if measurement shows a need.

### 5.3 Data model

```js
ChartRecord = {
  id, name, gender, notes,
  birth: { year, month, day, hour, minute, second, place, lat, lon, tz, tzName },
  settings: { ayanamsa, houseSystem, node, sunrise, dashaYearLength, vargaScheme },
  createdAt, updatedAt
}
```

Settings are global defaults with per-chart overrides. Library stays in localStorage for now;
switch to IndexedDB only if the 5 MB quota becomes a real limit.

### 5.4 Performance

All calculations are lightweight except the initial WASM load. Compute per view, cache the chart
object, recompute only when birth data or settings change. The 3.2 MB city list is already the
heaviest asset; the new code should add well under 1 MB to the APK.

## 6. Delivery phases

Each phase ends with: all tests green, the APK rebuilt, REA UI screenshots checked, and a short
report of what is verified vs unverified.

### Phase 0 - Foundation and authoritative inventory (size: M)

1. Extract the complete JHora menu/help index from the 8.0 installer into
   `docs/JHORA-FEATURES.md` (the authoritative checklist for the rest of the project).
2. Settings model covering every calculation option.
3. Chart record model + `.jhd` import/export + backup/restore JSON.
4. Module split and test harness v2 (Node loads engine modules in order).
5. New navigation shell with empty view stubs.
6. Define the golden-test fixture format (expected values per chart and feature).

Done when: a real `.jhd` file imports and reproduces positions, settings persist, tests pass,
and the checklist has been reviewed by you.

### Phase 1 - Core chart parity (size: L)

Remaining vargas (D-5, D-11, D-81) and scheme variants, full ayanamsa list, house systems,
outer planets, upagrahas, special lagnas, karakas, arudha, aspects, avasthas, shadbala,
bhava bala, vimsopaka, ishta/kashta, graha yuddha, day panchanga with sunrise/sunset,
Rahu kalam family, bhava chalit, chart styles.

Done when: for N sample charts, every value shown matches JHora (or a cited classical formula
when JHora's convention differs and is documented as such).

### Phase 2 - Dasha parity (size: L)

Dasha registry, all 74 systems, 5 levels, configurable year length, searchable picker,
timeline UI, golden tests per system.

Done when: every system matches JHora for the sample charts at 3+ levels.

### Phase 3 - Ashtakavarga completion (size: M)

Sodhya pinda, bhava-driven SAV, transit ashtakavarga, prastara views.

### Phase 4 - Analysis and matching (size: L)

Yoga engine + catalogue, matching (kutas, doshas), transit views, gochara, sade sati,
Laghu Parasari, longevity, chart comparison.

### Phase 5 - Tools and chakras (size: L)

Sudarshana, Kala, Kota, Sarvatobhadra chakras; KP tools; muhurta; prashna; varshaphala;
date-range panchanga finder; ephemeris calculator.

### Phase 6 - Ship (size: M)

Android share/export, in-app help (written by us), themes, performance pass, full QA matrix,
APK signing, release notes, repo release.

## 7. Verification strategy

1. **Invariants first.** Property tests: BAV totals (48/49/39/54/56/52/39, SAV 337), varga ranges,
   dasha period sums equal the cycle, every antardasha inside its mahadasha.
2. **Golden tests.** The strongest oracle is JHora itself. You run JHora on the PC, export a few
   charts and screenshots per feature, and we compare numbers. This is the only way to settle
   ambiguous rules (D-81, obscure dashas, shadbala variants).
3. **Astronomy cross-check.** Existing `crosscheck.mjs` against `astronomy-engine` stays for
   positions and the ascendant.
4. **Independent dev oracle.** If useful, compare dasha/varga output against an open-source
   jyotish library *locally, as a black box*, without copying its code into this repo.
5. **UI verification.** REA CDP screenshots at 412x915 for every screen, zero console errors.
6. **Device smoke test.** Build with `android/build-apk.sh`, verify signature, install on a device
   or emulator with `adb`, walk every tab.

Test fixtures live in `app/tests/fixtures/` (charts in, expected values out) so any regression is
one command away.

## 8. Risks and open questions

**Risks**

- Several of the 74 dashas have variant definitions. Without JHora outputs we can only follow
  the most cited classical formula and label the difference.
- Shadbala, KP sublords and ayatana calculations have implementation-level conventions
  (rounding, sunrise basis) that only a side-by-side comparison settles.
- D-81 and unequal divisions (D-30 etc.) need rule verification.
- UI density: 40+ views must stay usable on a 412 px-wide screen.
- The Moshier ephemeris covers ~3000 BC-3000 AD. JHora's DE431 files cover a wider span.
  We document the limit instead of shipping ephemeris files.

**Open questions for you**

1. Can you run JHora on your PC and export a handful of `.jhd` charts plus screenshots per view?
   That is the best test oracle and it shortens every phase.
2. Which JHora version are we matching - 8.0 (the installer we studied) or a newer one?
3. What order matters most: all dashas first, strength/analysis first, or matching/transits first?
4. Should the UI stay English only?
5. Any features you explicitly do NOT want (e.g., report printing)?

## 9. Definition of done

- Every item in `docs/JHORA-FEATURES.md` is shipped, or explicitly marked "not applicable on
  mobile" with your sign-off.
- The golden-test suite covers every implemented rule.
- The APK builds, signs, installs and runs offline with zero permissions.
- A JHora user can import their `.jhd` charts and find the same numbers on the phone.

## 10. First step after your green light

Phase 0, item 1: pull the JHora feature index and turn it into the checklist. Everything else
is ordered behind that list.
