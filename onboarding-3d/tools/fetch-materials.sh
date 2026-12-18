#!/usr/bin/env bash
# Downloads the CC0 photo-scanned materials (1K) the realism pass picks from, each into its own empty folder under
# materials-src/ (gitignored). Only the colour, normal (OpenGL), roughness and ambient-occlusion images are kept.
# Sources: ambientCG.com and polyhaven.com, both CC0 (public domain, no attribution needed).
#   bash tools/fetch-materials.sh        → then: node tools/process-materials.cjs
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=materials-src
UA="salon-prototype-lookdev"
mkdir -p "$SRC"

AMBIENTCG=(Travertine009 Travertine002 PaintedPlaster017 Metal012 Tiles074)
POLYHAVEN=(beige_wall_001 american_walnut_veneer black_walnut_veneer_02 brown_leather leather_white curly_teddy_natural large_floor_tiles_02)

for id in "${AMBIENTCG[@]}"; do
  dir="$SRC/$id"
  if [ -f "$dir/color.jpg" ]; then echo "have $id"; continue; fi
  rm -rf "$dir" && mkdir -p "$dir"
  curl -sSfL -A "$UA" -o "$dir/pack.zip" "https://ambientcg.com/get?file=${id}_1K-JPG.zip"
  unzip -q -o "$dir/pack.zip" -d "$dir/pack"
  find "$dir/pack" -name "*_Color.jpg" -exec cp {} "$dir/color.jpg" \;
  find "$dir/pack" -name "*_NormalGL.jpg" -exec cp {} "$dir/normal.jpg" \;
  find "$dir/pack" -name "*_Roughness.jpg" -exec cp {} "$dir/rough.jpg" \;
  find "$dir/pack" -name "*_AmbientOcclusion.jpg" -exec cp {} "$dir/ao.jpg" \;
  rm -rf "$dir/pack" "$dir/pack.zip"
  echo "got $id: $(ls "$dir" | tr '\n' ' ')"
done

for id in "${POLYHAVEN[@]}"; do
  dir="$SRC/$id"
  if [ -f "$dir/color.jpg" ]; then echo "have $id"; continue; fi
  rm -rf "$dir" && mkdir -p "$dir"
  curl -sSfL -A "$UA" -o "$dir/files.json" "https://api.polyhaven.com/files/$id"
  # the 1k JPG url of each map we keep, picked by the map's name in Poly Haven's file list
  node -e '
    const f = require(process.argv[1]);
    const find = (re) => { const k = Object.keys(f).find((n) => re.test(n)); return k && f[k]["1k"]?.jpg?.url; };
    const want = { color: /^(diffuse|diff|albedo|col)$/i, normal: /^nor_gl$/i, rough: /^rough(ness)?$/i, ao: /^ao$/i };
    for (const [name, re] of Object.entries(want)) { const u = find(re); if (u) console.log(name + " " + u); }
  ' "$(pwd)/$dir/files.json" | while read -r name url; do
    curl -sSfL -A "$UA" -o "$dir/$name.jpg" "$url"
  done
  rm -f "$dir/files.json"
  echo "got $id: $(ls "$dir" | tr '\n' ' ')"
done
# realism pass 2: 2K versions of the two most-seen scans (desktop only), into their own folders
dir="$SRC/Travertine009-2k"
if [ ! -f "$dir/color.jpg" ]; then
  rm -rf "$dir" && mkdir -p "$dir"
  curl -sSfL -A "$UA" -o "$dir/pack.zip" "https://ambientcg.com/get?file=Travertine009_2K-JPG.zip"
  unzip -q -o "$dir/pack.zip" -d "$dir/pack"
  find "$dir/pack" -name "*_Color.jpg" -exec cp {} "$dir/color.jpg" \;
  find "$dir/pack" -name "*_NormalGL.jpg" -exec cp {} "$dir/normal.jpg" \;
  find "$dir/pack" -name "*_Roughness.jpg" -exec cp {} "$dir/rough.jpg" \;
  find "$dir/pack" -name "*_AmbientOcclusion.jpg" -exec cp {} "$dir/ao.jpg" \;
  rm -rf "$dir/pack" "$dir/pack.zip"
  echo "got Travertine009 2K"
fi
dir="$SRC/black_walnut_veneer_02-2k"
if [ ! -f "$dir/color.jpg" ]; then
  rm -rf "$dir" && mkdir -p "$dir"
  curl -sSfL -A "$UA" -o "$dir/files.json" "https://api.polyhaven.com/files/black_walnut_veneer_02"
  node -e '
    const f = require(process.argv[1]);
    const find = (re) => { const k = Object.keys(f).find((n) => re.test(n)); return k && f[k]["2k"]?.jpg?.url; };
    const want = { color: /^(diffuse|diff|albedo|col)$/i, normal: /^nor_gl$/i, rough: /^rough(ness)?$/i, ao: /^ao$/i };
    for (const [name, re] of Object.entries(want)) { const u = find(re); if (u) console.log(name + " " + u); }
  ' "$(pwd)/$dir/files.json" | while read -r name url; do curl -sSfL -A "$UA" -o "$dir/$name.jpg" "$url"; done
  rm -f "$dir/files.json"
  echo "got black_walnut_veneer_02 2K"
fi
du -sh "$SRC" | cut -f1 | sed 's/^/downloaded: /'
