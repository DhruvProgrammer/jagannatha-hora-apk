# Hora — Vedic astrology APK

**Deliverable: [`apk/Hora.apk`](apk/Hora.apk)** — 2.09 MB, signed, installable, fully offline.

An independent Android reimplementation of the Jagannatha Hora feature core, informed by the
static reverse-engineering study in [`research/REVERSE-ENGINEERING.md`](research/REVERSE-ENGINEERING.md).
**No Jagannatha Hora code, binaries, atlas data or help text is included.**

| | |
|---|---|
| Package | `org.hora.vedic` |
| Label | Hora |
| Version | 1.1 (versionCode 2) |
| minSdk / targetSdk | 21 (Android 5.0) / 34 (Android 14) |
| Size | 2,186,364 bytes |
| SHA-256 | `9060fdb83789368aa1ef0e12c2aaefdcfd343d56a377ae74aab8bc15793b2f27` |
| Permissions | **none** — no network, no storage, no location |
| Signing | v1 + v2 + v3, self-signed `CN=Hora` (`apk/hora.keystore`, store/key pass `hora123`) |
| Cert SHA-256 | `f084e09da0e60afcd35ca19b45f861cb35f0e441e4a8c7b7364e0bcad9ac631c` |

## Install

```bash
adb install -r apk/Hora.apk
```

Or copy the file to the phone and open it (allow "install unknown apps"). The key is a
self-signed debug-style key — fine for sideloading, **not** for Play Store distribution.

## Features

**Chart tab** — North Indian (diamond) and South Indian (grid) layouts, switchable; 21 divisional
charts D-1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 20, 24, 27, 30, 40, 45, 60, 81 with classical Parashara
rules (including the unequal 5/5/7/5/8 D-30 divisions); a varga strip showing the lagna's sign in
every division; tap a planet to see its sign across all vargas.

**Planets tab** — all 13 bodies (Ascendant, Sun…Saturn, Rahu/Ketu, Uranus/Neptune/Pluto): sign, exact D°M′S″,
nakshatra + pada + nakshatra lord, whole-sign house, retrograde flag, and dignity
(exalted / debilitated / own sign / moolatrikona), plus a nakshatra distribution chart and the
11 classical upagrahas (Gulika, Mandi, Kaala, Mrityu, Ardhaprahara, Yamakantaka, Dhuma,
Vyatipata, Parivesha, Indrachapa, Upaketu).

**Dasha tab** — two systems, switchable:
- *Vimshottari* (120-year cycle) with dasha-sesham balance at birth, 9 mahadashas.
- *Yogini* (36-year cycle, 8 yoginis: Mangala, Pingala, Dhanya, Bhramari, Bhadrika, Ulka,
  Siddha, Sankata), starting from `(nakshatra number + 3) mod 8`, shown over 3 cycles
  (108 years) so the timeline reaches the present day.

Both give expandable antardashas and a live "running now" panel with
mahadasha / antardasha / pratyantardasha and a progress bar.

**Varga tab (Ashtakavarga)** — Sarvashtakavarga as a 12-sign heat map (the classical 337-bindu
total), plus Bhinnashtakavarga for any of the 7 planets: a per-sign bindu heat map and the full
8 × 12 dot matrix showing which of the seven planets and the lagna contribute each bindu,
with column totals.

**Panchanga tab** — tithi (with paksha and % elapsed), nakshatra, yoga, karana, vara and its lord;
luminary speeds; exaltation/debilitation/retrograde summary; ayanamsa and Julian day.

**More tab** — saved charts (on-device `localStorage`), 24 ayanamsas (Lahiri, KP, Raman, Fagan/Bradley,
Yukteshwar, True Chitra, True Revati, Surya Siddhanta, galactic options and more), **mean or true lunar
node**, `.jhd` import/export, engine info, licenses.

**Birth entry** — searchable database of **70,029 places**; picking a city fills latitude,
longitude and IANA zone, and the UTC offset is resolved *for that date* via `Intl` (DST-aware,
and LMT for pre-standardisation dates). Manual lat/lon/offset override always available.

## Architecture

```
apk/Hora.apk
├── classes.dex                     MainActivity — WebView shell (Java, 7 classes)
├── assets/
│   ├── index.html, css/app.css     UI
│   ├── js/vedic.js                 astrology engine (signs, vargas, dasha, panchanga)
│   ├── js/ui.js                    rendering, SVG charts, place search, persistence
│   ├── vendor/sweph.js             Swiss Ephemeris 2.10.03 WASM, base64-embedded
│   └── vendor/cities.js            GeoNames cities5000, packed
└── res/mipmap-*/                   launcher icons (5 densities, square + round)
```

Everything is bundled: the WASM is embedded as base64 and instantiated from bytes, so no
`fetch`, no file access and no network are needed. `WebView` runs with file/content access
**disabled**; assets remain readable.

### Why Swiss Ephemeris

The RE study found `swedll32.dll` exporting `_swe_calc_ut@24`, `_swe_azalt@40`, … — Jagannatha
Hora delegates all astronomy to Swiss Ephemeris. This app uses the **same upstream engine**
(2.10.03) compiled to WebAssembly, in **Moshier mode**: no `.se1` data files, valid roughly
3000 BC–3000 AD, which keeps the APK around 2 MB. JHora ships DE431-based `.se1` files; the
difference between the two is far below astrological significance (see verification).

## Verification

| Check | Result | Evidence |
|---|---|---|
| Engine self-test (84 assertions) | **ALL PASSED** | `verification/app-engine-tests.txt` |
| Planets vs `astronomy-engine` (independent VSOP87/ELP), 5 charts × 7 bodies | worst Δ **11.26″** | `verification/app-ephemeris-crosscheck.txt` |
| Ascendant vs numeric eastern-horizon search, 5 charts | worst Δ **14.84″** | same file |
| Lahiri ayanamsa @ J2000 | 23.8571° (published ≈ 23.853°) | same file |
| Precession rate | 50.290″/yr | same file |
| APK signature | `apksigner verify` OK, v1+v2+v3; RSA 2048, SHA-256 | `verification/build-log.txt` |
| Manifest / badging | `org.hora.vedic`, minSdk 21, target 34, no permissions | same file |
| UI in a real browser (phone viewport 412×915) | all 6 tabs render, **no console errors**, 70,029 cities, place search works | `verification/ui-*.png` (12 shots) |

The UI screenshots were captured with REA's CDP provider (`list-browser-targets`,
`capture-web-screenshot`) plus `app/tools/ui-shots.mjs`.

### Independent verification of the deliverable (REA turned on the APK)

The shipped APK was itself analysed with REA, rather than trusted because it built:

| REA operation | Result | Evidence |
|---|---|---|
| `inspect-apk-signature` | v1 ✔ v2 ✔ **v3 ✔**, v3.1 absent; `schemes_agree_on_signer: true`, `v1_signers_match_block_signers: true`, `self_consistent: true`, `strongest_scheme: v3`, no rotation, no source stamp; v2 content digest `matches_apk: true` | `verification/apk-signature.json` |
| `extract-artifact` | all 22 entries materialised, incl. `classes.dex`, `resources.arsc`, 6 assets, 10 icons | `verification/apk-extract.json` |
| `analyze-javascript-application` on the extracted `assets/` | 31 nodes / 37 edges, 17 module nodes, **0 integrity contradictions** | `verification/apk-js-analysis-summary.json` |
| SHA-256 of every extracted asset vs the verified source | **6/6 byte-identical** | table below |

```
index.html      MATCH d811bc4250e7f717      js/ui.js        MATCH 87b1b8c3e2fdef73
css/app.css     MATCH e23fd9e073a2af79      vendor/sweph.js MATCH 88cfc87637eb4940
js/vedic.js     MATCH a952963036374226      vendor/cities.js MATCH 99bde86996530a0c
```

So the bytes inside the APK are exactly the code the engine tests and screenshots exercised.

**Two honest caveats from that pass:**

1. REA's APK signature inspection is *structural*: it explicitly does **not** cryptographically
   verify signatures or certificate chains. The cryptographic check is the separate
   `apksigner verify` run in `verification/build-log.txt`. Both were done.
2. REA's static JS analysis reports **3 `fetch` call sites** and labels `index.html` as an
   `electron-renderer` entrypoint. Both are explainable, not defects:
   - All 3 `fetch` sites are inside `vendor/sweph.js` — two are Emscripten's WASM-loading
     fallbacks and one is sweph-wasm's optional `.se1` downloader. None is reachable here:
     the loader passes `wasmBinary: b64ToBytes(WASM_B64)`, and Moshier mode never requests
     ephemeris files. `js/vedic.js` and `js/ui.js` contain **zero** `fetch` calls.
   - `electron-renderer` is a heuristic label for an HTML script entrypoint; this is a WebView
     app, not Electron.

**The offline claim is enforced structurally, not just by absence of calls:** the shipped binary
`AndroidManifest.xml` contains **no permission strings at all** (29 strings total, no `INTERNET`,
no network strings), so Android would deny network access even if a `fetch` did execute. There
are also no literal `http(s)://` URLs anywhere in the shipped JS or HTML.

## Rebuild

```bash
bash android/bootstrap-toolchain.sh   # JDK 17, unzip, imagemagick, Android SDK 34, Chrome
bash android/build-apk.sh             # aapt2 → javac → d8 → zipalign → apksigner
```

No Gradle: the build drives `aapt2`, `javac`, `d8`, `zipalign` and `apksigner` directly, which
fits the 1 GiB RAM / 2 vCPU sandbox. Regenerate vendor bundles with
`node app/tools/prepare-vendor.mjs`.

Preview the exact assets that ship in the APK:

```bash
node app/tools/serve.mjs 8080         # http://localhost:8080
node app/tools/test-engine.mjs        # engine assertions
node app/tools/crosscheck.mjs         # independent ephemeris comparison
node app/tools/ui-shots.mjs           # screenshots of every tab (needs Chrome on :9222)
```

## Known limits

- **Not a full JHora clone.** JHora's binary carries 74 dasa systems and divisions up to D-81;
  this app implements Vimshottari + Yogini (3 levels each) and 21 vargas. No Jaimini rasi
  dasas, no yogas catalogue, no transit/matching modules, no Sudarshana/Kota chakras.
- Ashtakavarga covers BAV + SAV only — no Shodhya (reduction) or Pinda calculation.
- Whole-sign houses only; no bhava-chalit / Sripati / Placidus cusps.
- Mean node by default; true node selectable (they differ by up to ~1.5°).
- No sunrise/sunset-based panchanga at a location — tithi/nakshatra/yoga/karana are computed for
  the birth instant, not for local sunrise.
- D-2 uses the Parashara Sun/Moon hora rule; other traditions differ.
- Place database is GeoNames cities5000, so small villages present in JHora's atlas are absent.
- Moshier ephemeris rather than DE431 `.se1` files (sub-arcsecond differences).

## Licenses

- **Swiss Ephemeris 2.10.03** — AGPL-3.0-or-later (Astrodienst AG), via `sweph-wasm`.
  Distributing this APK carries AGPL obligations: the corresponding source must be offered.
  Upstream: <https://github.com/aloistr/swisseph>; the complete app source is in `app/`.
- **GeoNames cities5000** — CC BY 4.0, attribution required.
- **App code** — MIT. Classical astrology algorithms are traditional/public domain.
- **Jagannatha Hora** — freeware, copyrighted by P.V.R. Narasimha Rao. Not redistributed here.
