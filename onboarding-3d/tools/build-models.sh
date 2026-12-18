#!/usr/bin/env bash
# Build the 3D salon: models/salon.mjs writes models/.build/salon.sculta, then Sculta builds the solids and exports
#   public/models/salon.glb   (what the page loads)
#   lab/salon-<view>.png      (studio previews: quad and iso, for judging without the page)
# Run from onboarding-3d/:  npm run models   (add --no-strict while experimenting)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p models/.build public/models lab
node models/salon.mjs
cp models/.build/salon.sculta models/salon.sculta   # the Sculta source, kept beside its generator (models/.build is not)
STRICT="${1:---strict}"
npx sculta eval "$STRICT" --scene --out public/models/salon.glb --render lab/salon-quad.png --size 1400 --view quad models/.build/salon.sculta \
  | grep -E "^(diff|error|warn)|WT=no|NM=[1-9]" || true
npx sculta render --scene --out lab/salon-iso.png --size 1400 --view iso models/.build/salon.sculta >/dev/null
ls -la public/models/salon.glb | awk '{ printf "salon.glb: %.0f KB\n", $5 / 1024 }'

# The landing page's laptop and iPad (models/devices.mjs, sizes in src/world/deviceKit.js)
node models/devices.mjs
npx sculta eval "$STRICT" --scene --out public/models/devices.glb models/.build/devices.sculta | grep -E "^(error|ERR)|WT=no|NM=[1-9]" || true

# The product wall's six Sculta objects (models/products.mjs -> public/models/products.glb)
node models/products.mjs
npx sculta eval "$STRICT" --scene --out public/models/products.glb --render lab/products-quad.png --size 1200 --view quad models/.build/products.sculta | grep -E "^(error|ERR|warn)|WT=no|NM=[1-9]" || true

# The people (models/people.mjs → tools/process-people.mjs) are off since 2026-12-15 (Mohamed: "remove them"); their
# step is: node models/people.mjs, sculta eval … --out models/.build/people.raw.glb, node tools/process-people.mjs

# The landing page's card icons (models/icons.mjs): solids first, then, with "npm run dev" running, their moving
# pictures:  node tools/render-icons.cjs  → public/icons3d/*.webp
node models/icons.mjs
npx sculta eval "$STRICT" --unit mm --scene --out models/.build/icons.glb models/.build/icons.sculta | grep -E "^(error|ERR)|WT=no|NM=[1-9]" || true
