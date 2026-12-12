#!/usr/bin/env bash
# Builds every launcher-icon artefact from app/icon-source-v2.png:
#   * legacy ic_launcher / ic_launcher_round PNGs at 5 densities (API 21-25)
#   * adaptive-icon foreground + monochrome layers at 5 densities (API 26+/33+)
#   * a gradient background vector whose colours are sampled from the artwork
# The source art is a gold emblem on a flat navy field; the navy is keyed out to
# alpha so the emblem can be placed inside the adaptive 66dp safe zone.
set -euo pipefail
W="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
SRC="$W/app/icon-source-v2.png"
RES="$W/app/android/res"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

[ -f "$SRC" ] || { echo "missing $SRC" >&2; exit 1; }

# --- sample the flat background colour -------------------------------------
BGHEX="$(convert "$SRC" -depth 8 -format '%[hex:p{4,4}]' info: | cut -c1-6)"
# gradient ends: background lifted toward the app's violet, and deepened
TOP="$(convert xc:"#$BGHEX" -fill '#2A1E5C' -colorize 42 -depth 8 -format '%[hex:p{0,0}]' info: | cut -c1-6)"
BOT="$(convert xc:"#$BGHEX" -fill '#000000' -colorize 38 -depth 8 -format '%[hex:p{0,0}]' info: | cut -c1-6)"
echo "    background #$BGHEX -> gradient #$TOP .. #$BOT"

# --- key the navy out to alpha, keeping antialiased edges ------------------
convert "$SRC" \( -clone 0 -fill "#$BGHEX" -colorize 100 \) \
  -compose difference -composite -colorspace Gray -level 0%,22% "$TMP/mask.png"
convert "$SRC" "$TMP/mask.png" -alpha off -compose CopyOpacity -composite "$TMP/glyph.png"
convert "$TMP/glyph.png" -trim +repage "$TMP/glyph-trim.png"
convert "$TMP/glyph-trim.png" -fill white -colorize 100 "$TMP/mono.png"

# pad <input> to <glyph>px inside a <canvas>px transparent square
pad() { convert "$1" -resize "${2}x${2}" -background none -gravity center -extent "${3}x${3}" -strip "$4"; }

# --- adaptive background vector (colours derived above) --------------------
mkdir -p "$RES/drawable"
cat > "$RES/drawable/ic_launcher_background.xml" <<XML
<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
    <path android:pathData="M0,0h108v108h-108z">
        <aapt:attr name="android:fillColor" xmlns:aapt="http://schemas.android.com/aapt">
            <gradient android:type="linear"
                android:startX="8" android:startY="4" android:endX="100" android:endY="104">
                <item android:offset="0" android:color="#FF$TOP" />
                <item android:offset="1" android:color="#FF$BOT" />
            </gradient>
        </aapt:attr>
    </path>
</vector>
XML

# --- per-density artefacts -------------------------------------------------
# adaptive canvas is 108dp; emblem kept at 64dp so the tips stay inside the
# 72dp visible window under circle / squircle / rounded-square masks.
for pair in mdpi:1 hdpi:1.5 xhdpi:2 xxhdpi:3 xxxhdpi:4; do
  d="${pair%%:*}"; s="${pair##*:}"
  dir="$RES/mipmap-$d"; mkdir -p "$dir"
  canvas=$(awk "BEGIN{printf \"%.0f\", 108*$s}")
  glyph=$(awk  "BEGIN{printf \"%.0f\", 64*$s}")
  legacy=$(awk "BEGIN{printf \"%.0f\", 48*$s}")
  lg=$(awk     "BEGIN{printf \"%.0f\", 36*$s}")

  pad "$TMP/glyph-trim.png" "$glyph" "$canvas" "$dir/ic_launcher_foreground.png"
  pad "$TMP/mono.png"       "$glyph" "$canvas" "$dir/ic_launcher_monochrome.png"

  # legacy: full-bleed gradient + emblem, square (launcher applies its own mask)
  convert -size "${legacy}x${legacy}" gradient:"#$TOP-#$BOT" "$TMP/bg.png"
  convert "$TMP/glyph-trim.png" -resize "${lg}x${lg}" "$TMP/g.png"
  convert "$TMP/bg.png" "$TMP/g.png" -gravity center -compose over -composite -strip "$dir/ic_launcher.png"
  # round variant: same art, circular alpha
  convert "$dir/ic_launcher.png" \
    \( +clone -threshold -1 -negate -fill white \
       -draw "circle $((legacy/2)),$((legacy/2)) $((legacy/2)),0" \) \
    -alpha off -compose CopyOpacity -composite -strip "$dir/ic_launcher_round.png"
done

echo "    $(find "$RES" -name 'ic_launcher*' | wc -l) icon artefacts"
