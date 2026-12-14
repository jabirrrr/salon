# Salon Desk logo (demo)

**Concept:** "Line snip". Scissors drawn as a line, cutting a gold lock of hair, with two cut strands falling. It was drawn as a vector, so it stays sharp at any size. It is for the demo and welcome page only, not a registered trademark.

## Files

| File | Use |
|---|---|
| `logo.svg` / `logo-1000.png` | Full logo (icon + "Salon Desk") on **light** backgrounds |
| `logo-dark.svg` / `logo-dark-1000.png` | Full logo on **dark** backgrounds (the welcome page) |
| `logo-mark.svg` / `logo-mark-512.png` | Icon only, light backgrounds (blue scissors) |
| `logo-mark-dark.svg` / `logo-mark-dark-512.png` | Icon only, dark backgrounds (cream scissors) |
| `favicon.svg`, `icon-32.png`, `icon-180.png`, `icon-512.png` | App and tab icon: the icon on a navy rounded square, with thicker lines so it survives small sizes. `icon-180` is the iPhone home-screen icon |

**The full-logo SVGs:** they set "Salon Desk" in the Outfit font, falling back to Segoe UI or the system font where Outfit isn't installed. The PNGs always have the right font.

**To re-export the PNGs after editing an SVG:** run `node tools/export-logo.cjs` in the build folder.

## Colours

| Colour | Hex | Where |
|---|---|---|
| Salon Desk blue | `#4F5BD5` | Scissors on light backgrounds; buttons |
| Cream | `#F3ECE2` | Scissors and the word on dark backgrounds |
| Hair gold | `#E0A93B` | The lock of hair |
| Ink navy | `#1A1830` | The word on light backgrounds |
| Night navy | `#0D0C14` | Icon background; page background |

**Where it is used on the page:** the top bar, the centre of the loading-screen mirror, and the browser tab icon.
