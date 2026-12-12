# Reverse engineering `jh_full_install.zip` (Jagannatha Hora 8.0)

Target: <https://www.vedicastrologer.org/jh/jh_full_install.zip>
Analysed with **REA 6.9.0** (`morluto/rea`) plus caller-supplied `innoextract`, `strings`, `file`.
Everything below is **static** — the Windows executable was never run.

Observation vs inference is marked throughout: **[observed]** = read directly from bytes,
**[inferred]** = a hypothesis consistent with the samples, **[unresolved]** = not established.

---

## 1. Acquisition and container chain

| Fact | Value |
|---|---|
| Download size | 107,105,550 bytes |
| SHA-256 (zip) | `cd60ac99f82423a42cbfe95040cd07f9f659ab81467d1460542efa4ca5acc6c8` |
| HTTP `Last-Modified` | Sat, 01 Jul 2017 17:31:01 GMT |
| ZIP entries | exactly **1** — `jh_full_install.exe`, 107,105,378 bytes, stamp 2015-12-31 20:45 |
| SHA-256 (exe) | `37df1209d11d646d665577c515afbb2252d31cdcca8b46494e2dbd785dcda4c2` |

`rea extract-artifact` materialised the single entry (`coverage: complete`, `confidence: observed`).
REA's own limitation applies and is worth repeating: *ZIP inventory lists central-directory entries
only* — leading self-extractor stub bytes would not appear as occurrences. **[observed]**

`rea inspect-artifact` on the exe: `format: pe`, 1 node / 1 occurrence / 0 edges, root-only inventory.
The 107 MB file exceeds REA's default 64 MiB read budget, so `inspect-pe-imports` /
`inspect-binary-hardening` returned `resource_constraint` until raised with `--max-file-bytes`. **[observed]**

Installer identity from marker strings **[observed]**:

```
Inno Setup Messages (5.1.11)
Inno Setup Setup Data (5.2.3)
```

`innoextract --list` reports the product as **"Jagannatha Hora 8.0"**, setup data version 5.2.3.
Extraction yields **163 MB**. The ZIP is therefore just a transport wrapper: ZIP → Inno Setup → payload.

## 2. Payload inventory

```
app/bin/jhora.exe            2,375,680 B   main application
app/bin/swedll32.dll           536,576 B   Swiss Ephemeris
app/bin/jhora.hlp            3.64 MiB      WinHelp documentation
app/bin/jhora.cnt            3.13 KiB      help contents
app/jhcore/atlas/jhlite.adb     56,159 B   place atlas (lite)
app/jhcore/atlas/jhworld.adb    61.2 MiB   place atlas (world)
app/jhcore/ephe/                101 files  50 lunar + 50 planetary .se1 + fixstars.cat
app/data/*.jhd                   18 files  sample birth records (plain text)
fonts/                                     bundled fonts
```

## 3. `jhora.exe` — application binary

`file`: *PE32 executable (GUI) Intel 80386, for MS Windows, 4 sections*. **[observed]**
SHA-256 `3ddbe5fb0458ad1f0ad91b002c7efb8bba9f08891d3f46190aba97d570b17908`.

`rea inspect-binary-hardening` **[observed]**:

| property | state |
|---|---|
| `dynamic_base` (ASLR) | disabled |
| `nx_compat` (DEP) | disabled |
| `guard_cf` (Control Flow Guard) | disabled |
| `authenticode_present` | disabled (unsigned) |
| `debug_record_present` | disabled |
| `high_entropy_va` | not applicable (32-bit) |
| `force_integrity`, `no_seh` | disabled |

Consistent with a mid-2010s 32-bit desktop build shipped without modern mitigations.

`rea inspect-pe-imports`: import directory at RVA 1511328 (320 bytes). Imports include
`WININET.dll` → `InternetOpenA`, `InternetGetConnectedState`, `InternetCanonicalizeUrlA`
(an update/notice check path). **[observed]**

Toolchain and UI architecture from strings **[observed]**: `Microsoft Visual C++ Runtime Library`,
version resource `8.0.0.0`, and MFC-style document/view class names — `CJHoraDoc`, `CJHoraView`,
`CChartView`, `CDasaView`, `CHouseView`, `CAshtakaVargaView`, `CAspectTableView`,
`CHoroscopeMatchView`, `CKalaChakraView`, `CKotaChakraView`, `CLaghuParasariView`,
`CTransitChartFormView`, `CEntryChartView`, … → **an MFC C++ document/view application** **[inferred]**.

Feature surface recovered from the string table **[observed]**:

- **74 distinct `… dasa` strings.** Named systems include Vimsottari, Ashtottari, Shodasottari,
  Dwadasottari, Panchottari, Sataabdika, Chara, Sthira, Narayana, Kalachakra, Kaala, Chakra,
  Shoola, Tara, Varnada, Moola, Yogini, Yogardha, Trikona, Parivritti, Paryaya, Patyayini,
  Naisargika, Mandooka, Lagnamsaka, Padanadamsa, Brahma, Karaka, Navamsa dasa.
- Divisional charts `D-1 … D-81`, including D-2/3/4/5/6/7/8/9/10/11/12/16/20/24/27/30/40/45/60/81,
  with Sanskrit names (Hora, Drekkana, Chaturthamsa, Saptamsa, Navamsa, Dasamsa, …).
- Ashtakavarga machinery (`AshtakaVargaCalculation`, `BhavaDrivenSarvaAshtakaVarga`, sodhya pinda),
  horoscope matching, transit views, and long explanatory paragraphs describing each dasa's
  applicability conditions — the help text is embedded in the binary.

## 4. `swedll32.dll` — the calculation engine

SHA-256 `d56ba3a6158fcec3921774b5c9fcc533374413d7b77cdbc6b83ffa082d260a69`.
Export directory RVA 306288 (4210 bytes), `dll_name: swedll32.dll`, ordinal base 1,
timestamp 1439546202 (2015-08-14). **[observed]**

`rea inspect-native-exports` shows the **stdcall-decorated Swiss Ephemeris C API** **[observed]**:

```
_swe_azalt@40      _swe_calc@24      _swe_calc_ut@24    _swe_close@0
_swe_cotrans@16    _swe_cs2degstr@8  … plus *_d variants
```

Embedded fixed-star catalogue rows are readable in the DLL **[observed]**:

```
Spica,alVir,ICRS,13,25,11.5793,-11,09,40.759,-42.50,-31.73,1.0,12.44,1.04,-10,3672
Revati,zePsc,ICRS,01,13,43.8857,7,34,31.274,141.66,-55.62,0.0,22.09,5.204,06,174
```

**Conclusion [inferred, strongly supported]:** Jagannatha Hora does not implement its own
ephemeris. It delegates planetary positions, ayanamsa and houses to **Swiss Ephemeris**
(Astrodienst). That single finding is what makes an independent reimplementation tractable.

### Ephemeris data files

Every `.se1` begins with **[observed]**:

```
SWISSEPH  1
semo_18.se1
Copyright Astrodienst AG, Switzerland, 2014. Ephemeris based on JPL Ephemeris DE431.
```

100 six-century files (50 `semo*` lunar, 50 `sepl*` planetary) plus `fixstars.cat`.
Individual file epochs were **not** decoded — **[unresolved]**.

## 5. `.jhd` birth-record format — decoded

Plain ASCII, CRLF, **one field per line**. Two shipped samples were compared
(`Mahatma Gandhi.jhd`, `Author of this software.jhd`).

| Line | Meaning | Status |
|---|---|---|
| 1 | month | observed |
| 2 | day | observed |
| 3 | year | observed |
| 4 | local birth time | observed field, **encoding unresolved** (see below) |
| 5 | UTC offset, **HH.MM** notation, sign-flipped (east negative) | inferred, verified on 2 samples |
| 6 | longitude, **DD.MM** notation, sign-flipped (east negative) | inferred, verified |
| 7 | latitude, **DD.MM** notation (north positive) | inferred, verified |
| 8 | `0.000000` in both samples | unresolved |
| 9, 10 | same UTC offset as line 5, in **decimal hours** | inferred, verified |
| 11 | flag `0` | unresolved |
| 12 | atlas place id (`0` / `105`) | inferred |
| 13 | place name | observed |
| 14 | country name | observed |
| 15–18 | optional block: flag, pressure `1013.25` hPa, temperature `20.0` °C, flag | inferred |

**The key insight — angles are stored as `DD.MM`, not decimal degrees.** Verified against
real coordinates:

| File | Stored | Read as D°M′ | Actual |
|---|---|---|---|
| Author | `-81.080000` | 81°08′ E = 81.1333° | Machilipatnam 81.13° E ✔ |
| Author | `16.100000` | 16°10′ N = 16.1667° | Machilipatnam 16.18° N ✔ |
| Gandhi | `-69.490000` | 69°49′ E = 69.8167° | Porbandar ≈ 69.6–69.8° E ✔ |
| Gandhi | `21.370000` | 21°37′ N = 21.6167° | Porbandar 21.64° N ✔ |

The same dual encoding appears in the offset pair: Gandhi line 5 `-4.392667` read as HH.MM is
4 h 39.2667 m = **4.654444 decimal hours**, which is *exactly* lines 9/10. For the author,
`-5.300000` → 5 h 30 m = **5.5**, again exactly lines 9/10. Two independent confirmations. **[inferred, verified]**

Line 4 remains ambiguous: `7.200000` is 07:20 under HH.MM but 07:12 under decimal hours;
`17.506666666666668` is 17:50:40 under HH.MM but 17:30:24 under decimal hours. Not resolved. **[unresolved]**

## 6. `.adb` place atlas — decoded

Custom binary, big-endian. Header **[observed]**:

```
0000  4a 61 67 61 6e 6e 61 74 68 61 20 48 6f 72 61 00   "Jagannatha Hora\0"
0010  00 00 01 00                                       version marker 1 @18
0064  …                                                 table of u32 offsets
```

The offset table starts at byte 100; unused slots repeat `0x00000864` (2148), which is where the
first country block begins. 145 country blocks / 2,081 places parsed in `jhlite.adb` (full decode: `atlas-decoded.json`).

**Country block**

```
0xC0 | u24 blockLength | u8 codeLen | 2-letter country code | 0x80 | u24 regionId | city records…
```

The country codes are **not strictly ISO-3166** — `AS` holds Australian cities (Adelaide, Sydney),
while `AF`, `AR`, `CA`, `IN`, `VE` match ISO. **[observed]**

Block length includes the header — verified: AF = 145 bytes = 11 header + 6 records; DZ = 31 = 11 + 1. **[observed]**

**City record**

```
u8 nameLen | name (latin-1) | 12-byte payload:
  [0]    u8  flag (0 in every observed record)
  [1..3] u24 longitude magnitude × 256   (1/256° ≈ 14.06″ granularity)
  [4..6] u24 latitude  magnitude × 256
  [7..9] 3 bytes, zero throughout the lite atlas          [unresolved]
  [10]   i8  standard UTC offset in QUARTER-HOURS
  [11]   i8  daylight-saving UTC offset in QUARTER-HOURS
```

The quarter-hour timezone encoding was the decisive find: Kabul `0x12` = 18 → **+4:30**;
Buenos Aires `0xF4` = −12 → **−3:00**; Sydney `0x28,0x2C` = 40,44 → **+10:00 / +11:00 DST**.

Decoded samples, all matching reality **[observed + cross-checked]**:

| City | Longitude | Latitude | TZ std / DST |
|---|---|---|---|
| Kabul | 69.543 | 34.621 | +4:30 / +4:30 |
| Algiers | 3.512 | 36.676 | +1:00 / +2:00 |
| Mumbai | 72.695 | 18.727 | +5:30 / +5:30 |
| Chennai | 80.566 | 13.520 | +5:30 / +5:30 |
| Buenos Aires | 58.156 | 34.137 | −3:00 / −3:00 |
| Adelaide | 138.641 | 34.219 | +9:30 / +10:30 |
| Melbourne | 144.727 | 37.191 | +10:00 / +11:00 |
| Sydney | 151.551 | 33.207 | +10:00 / +11:00 |
| London (Ontario) | 81.059 | 42.730 | −5:00 / −4:00 |
| Sydney (Nova Scotia) | 60.039 | 46.535 | −4:00 / −3:00 |

`0x80` markers also appear **inside** blocks to introduce sub-regions
(`0x80000157` before Calgary, `0x800002AB` before Bangalore) — i.e. state/province grouping. **[observed]**

**Unresolved:** coordinates are stored as unsigned magnitudes, so hemisphere/sign must come from
somewhere else (region descriptor or the world atlas); the semantics of the `u24 regionId`; the
three zero bytes; the final 148 bytes of the lite atlas. Stated plainly rather than guessed.

Runnable decoder: [`decode-atlas.py`](decode-atlas.py).

## 7. What this means for a reimplementation

The architecture is: **MFC C++ shell → Swiss Ephemeris DLL → proprietary atlas + text chart files.**
Only the middle layer is a third-party standard; the atlas and `.jhd` formats are the author's own.

So the APK in `apk/Hora.apk` was built as a **clean reimplementation**:

| Jagannatha Hora | Hora APK |
|---|---|
| `swedll32.dll` (Swiss Ephemeris, DE431 `.se1`) | Swiss Ephemeris **2.10.03 WASM**, Moshier mode (no data files) |
| proprietary `.adb` atlas | **GeoNames cities5000**, CC BY 4.0, 70,029 places |
| `.jhd` text records | JSON in `localStorage` |
| MFC document/view UI | offline WebView UI, SVG charts |
| 74 dasa systems, D-1…D-81 | Vimshottari (MD/AD/PD), 18 vargas D-1…D-60 |

**No Jagannatha Hora code, binaries, atlas data or help text is included in the APK.** The
classical algorithms (varga rules, Vimshottari, panchanga) are traditional and public domain.
Jagannatha Hora is freeware but copyrighted; this study was static analysis for interoperability
and understanding, which is what REA's own responsible-use guidance covers.

## 8. Reproduce

```bash
bash research/analyze-jh.sh          # download → REA extract/inspect → innoextract → strings
python3 research/decode-atlas.py /opt/jh/app/app/jhcore/atlas/jhlite.adb
```

Raw REA Evidence retained in this folder:

| File | Operation |
|---|---|
| `jh-installer-artifact.json` | `inspect_artifact` on the 107 MB installer |
| `jh-installer-pe-imports.json`, `jh-installer-hardening.json` | `resource_constraint` results (64 MiB budget) |
| `jhora-pe-imports.json` | `inspect_pe_imports` on `jhora.exe` |
| `jhora-hardening.json` | `inspect_binary_hardening` on `jhora.exe` |
| `swedll32-exports.json` | `inspect_native_exports` — the Swiss Ephemeris API |
| `swedll32-imports.json` | `inspect_pe_imports` on `swedll32.dll` |
