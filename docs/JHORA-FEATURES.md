# JHora feature checklist

The authoritative inventory of Jagannatha Hora's feature surface, kept as the
tracking checklist for this project. Grouped the same way JHora presents it.
The installed JHora 8.0 copy was additionally mined for its complete menu and
option inventory - see [`research/JHORA-8.0-INVENTORY.md`](../research/JHORA-8.0-INVENTORY.md).

Legend: **✅** implemented · **◐** partial · **☐** not yet

Status reflects the current source tree (the APK must be rebuilt to ship it).

## Siddhantas (planetary models)

| Status | Feature |
|---|---|
| ◐ | Drik siddhanta - Swiss Ephemeris (Moshier mode; no DE431 data files) |
| ☐ | Sri Surya Siddhanta - Makaranda formulas as used by the traditional panchaangams |

## Divisional charts

| Status | Feature |
|---|---|
| ◐ | 23 divisional charts - 21 implemented (D-1…D-81); missing D-108, D-144 |
| ☐ | Variations: 6 Hora variants (incl. Kashinatha), 4 D-3, 2 D-4/5/8/11/81/108, 3 D-9/30 |
| ☐ | Generic sub-divisional D-m×n |
| ☐ | Custom D-N (N = 1…300) with all base/cyclic options |
| ☐ | Amsa rulers of planets (shodasa varga lords) |
| ☐ | Nadyamsas (uniform and Chandra Kala Nadi divisions) |
| ☐ | Bhava/chalit chakra with all house schemes (equal, Placidus, Sripati, Koch, Regiomontanus, Campanus, …), from lagna/Moon/Sun |
| ☐ | Ascendant as start or middle of the first house |

## Planets and mathematical points

| Status | Feature |
|---|---|
| ✅ | Nine planets + 3 outer planets + Gulika, Mandi and the 11 upagrahas |
| ◐ | Lagna, bhava lagna, hora lagna, ghati lagna, sree lagna, indu lagna, varnada lagna ✅; bhrigu bindu, vighati lagna, pranapada lagna + 11 varnadas ☐ |
| ◐ | Vyatipata definitions (1 of 2); Gulika/Mandi start/middle/end + portion choice; day start sunrise or 6 am LMT |
| ◐ | Arudha padas - AL + 11 house padas and graha arudhas in the rasi chart ✅; in all vargas ☐; Chandra/Surya arudhas ☐ |
| ☐ | Kunda, bhrigu bindu, yogi/sahayogi/avayogi, deha/prana/mrityu sphuta, trisphuta |

## Basic calculations

| Status | Feature |
|---|---|
| ◐ | Date range - Moshier covers ~3000 BC…3000 AD (JHora: 5400 BC…5400 AD) |
| ◐ | Atlas - 70,029 places (JHora: ~2.5 million) |
| ◐ | Longitude/latitude/distance/speeds - computed; UI shows longitude and speed |
| ◐ | Divisional longitudes - varga sign only, not the longitude inside the varga |
| ☐ | Taras (navatara), special taras, nakshatra aspects, latta |
| ◐ | Chara karakas - 8-karaka scheme ✅, 7-karaka scheme ☐ |
| ☐ | Brahma, Rudra, Maheswara |
| ☐ | 64th navamsa, 22nd drekkana, ayudha/sarpa/pakshi drekkana |
| ☐ | 36 sahamas, mrityu bhaga, pushkara bhaga |
| ◐ | Panchanga - tithi/yoga/karana/vara/nakshatra/ayanamsa at birth ✅; sunrise/sunset/moonrise/moonset ✅; lunar year/month, hora, kaala ☐ |
| ☐ | Hora/weekday start at sunrise or 6 am LMT; true vs illusive time |
| ☐ | 5-minute hora division for prasna |
| ◐ | Ashtakavarga - BAV ✅, Prastara (PAV) ✅, Sodhita AV ☐, sodhya pindas ☐ |
| ☐ | One-click lagna/planet shift time calculator |
| ◐ | Ayanamsas - 24 built in (JHora lists ~7 + tropical + custom); tropical and custom missing |
| ◐ | Geocentric ✅ / topocentric ☐; true/apparent ☐; mean/true nodes ✅ |
| ☐ | Three sunrise/sunset definitions |

## Strengths

| Status | Feature |
|---|---|
| ☐ | Shadbala, ishta/kashta phala |
| ☐ | Vimsopaka bala (shadvarga … shodasavarga), Vaiseshikamsas |
| ☐ | Avasthas (age, alertness, mood, sayanadi) |
| ☐ | Pancha vargeeya bala, dwadasa vargeeya bala, harsha bala (Tajaka) |
| ☐ | Yoga detection (JHora identifies 184 types) |

## Dasas

| Status | Feature |
|---|---|
| ◐ | 2 of JHora's 74 systems: Vimshottari, Yogini |
| ◐ | Year length - options exist in the settings model; engine is fixed at 365.2425 days |
| ☐ | Conditional nakshatra dasas from 12 different seed stars |
| ☐ | Other nakshatra dasas (Ashtottari, Kalachakra, Dwisaptati sama, Shattrimsa sama, Dwadasottari, Chaturaseeti sama, Sataabdika, Shodasottari, Panchottari, Shashtihayani) |
| ☐ | Tribhagi variations |
| ☐ | Rasi dasas (Narayana, Lagnaamsaka, Padanaathaamsa, Sudasa, Drigdasa, Trikona, Chara of Parasara/K.N. Rao, Yogardha, Paryaaya, Shoola, Niryaana shoola, Brahma, Sthira, Mandooka, Navamsa, Varnada) |
| ☐ | Moola, Tara, Atmakaraka kendradi, Patyayini, Sudarsana Chakra, Rasi-Bhukta Vimshottari, Tithi Ashtottari, Tithi Yogini |
| ☐ | 6 levels (MD…deha-antardasa) |
| ☐ | Locate exact 6-level dasa for a date/time/timezone |
| ☐ | Dasa pravesh chart |
| ☐ | Transit of Jupiter/Saturn/Rahu/Ketu during a dasa |

## Transits

| Status | Feature |
|---|---|
| ☐ | Transits from lagna/Moon/navamsa lagna/navamsa Moon |
| ☐ | Tara, murthi, house-based vedha classification |
| ☐ | Ashtakavarga and kakshya scores of transits |
| ☐ | Special taras / nakshatra aspects / latta in transit |
| ☐ | Graphical transit calendar |
| ☐ | Search for when a planet is x° behind/after a natal point |

## Chakras

| Status | Feature |
|---|---|
| ☐ | Kalachakra, Kota/durga, Sarvatobhadra |
| ☐ | Surya/Chandra Kalanala, Sudarsana, Shoola, Tripataki |
| ☐ | Superimpose any two charts |

## Annual charts

| Status | Feature |
|---|---|
| ☐ | Tajaka annual/monthly/2.5-day/5-hour/25-min/2-min charts |
| ☐ | True vs mean solar motion; compressed Tajaka dasas; sunrise charts |
| ☐ | Tithi, Yoga and Nakshatra Pravesha charts |

## Mundane

| Status | Feature |
|---|---|
| ☐ | Swearing-in mode, compressed dasas |
| ☐ | Solar/lunar new year, month and day charts |
| ☐ | Full Moon charts, financial new year |
| ☐ | Conjunction/opposition search, varga ingress search |
| ☐ | Eclipse search (lunar, local and global solar) |

## KP & miscellaneous

| Status | Feature |
|---|---|
| ☐ | KP nakshatra lords and sub-lords to 5 levels |
| ☐ | Cross-reference of planets/cusps in a given nakshatra/sub |
| ☐ | Prasna number entry (1-108, 1-249, 1-1800) |
| ☐ | Progression by Sun advancing one division |
| ☐ | Add user-defined time to cast the next lifecycle chart |

## Panchanga

| Status | Feature |
|---|---|
| ◐ | Birth-moment panchanga ✅; daily panchanga with tithi/yoga/karana end times, Rahu/Gulika/Yama kalam, sunrise/sunset, moonrise/moonset, Moon sign change, 24 horas ☐ |
| ☐ | Monthly panchanga and ephemeris generators |
| ☐ | Monthly transit list with exact rasi/nakshatra changes and aspects |

## Learning aids & conveniences

| Status | Feature |
|---|---|
| ☐ | Marana karaka sthana list; houses occupied/owned |
| ☐ | Color-coded permanent/temporary/compound relationships; Pachakadi |
| ☐ | Highlighting own/exalt/debilitation/moolatrikona, drishti, argala |
| ◐ | Chart styles - North and South Indian done; East Indian, irregular South, dual-chart display missing |
| ☐ | 10 languages, Sanskrit naming toggle |
| ☐ | Customizable colors, font sizes, printout headers |
| ◐ | Saved chart notes - in the record model, not exposed in the UI |

---

_Totals: 5 ✅ · ~20 ◐ · everything else ☐. The list is long; phases in PLAN.md order it._
