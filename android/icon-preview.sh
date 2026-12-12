#!/usr/bin/env bash
# Renders verification/icon-preview.png: the adaptive icon under the mask shapes
# Android launchers actually apply, plus the legacy and themed-monochrome forms.
# The gradient here is an ImageMagick approximation of the vector background.
set -euo pipefail
W="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
RES="$W/app/android/res"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
TOP=$(grep -o 'android:color="#FF[0-9A-F]*"' "$RES/drawable/ic_launcher_background.xml" | head -1 | grep -o '[0-9A-F]\{6\}')
BOT=$(grep -o 'android:color="#FF[0-9A-F]*"' "$RES/drawable/ic_launcher_background.xml" | tail -1 | grep -o '[0-9A-F]\{6\}')

# full 108dp adaptive canvas at 4x = 432px
convert -size 610x610 gradient:"#$TOP-#$BOT" -rotate 45 -gravity center -extent 432x432 "$T/bg.png"
convert "$T/bg.png" "$RES/mipmap-xxxhdpi/ic_launcher_foreground.png" \
  -gravity center -compose over -composite "$T/full.png"
# launchers show only the central 72dp of the 108dp canvas -> 288px
convert "$T/full.png" -gravity center -crop 288x288+0+0 +repage "$T/vis.png"

mask() { convert -size 288x288 xc:none -fill white -draw "$2" "$T/m.png"
         convert "$T/vis.png" "$T/m.png" -alpha off -compose CopyOpacity -composite "$T/$1.png"; }
mask circle   "circle 144,144 144,2"
mask squircle "roundrectangle 0,0 287,287 82,82"
mask rounded  "roundrectangle 0,0 287,287 40,40"

# legacy (API 21-25) bitmap, shown under a circle mask as launchers do
convert "$RES/mipmap-xxxhdpi/ic_launcher.png" -resize 288x288 "$T/leg.png"
convert -size 288x288 xc:none -fill white -draw "circle 144,144 144,2" "$T/m.png"
convert "$T/leg.png" "$T/m.png" -alpha off -compose CopyOpacity -composite "$T/legacy.png"

# Android 13 themed icon: monochrome layer tinted by the system
convert -size 288x288 xc:'#2F2A40' "$T/tbg.png"
convert "$RES/mipmap-xxxhdpi/ic_launcher_monochrome.png" -fill '#E7DAF3' -colorize 100 "$T/tg.png"
convert "$T/tbg.png" "$T/tg.png" -gravity center -compose over -composite "$T/themed.png"
convert "$T/themed.png" "$T/m.png" -alpha off -compose CopyOpacity -composite "$T/themed.png"

montage -label 'Circle' "$T/circle.png" -label 'Squircle' "$T/squircle.png" \
        -label 'Rounded' "$T/rounded.png" -label 'Legacy' "$T/legacy.png" \
        -label 'Themed' "$T/themed.png" \
        -tile 5x1 -geometry 200x200+22+26 -background '#0A0918' \
        -fill '#F2D089' -pointsize 22 -font DejaVu-Sans "$W/verification/icon-preview.png"
echo "wrote verification/icon-preview.png"
