#!/usr/bin/env bash
# Downloads the CC0 prop models (Poly Haven, 1K glTF) into props-src/<id>/ (gitignored), each into its own empty folder,
# keeping the relative paths the .gltf expects (its .bin and textures/). Poly Haven assets are CC0: no attribution needed.
#   bash tools/fetch-props.sh        → then: node tools/process-props.mjs
set -euo pipefail
cd "$(dirname "$0")/.."
SRC=props-src
UA="salon-prototype-lookdev"
mkdir -p "$SRC"

MODELS=(potted_plant_04 fern_02 anthurium_botany_01 calathea_orbifolia_01 brass_vase_02 ceramic_vase_02 hanging_picture_frame_01 hanging_picture_frame_02 throw_pillows_01)

for id in "${MODELS[@]}"; do
  dir="$SRC/$id"
  if [ -f "$dir/$id.gltf" ]; then echo "have $id"; continue; fi
  rm -rf "$dir" && mkdir -p "$dir"
  curl -sSfL -A "$UA" -o "$dir/files.json" "https://api.polyhaven.com/files/$id"
  # "path url" for the .gltf and every file it includes
  node -e '
    const f = require(process.argv[1]).gltf?.["1k"]?.gltf;
    if (!f) { console.error("no 1k glTF"); process.exit(1); }
    console.log(process.argv[2] + ".gltf " + f.url);
    for (const [p, v] of Object.entries(f.include || {})) console.log(p + " " + v.url);
  ' "$(pwd)/$dir/files.json" "$id" | while read -r rel url; do
    case "$rel" in *..*|/*) echo "skipping odd path $rel"; continue;; esac
    mkdir -p "$dir/$(dirname "$rel")"
    curl -sSfL -A "$UA" -o "$dir/$rel" "$url"
  done
  rm -f "$dir/files.json"
  echo "got $id: $(find "$dir" -type f | wc -l) files, $(du -sh "$dir" | cut -f1)"
done
du -sh "$SRC" | cut -f1 | sed 's/^/downloaded: /'
