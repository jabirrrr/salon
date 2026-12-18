#!/usr/bin/env bash
# The view through the arched back window (realism pass 2): a calm garden instead of a flat white glow.
# Source: Poly Haven "garden_nook" (CC0), its resized panorama preview. A tall slice around the big tree is cropped,
# softened like an out-of-focus view through glass, warmed and dimmed a little, and saved as a small WebP.
#   bash tools/fetch-window.sh        → public/textures/window-view.webp
set -euo pipefail
cd "$(dirname "$0")/.."
FF="C:/Users/moham/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-full_build/bin/ffmpeg.exe"
SRC=window-src/garden_nook
mkdir -p "$SRC" public/textures
[ -f "$SRC/view.png" ] || curl -sSfL -A "salon-prototype-lookdev" -o "$SRC/view.png" "https://cdn.polyhaven.com/asset_img/primary/garden_nook.png?width=1600"
# crop x 25–47 %, y 6–64 % of the panorama (trees, bushes, sky), a portrait slice for a tall window
"$FF" -v error -y -i "$SRC/view.png" -vf "crop=iw*0.22:ih*0.58:iw*0.25:ih*0.06,scale=640:-2:flags=lanczos,gblur=sigma=2.2,eq=saturation=0.85:brightness=-0.03:gamma_r=1.04:gamma_b=0.96" -c:v libwebp -quality 78 public/textures/window-view.webp
echo "public/textures/window-view.webp: $(( $(wc -c < public/textures/window-view.webp) / 1024 )) KB"
