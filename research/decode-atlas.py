#!/usr/bin/env python3
"""Decoder for Jagannatha Hora's .adb place atlas (format reverse engineered).

    python3 research/decode-atlas.py /path/to/jhlite.adb [--country IN] [--json out.json]

Layout (big-endian), established by static analysis — see REVERSE-ENGINEERING.md:

  header   "Jagannatha Hora\\0" | u16 version @18 | u32 offset table @100
  block    0xC0 | u24 blockLen | u8 codeLen | 2-letter cc | 0x80 | u24 regionId | records
  record   u8 nameLen | name(latin-1) | u8 flag | u24 lon*256 | u24 lat*256
           | 3 unknown bytes | i8 tz_std(qh) | i8 tz_dst(qh)
  marker   0x80 | u24 regionId   also appears mid-block to start a sub-region

Coordinates are UNSIGNED MAGNITUDES; hemisphere is not carried in these bytes.
Timezones are signed quarter-hours (18 -> +04:30, -12 -> -03:00).
"""
import argparse
import json
import struct
import sys

MAGIC = b"Jagannatha Hora\x00"
RECORD_PAYLOAD = 12


def u24(b):
    return int.from_bytes(b, "big")


def i8(b):
    return int.from_bytes(b, "big", signed=True)


def qh_to_str(qh):
    sign = "-" if qh < 0 else "+"
    a = abs(qh)
    return f"{sign}{a // 4:02d}:{(a % 4) * 15:02d}"


def parse(data):
    if not data.startswith(MAGIC):
        raise SystemExit("not a Jagannatha Hora atlas (magic mismatch)")
    # Bytes 16..19 are 00 00 01 00: a version marker of 1 at offset 18.
    # Field width is unconfirmed (u8 vs little-endian u16 both read 1).
    version = data[18]

    # First country block: the offset table's recurring default value.
    start = struct.unpack(">I", data[100:104])[0]

    countries = []
    p = start
    while p < len(data) - 9 and data[p] == 0xC0:
        block_len = u24(data[p + 1:p + 4])
        if block_len < 11:
            break
        code_len = data[p + 4]
        code = data[p + 5:p + 5 + code_len].decode("latin1")
        region_id = u24(data[p + 6 + code_len:p + 9 + code_len])
        end = p + block_len
        q = p + 9 + code_len

        cities = []
        regions = [region_id]
        while q < end:
            if data[q] == 0x80 and q + 4 <= end:      # sub-region marker
                rid = u24(data[q + 1:q + 4])
                regions.append(rid)
                q += 4
                continue
            n = data[q]
            q += 1
            if n == 0 or q + n + RECORD_PAYLOAD > end:
                break
            name = data[q:q + n].decode("latin1")
            q += n
            pay = data[q:q + RECORD_PAYLOAD]
            q += RECORD_PAYLOAD
            cities.append({
                "name": name,
                "lon_magnitude": u24(pay[1:4]) / 256.0,
                "lat_magnitude": u24(pay[4:7]) / 256.0,
                "tz_standard": qh_to_str(i8(pay[10:11])),
                "tz_dst": qh_to_str(i8(pay[11:12])),
                "flag": pay[0],
                "unknown_bytes": pay[7:10].hex(),
                "region_id": regions[-1],
            })
        countries.append({"country": code, "block_bytes": block_len,
                          "region_id": region_id, "cities": cities})
        p = end

    return {
        "version": version,
        "bytes": len(data),
        "first_block_offset": start,
        "parsed_to": p,
        "trailing_unparsed_bytes": len(data) - p,
        "country_count": len(countries),
        "city_count": sum(len(c["cities"]) for c in countries),
        "countries": countries,
        "caveats": [
            "coordinates are unsigned magnitudes; hemisphere is not encoded in these bytes",
            "the u24 regionId semantics and the 3 zero payload bytes are unresolved",
        ],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("atlas")
    ap.add_argument("--country", help="print only this ISO country code")
    ap.add_argument("--json", help="write the full decode as JSON")
    ap.add_argument("--limit", type=int, default=12)
    a = ap.parse_args()

    with open(a.atlas, "rb") as f:
        result = parse(f.read())

    print(f"version {result['version']}  {result['bytes']} bytes  "
          f"{result['country_count']} countries  {result['city_count']} cities")
    print(f"parsed to {result['parsed_to']} ({result['trailing_unparsed_bytes']} trailing bytes unexamined)")
    for c in result["countries"]:
        if a.country and c["country"] != a.country.upper():
            continue
        print(f"\n[{c['country']}] {len(c['cities'])} places, block {c['block_bytes']} B, region {c['region_id']}")
        for city in c["cities"][:a.limit]:
            print(f"   {city['name'][:28]:28s} lon {city['lon_magnitude']:8.3f}  "
                  f"lat {city['lat_magnitude']:7.3f}  {city['tz_standard']} / {city['tz_dst']}")
    if a.json:
        with open(a.json, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=1)
        print(f"\nwrote {a.json}")


if __name__ == "__main__":
    sys.exit(main())
