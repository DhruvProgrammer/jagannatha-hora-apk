# Jagannatha Hora 8.0 - extracted feature inventory

Target: the installed copy at `C:\Program Files (x86)\Jagannatha Hora`
(`jhora.exe` 2,375,680 B, file version **8.0.0.0**, Delphi PE32 GUI, `swedll32.dll` Swiss Ephemeris).
Everything here is **static** - read from bytes with [`extract-strings.mjs`](extract-strings.mjs) -
plus one non-invasive run that only opened a sample `.jhd` from the command line.

Raw dumps stay local (not committed - they are excerpts of the copyrighted binary):
`research/jhora-exe-strings.txt`, `research/jhora-hlp-strings.txt`.

## What the install contains

| Path | Size | Content |
|---|---|---|
| `bin/jhora.exe` | 2.3 MB | application (Delphi, 8.0.0.0) |
| `bin/swedll32.dll` | 524 KB | Swiss Ephemeris (see `REVERSE-ENGINEERING.md` §4) |
| `bin/jhora.hlp` | 3.8 MB | WinHelp manual - **compressed**, plain string extraction yields fragments only |
| `bin/jhora.cnt` | 3.2 KB | help table of contents (full topic tree, readable) |
| `jhcore/atlas/jhworld.adb` | 61.2 MB | world atlas (format decoded in `atlas-decoded.json`) |
| `jhcore/ephe/` | 101 files | DE431-based `.se1` ephemeris files |
| `data/*.jhd` | 18 files | sample charts (plain text, format decoded) |

## Dasa systems exposed by the UI (extracted menu labels)

Vimsottari (plus Tribhagi, Yoga, Tithi-Yoga variants), Ashtottari (plus Tithi variant),
Shodasottari, Dwadasottari, Panchottari, Sataabdika, Chaturaseeti sama, Dwisaptati sama,
Shashtihayani, Shattrimsа sama, Kalachakra, Yogini, Narayana (rasi & vargas), Lagnamsaka,
Padanaathaamsa, Sudasa, Drigdasa, Lagna Kendradi Rasi, AK Kendradi Rasi (and Graha),
Trikona, Chara (Parasara / K.N. Rao / Rangacharya), Yogardha, Paryaaya (3 types),
Shoola (all houses), Niryana Shoola, Brahma, Sthira, Mandooka (K.N. Rao, and D-11 Rath),
Navamsa, Moola, Sudarsana Chakra, Kaala, Karaka, Naisargika, Chakra, Tara, Patyayini,
Buddhi gati (Agni purana), RBV dasa, Saptarshi nakshatra dasa (Pt Rath), Mudda (Tajaka).

## Divisional charts and variants

23 standard vargas (D-1...D-144) plus alternative rules per division, e.g.:
Parasara / traditional variants for D-2, D-3, D-4, D-9, D-12, D-16, D-20, D-27, D-30, D-60;
parivritti (cyclical) trimsamsa; Kalachakra navamsa and nava-navamsa;
"continuous/regular" ashtamsa; sub-divisional charts (D-m x D-n); custom D-N.

## Strengths and analysis

Shadbala (rupas and % - Sthana, Dig, Kaala, Cheshta, Naisargika, Drik), Ishta/Kashta Phala,
Vimsopaka Bala (6/7/10/16 groups + Dasa), Amsa Bala / Vaiseshikamsa (6/7/10/16),
basic avasthas (age, alertness, mood), Sayanadi avasthas, Tajaka: Pancha-vargeeya,
Dwadasa-vargeeya, Harsha Bala. Ashtakavarga: BAV, SAV, SoAV (sodhita), sodhya pindas.
Chara karakas, arudhas (graha / dual / Chandra / Surya / varnada), special lagnas,
sahamas, pushkaramsas, combustion, graha yuddha, mrityu bhaga, 64th navamsa / 22nd drekkana.

## Views and chakras

Rasi, bhava/chalit (per house system and per varga), Sarvatobhadra, Kalachakra, Kota,
Sudarsana; all divisional longitudes; aspect tables with relationship types
(permanent / temporary / compound / pachakadi); argala / virodhargala highlighting.

## Preferences tree (extracted)

Ayanamsa, planet calculation options, upagraha options, divisional chart options,
nodal exaltation/debilitation, chara karaka scheme (7 or 8), sunrise/sunset and special lagna
definitions, hora/kaala/weekday start, ashtakavarga options, vaiseshikamsa options,
Tajaka options, tithi pravesha options, lunar/solar calendar, mrityu bhaga, pushkara bhaga,
arudha pada options, life-cycle length.

## What CAN and CANNOT be extracted

| Goal | Feasible | How |
|---|---|---|
| Complete feature/menu/option inventory | **Yes** | strings from `jhora.exe` (done here) |
| Input formats (`.jhd`), atlas format | **Yes** | already decoded in `REVERSE-ENGINEERING.md` |
| Astronomical positions | **Yes** | same Swiss Ephemeris; `.se1` files can be read by sweph |
| Exact algorithm source | **No** | compiled Delphi; decompiling to usable source is unrealistic and copying it would violate the freeware licence |
| Help text | Needs a WinHelp decompressor | `jhora.hlp` is compressed; not plain strings |
| Behavioural oracle (compare outputs) | **Yes, with GUI automation** | `jhora.exe "<chart>.jhd"` opens a chart from the command line; the Edit menu has "Copy complete calculations". Keystroke automation did not reach the app in the first attempt - needs a SendInput/AutoHotkey-grade driver |

## Strategy used by this project

1. Extract the feature surface statically (this document).
2. Implement each feature from classical formulas (BPHS and other public texts),
   citing the source in comments.
3. Verify against independent references (`app/tools/crosscheck.mjs`) and, where possible,
   against JHora's own output as an oracle.
4. Never ship JHora code, help text, atlas data or binaries.

Legal note: Jagannatha Hora is copyrighted freeware by P.V.R. Narasimha Rao.
Analysing the installed copy is interoperability research; cloning its assets
(atlas, help, code) into our APK is not something this project does.
