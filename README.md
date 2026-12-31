# Pixel Lab

**A photo editor and design studio that runs entirely in your browser.** Retouch and grade photos, add light and glass effects, turn pictures into ASCII art, make textured text, and lay out posters and social posts from 55 design styles, without needing to know Photoshop.

- **Local-first.** Nothing is uploaded. There is no account, server or cloud API. Your images, fonts and textures stay in this browser.
- **GPU-powered.** Effects run as WebGPU shaders, so sliders update live even on large images.
- **Non-destructive.** Every edit is a layer in a stack you can reorder, hide, fade, blend, clip and undo. Export renders at full resolution.

**Try it: [pixel-lab-two-khaki.vercel.app](https://pixel-lab-two-khaki.vercel.app)** (or go straight to [the editor](https://pixel-lab-two-khaki.vercel.app/app))

---

## Contents

1. [Quick start](#quick-start)
2. [What you can do](#what-you-can-do)
3. [Effect library](#effect-library) (107 effects)
4. [Start a design (guided layouts)](#start-a-design-guided-layouts)
5. [Working with layers](#working-with-layers)
6. [Crop](#crop)
7. [Text and fonts](#text-and-fonts)
8. [ASCII art](#ascii-art)
9. [Textures, Color Range and lace](#textures-color-range-and-lace)
10. [Keyboard shortcuts](#keyboard-shortcuts)
11. [Exporting](#exporting)
12. [How it works](#how-it-works)
13. [Known limitations](#known-limitations)

---

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer and a browser with WebGPU (current Chrome or Edge).

```powershell
npm install
npm run dev
```

Open http://127.0.0.1:5173 for the front page, or http://127.0.0.1:5173/app.html for the editor. In the editor:

- **Start a design**: pick a format and a style to get a ready-made layout.
- **Open image** or drop a photo on the window, then click effects on the left.
- **Try a sample** if you just want to play.

To build a static copy you can host anywhere: `npm run build` (output in `dist/`).

Without WebGPU the app switches to a smaller Canvas 2D engine and labels unsupported effects. Add `?engine=canvas` to the editor's URL to force it.

---

## What you can do

| You want to… | Use |
|---|---|
| Fix a photo: exposure, contrast, highlights, shadows, white balance | **Photo → Light & Colour**, **Levels** |
| Change one colour (bluer sky, warmer skin, greener grass) | **Photo → Colour Mixer (HSL)** |
| Make it look like film or a movie | **Photo → Film Looks** (16 looks), **Colour Wheels**, **Split Toning**, **Matte & Fade** |
| Sharpen, add punch, remove haze | **Photo → Sharpen & Clarity** |
| Black and white with control | **Photo → Black & White** (filters, infrared, tint) |
| Add light | **Light → Light Leak, Lens Flare, Light Rays, Spotlight, Window Light, Colour Gels, Sun Glow** |
| Modern glass looks | **Glass → Fluted (reeded) Glass, Frosted, Glass Blocks, Wavy, Liquid Glass Panel** |
| ASCII / terminal / Matrix art | **ASCII → ASCII Art** |
| Print and retro looks | **Dots** (halftone, dithering), **Textures** (grain, riso, xerox…), **Distort** (glitch, VHS) |
| Chrome, gold, neon, liquid text on a transparent canvas | **Text** |
| Cut something out by colour | **Photo → Color Range**, or select a picture and use **Cut out by colour** |
| A poster or post with a proper layout | **Start a design** |

---

## Effect library

The left bar groups effects by what they do. Every effect has a cover: an AI-generated photo run through that real effect. Once you have a picture open, point at a cover to see the effect on your own picture. Its settings show up on the right. The most useful settings are shown first; the rest are under **More settings**, and settings that do nothing with your current choices are hidden.

### Photo: adjustments (7)
- **Light & Colour**: exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, vibrance, saturation. Highlights and shadows use local averaging, so they recover detail and don't just flatten the image.
- **Levels**: input black/white points, gamma, output range, on RGB or a single channel.
- **Colour Mixer (HSL)**: hue, saturation and brightness for eight colour bands (reds, oranges, yellows, greens, aquas, blues, purples, magentas), with smooth blending between bands.
- **Sharpen & Clarity**: sharpen with radius, clarity (midtone contrast), texture, and dehaze.
- **Black & White**: per-colour brightness, Photoshop-style, plus presets (high contrast, infrared, red filter, blue filter, darker skies) and a tint.
- **Color Range** and **Invert** (see below).

### Photo: colour grading (4)
- **Film Looks**: 16 graded looks: Teal & Orange, Portra, Cool Fade, Bleach Bypass, Cross Process, Matte, Seventies, Golden Hour, Moody, Noir, Pastel, Vivid, Arctic, Neon Night, Desert, Chrome. Each has an amount and extra fade.
- **Colour Wheels**: lift / gamma / gain as a colour and strength for shadows, midtones and highlights, like a video grading panel. Includes a "keep brightness" option.
- **Split Toning**: separate colours for shadows and highlights, with balance.
- **Matte & Fade**: lifted blacks, soft highlight roll-off and muted shadows.

### Photo: gradient maps (7)
Preset gradient map, Duotone, Tritone, Multi-stop (2–8 draggable stops), Reverse, Posterize map, Contrast gradient.

### Light (7 + blur & stylize)
- **Light Leak**: organic film-style leaks from any edge, two colours, with a hot core.
- **Lens Flare**: a movable light with starburst, lens ghosts along the optical axis, a rainbow halo ring and an anamorphic streak.
- **Light Rays**: god rays from bright parts of the image, aimed from any point.
- **Spotlight**: a soft pool of light; darkens the rest, can be stretched and angled.
- **Window Light**: shadows of blinds falling across the picture, with angle, perspective and warm light.
- **Colour Gels**: two-colour gel lighting from one side to the other.
- **Sun Glow & Haze**: a sun glow with atmospheric haze.
- Also: Gaussian, Motion and Radial blur, Glow, Bloom, Sobel edges, Outline, Threshold, Posterize, Solarize, Vignette.

Positions use 0–1 coordinates, so lights stay in place when you crop the canvas.

### Glass (5)
- **Fluted Glass**: reeded / ribbed glass. Rib width, refraction, angle, rib shape (round reeds, sharp prism, soft wave), frost along the ribs, highlights, seam shadows, rainbow dispersion and tint.
- **Frosted Glass**: grainy diffusion with sheen and tint.
- **Glass Blocks**: a grid of lens tiles with bevel highlights and shadows.
- **Wavy Glass**: flowing textured glass, tall or flat.
- **Liquid Glass Panel**: a rounded glass card over the picture: blurs what's behind it, bends light at its edges with rainbow fringes, adds rim light and a soft shadow. Move and size it with the sliders.

### Distort (13)
Glitch: RGB split, chromatic aberration, horizontal and vertical displacement, scanlines, digital noise, pixel sorting, VHS. Distort: wave, ripple, swirl, pixelate, mosaic.

### Dots (12)
Halftone: classic, CMYK (own angles and inks), circular, line, newspaper, wave. Dithering: Floyd–Steinberg, Atkinson, Bayer, random, blue-noise style, pixel.

### Textures (21)
- **Texture & print**: film grain, paper, risograph, xerox, noise, dust & scratches, ink bleed, screen print, vintage, grunge.
- **Emboss & relief**: classic, directional, bevel, edge relief, engraving, contour.
- **Texture Lab**: Lace Bevel & Emboss, Texture Emboss, Overlay, Displace, Wear.

### Text (19)
See [Text and fonts](#text-and-fonts).

---

## Start a design (guided layouts)

Press **Start a design** in the toolbar or on the empty screen.

1. **Pick what you are making**: Instagram post, story, poster, Pinterest pin, YouTube thumbnail, slide, wide post or banner.
2. **Pick a style**: 55 styles, from Neoclassical and Art Deco to Swiss, Y2K, Synthwave and Neo-Brutalism. Every card is a live example at your size. Filter by mood or search ("wedding", "gaming"). Open a card to read what the style looks like, what it's good for, its colours, fonts and the background that suits it.
3. **Fill in the layout**: the canvas opens with the style's background and dashed boxes that say what goes where.
   - **Add photo**, or drop a photo on a box: it fills the box and crops the overflow.
   - **Add headline** / **Add details** place text in the style's font, colour and size. Text re-fits its box as you type.
   - The style card (top left) shows your next step, the palette (click to copy), fonts, background advice and one-click finishing touches.
4. **Try another style** restyles the same photos and words. Press **G** to hide the guides. Guides are never exported.

---

## Working with layers

Everything you add (effects, pictures, text) goes into the **stack** at the bottom.

- Drag to reorder. Each layer can be hidden, duplicated, reset, faded (opacity) and blended (normal, multiply, screen, overlay, soft light, hard light, difference).
- **Apply to** (clipping): limit any effect to one element below it, such as a picture, a text layer, a lace texture or a Color Range selection.
- **Several images**: **Add images**, drop files or press Ctrl+V to place pictures on the canvas. Drag to move, use the corners to resize, use the top knob to rotate (Shift snaps to 15°), arrow keys nudge. Pictures can be flipped, framed and cropped.
- **Undo / redo** for everything; hold **\\** to compare with the original.
- **Presets**: save a stack of effects and reuse it. 14 are built in.

---

## Crop

Press **Crop** or **C**.

- **With a picture selected**, it crops that picture. The crop stays editable ("Edit crop" / "Uncrop" in the panel) and undo works.
- **With nothing selected**, it crops the canvas. Pictures, text and positioned effects stay where they were. This clears the undo history.

Drag the box or its handles, or lock the shape: Free, Original, 1:1, 4:5, 3:2, 16:9, 9:16. Press **Enter** or double-click to apply, **Esc** to cancel. Works on rotated and flipped pictures.

---

## Text and fonts

Text layers sit on a transparent background by default (use **New canvas → Transparent** to make text-only artwork). There are 19 styles: Plain, Chrome, Liquid Chrome, Gold Foil, Holo Chrome, Ink Bleed, Wet Ink, Blurry Halftone (mono and colour), Halftone Fade, Liquify Chrome and Gel, Fluid Glass (outline and filled), Liquified Glass, Neon Tube, Glossy Gel, Grain Glow and Riso Misprint.

Fonts:
- **Installed fonts**: "Load installed fonts" lists your computer's fonts (Chrome/Edge asks permission).
- **Add font file…** or drop a font on the window: TTF, OTF, WOFF and WOFF2. Fonts are stored in this browser and come back next time.

---

## ASCII art

**ASCII → ASCII Art** turns any picture into characters, drawn live on the GPU. Each spot of the picture is measured on a 3×6 grid and compared with the shape of every character, so the one that *looks* most like it is used. Small characters (8 px by default) keep faces, fur and lettering readable.

- **Character sets**: Classic, Detailed (70 characters), **Braille dots** (2×4 dots per cell, the finest detail), Blocks, Letters, **Katakana** (Matrix style), Shapes, Binary, Dots, or your own characters.
- **Match shapes**: turn it off to choose characters by brightness alone.
- **Detail**: raises local contrast before the characters are chosen, so fine lines survive.
- **Edge lines**: draws `| / - \` along strong outlines.
- **Colour**: image colours, two colours (terminal), gradient ink (two inks by brightness), **Matrix rain** (falling green streams) or cut out of colour.
- **Smooth tones**: with image colours, lights the ink so each character gives back the picture's own brightness; with fixed inks, dithers between characters.
- **Glow**, colour boost, contrast, brightness, a colour wash behind the characters, or the photo showing through.
- **CRT screen**: curved glass, scanlines, an RGB phosphor mask and vignette.
- **Transparent background**: keeps only the characters, ready to layer over anything.

---

## Textures, Color Range and lace

- **Color Range** works like Photoshop's: pick colours with the eyedropper (Shift+click adds, Alt+click removes) or choose Reds, Yellows… Highlights, Midtones, Shadows or Skin tones. Includes Fuzziness, Localized colour clusters with Range, Invert, and previews (grayscale, black/white matte, quick mask). It only makes a selection. Add an effect after it and set **Apply to → Only Color Range** to change just that area.
- **Cut out by colour**: select a picture and click what you want to keep (Alt+click what should go). The image underneath shows through.
- **Texture Lab**: pick a built-in texture or extract one from any photo (drag a box over the surface; "Seamless" keeps it tileable). **Add images** turns texture photos into ready textures with suitable starting settings.
- **Lace**: save a Color Range selection as a texture, then add **Lace Bevel & Emboss** and choose it.

Saved textures and fonts live in this browser (IndexedDB). Nothing is uploaded.

---

## Keyboard shortcuts

| Key | Action |
|---|---|
| Ctrl+Z / Ctrl+Shift+Z (or Ctrl+Y) | Undo / redo |
| Ctrl+V | Paste an image onto the canvas |
| Ctrl+C | Copy the finished image |
| Hold \\ | Show the original |
| 0 or F | Fit to screen |
| 1 | Actual size |
| C | Crop |
| G | Show / hide design guides |
| Delete | Remove the selected layer |
| Arrow keys | Nudge the selected picture |
| Enter / Esc | Apply / cancel crop |

---

## Exporting

**Export** saves PNG (keeps transparency), JPEG or WebP at the original resolution. Every size-based setting is defined relative to the image, so the export matches the preview. Very large images are limited by the GPU's maximum texture size (usually 8192 px); the dialog tells you when it scales down.

---

## How it works

```
Original image (never modified)
  ├─ preview copy (≤ 1200 px) ─► GPU effect chain ─► screen
  └─ full-size copy ─────────► same chain ─► PNG / JPEG / WebP
```

| Folder | What's there |
|---|---|
| `src/effects/` | One file per family (`photo.js`, `lighting.js`, `glass.js`, `ascii.js`, …). Each effect declares its settings, defaults and how they map to shader uniforms; the settings panel is generated from this. |
| `src/gpu/` | WebGPU device, pooled textures, pipelines and renderer. `shaders/*.wgsl` holds one shader per family plus a shared prelude (`common.wgsl`). Shaders are validated at startup. |
| `src/cpu/` | Effects that need the CPU (error-diffusion dithering, pixel sorting), as JavaScript. An optional Rust→WASM build of the same code is set up in `rust-engine/`. |
| `src/fallback/` | Canvas 2D engine used when WebGPU isn't available. |
| `src/design/` | The 55 design styles and their layouts. |
| `src/text/` | Text rendering and font loading. |
| `index.html`, `src/landing/` | The front page. The editor in the hero is the real one (`app.html?embed` in a frame); `demo.js` makes the edits in `looks.js` by moving its sliders until the visitor takes over, and passes a dropped photo to it. `lettering.js` has the same engine draw the second line of the headline, so it wears the effect that is on the photo. `groups.js` lists the before and after pictures. The fonts in `public/fonts` (Climate Crisis, Familjen Grotesk) are under the SIL Open Font License, included there. The effect wall and the design posters are built from the editor's own lists. |
| `app.html` | The editor. `?effect=<id>` opens it with an effect on a photo, `?design` opens the guided start. |
| `public/covers/`, `tools/covers/` | Library covers, the photos they are made from, and the script that makes them. |
| `src/ui/` | Toolbar, library, settings, stack, crop tool, design wizard and guides, Color Range, Texture Lab. |

Stack: vanilla JavaScript (ES modules), Vite, HTML/CSS, Canvas 2D and WebGPU/WGSL. No framework, no backend.

### Adding an effect
1. Add an entry to a file in `src/effects/` with `id`, `name`, `category`, `shader`, `mode`, `params` and a `u(values, scale)` function that packs uniforms with `pack([...numbers], [...colours])`.
2. Write or extend `src/gpu/shaders/<shader>.wgsl`. Read settings with `P(i)` and colours with `u.c[i]`.
3. Make its cover: see the steps at the top of `tools/covers/receive.mjs`.
4. Optional: `main` (settings shown first), `when` (show a setting only when it applies), `aux` (an extra texture, such as the ASCII glyph atlas).

### Optional Rust/WASM engine
`npm run build:wasm` needs Rust and `wasm-pack`. It has **not** been built or tested yet; the JavaScript version is what runs and has been tested.

---

## Known limitations

- **WebGPU is required** for most effects. The Canvas 2D fallback covers a subset (gradient maps, most glitches, a few halftone, dither, blur and texture effects, plus pictures and text). Photo adjustments, grading, lighting, glass, ASCII, Texture Lab and clipping are skipped there and marked in the UI.
- Pictures you place and design layouts last for the session; presets save effect stacks only. There is no project file yet.
- "Blue noise" dithering is a blue-noise-like pattern, not a true void-and-cluster texture.
- The layout is made for desktop; under about 820 px wide the settings panel is hidden.
- Error-diffusion dithering and pixel sorting run on the CPU and update after you stop dragging.
