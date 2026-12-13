# Hora

**Offline Vedic astrology for Android** — charts, dashas, ashtakavarga and panchanga computed entirely on-device, with no network permission at all.

Hora is an independent Android reimplementation of the Jagannatha Hora feature core, informed by the static reverse-engineering study in [`research/REVERSE-ENGINEERING.md`](research/REVERSE-ENGINEERING.md). **No Jagannatha Hora code, binaries, atlas data or help text is included.**

![Platform](https://img.shields.io/badge/platform-Android-3DDC84)
![Network](https://img.shields.io/badge/network-none-blue)
![APK](https://img.shields.io/badge/APK-2.0%20MB-lightgrey)
![Code](https://img.shields.io/badge/app%20code-MIT-green)

## Install

The signed APK ships in this repository: [`apk/Hora.apk`](apk/Hora.apk) (2,186,364 bytes, SHA-256 `41cb9e572dd4115857c00851cbcf04f967320d12ccbb4ab78dddd8d3642bd2cb`).

```bash
adb install -r apk/Hora.apk
```

Or copy the file to the phone and open it with "install unknown apps" allowed. The signing key is a self-signed debug-style key (`CN=Hora`) — fine for sideloading, **not** for Play Store distribution.

| | |
|---|---|
| Package | `org.hora.vedic` |
| Label / version | Hora · 1.1 (versionCode 2) |
| Android | minSdk 21 (5.0) · targetSdk 34 (14) |
| Permissions | **none** — no network, storage or location |
| Signing | v1 + v2 + v3, self-signed RSA 2048 |

## Features

- **Chart** — North Indian (diamond) and South Indian (grid) layouts, 21 divisional charts D-1…D-81 with classical Parashara rules (including the unequal D-30 divisions), plus a varga strip showing the lagna in every division.
- **Planets** — all 13 bodies with sign, exact D°M′S″, nakshatra + pada + lord, whole-sign house, retrograde flag and dignity (exalted / debilitated / own sign / moolatrikona), plus a nakshatra distribution chart and the 11 classical upagrahas.
- **Dasha** — Vimshottari (120-year cycle, with dasha-sesham at birth) and Yogini (36-year cycle, shown over 3 cycles), both with expandable antardashas and a live "running now" panel (mahadasha / antardasha / pratyantardasha).
- **Ashtakavarga** — Sarvashtakavarga as a 12-sign heat map (the classical 337-bindu total) and Bhinnashtakavarga for each planet, with the full 8 × 12 contributor matrix.
- **Panchanga** — tithi (paksha + % elapsed), nakshatra, yoga, karana, vara and its lord, luminary speeds, ayanamsa and Julian day.
- **More** — saved charts, 24 ayanamsas (Lahiri, KP, Raman, Fagan/Bradley, Yukteshwar, True Chitra, True Revati, Surya Siddhanta, galactic options and more), mean or true lunar node, `.jhd` import/export, engine info.
- **Birth entry** — searchable database of **70,029 places**; picking a city fills lat/lon/IANA zone and resolves the UTC offset for that date (DST-aware, LMT for pre-standardisation dates). Manual override always available.

## Screenshots

| Chart | Planets | Dasha | Ashtakavarga |
|---|---|---|---|
| ![Chart](verification/ui-chart.png) | ![Planets](verification/ui-planets.png) | ![Dasha](verification/ui-dasha.png) | ![Ashtakavarga](verification/ui-ashtakavarga.png) |

| Panchanga | Birth entry | Navamsa | More |
|---|---|---|---|
| ![Panchanga](verification/ui-panchanga.png) | ![Birth sheet](verification/ui-birth-sheet.png) | ![Navamsa](verification/ui-navamsa.png) | ![More](verification/ui-more.png) |

## How it works

```
apk/Hora.apk
├── classes.dex                     MainActivity — WebView shell (Java, 6 classes)
├── assets/
│   ├── index.html, css/app.css     UI
│   ├── js/vedic.js                 astrology engine (signs, vargas, dasha, panchanga)
│   ├── js/ui.js                    rendering, SVG charts, place search, persistence
│   ├── vendor/sweph.js             Swiss Ephemeris 2.10.03 WASM, base64-embedded
│   └── vendor/cities.js            GeoNames cities5000, packed
└── res/mipmap-*/                   launcher icons (5 densities, square + round)
```

The astronomy layer is **Swiss Ephemeris 2.10.03** compiled to WebAssembly, running in **Moshier mode** (no `.se1` data files, valid roughly 3000 BC–3000 AD). The WASM is embedded as base64 and instantiated from bytes, so no `fetch`, file access or network is needed. `WebView` runs with file/content access disabled and the manifest declares no permissions at all.

## Build

No Gradle: the build drives `aapt2`, `javac`, `d8`, `zipalign` and `apksigner` directly.

```bash
bash android/bootstrap-toolchain.sh   # JDK 17, Android SDK 34, Chrome, image tooling
bash android/build-apk.sh            # → apk/Hora.apk
```

Preview the exact assets that ship in the APK:

```bash
node app/tools/serve.mjs 8080         # http://localhost:8080
node app/tools/test-engine.mjs        # 42 engine assertions
node app/tools/crosscheck.mjs         # independent ephemeris comparison
```

Regenerate the vendor bundles with `node app/tools/prepare-vendor.mjs`.

## Verification

| Check | Result |
|---|---|
| Engine self-test (84 assertions) | **all passed** |
| Planets vs `astronomy-engine` (independent VSOP87/ELP), 5 charts × 7 bodies | worst Δ **11.26″** |
| Ascendant vs numeric eastern-horizon search | worst Δ **14.84″** |
| Lahiri ayanamsa @ J2000 | 23.8571° (published ≈ 23.853°) |
| APK signature (`apksigner verify`) | OK, v1 + v2 + v3 |
| Manifest | `org.hora.vedic`, minSdk 21, targetSdk 34, no permissions |
| UI in a real browser (412×915) | all 6 tabs render, no console errors |

Evidence files live in [`verification/`](verification/). The full technical report is [`APP.md`](APP.md).

## Reverse-engineering study

[`research/REVERSE-ENGINEERING.md`](research/REVERSE-ENGINEERING.md) documents a static analysis of the Jagannatha Hora 8.0 installer performed with **[REA](https://github.com/morluto/rea)** plus `innoextract`, `strings` and `file`:

- `jhora.exe` is a 32-bit MFC C++ document/view application with no modern hardening.
- All astronomy is delegated to **Swiss Ephemeris** (`swedll32.dll`, stdcall exports) with DE431 `.se1` files.
- The proprietary `.jhd` birth-record format and the custom `.adb` place atlas were decoded (see [`research/atlas-decoded.json`](research/atlas-decoded.json) and [`research/decode-atlas.py`](research/decode-atlas.py)).

The Windows binary was never executed; everything is static analysis for interoperability and understanding. Raw REA evidence is kept alongside the write-up.

## Repository layout

```
apk/            signed deliverable APK + keystore
app/            source assets: HTML/CSS/JS engine + UI, Android shell, build tools
android/        toolchain bootstrap and APK build scripts
research/       reverse-engineering study, decoded atlas, REA evidence
verification/   test output, cross-checks, signature inspection, UI screenshots
APP.md          full technical report
REA-INSTALL.md  how REA was installed in the workspace
```

## REA

[REA](https://github.com/morluto/rea) ("Reverse Engineer Anything") is a local-only reverse-engineering CLI + MCP server used for the study. See [`REA-INSTALL.md`](REA-INSTALL.md) and [`setup-rea.sh`](setup-rea.sh).

## Licenses & disclaimer

- **App code** — MIT. Classical astrology algorithms are traditional and public domain.
- **Swiss Ephemeris 2.10.03** — AGPL-3.0-or-later (Astrodienst AG), via `sweph-wasm`. Distributing the APK carries AGPL obligations; the complete app source is in `app/`.
- **GeoNames cities5000** — CC BY 4.0 (attribution required).
- **REA** — MIT (morluto/rea).
- **Jagannatha Hora** — freeware, © P.V.R. Narasimha Rao. Not redistributed here; the study is static interoperability research.

Not affiliated with or endorsed by Jagannatha Hora or Astrodienst. Astrology output is for entertainment and study, not professional advice.
