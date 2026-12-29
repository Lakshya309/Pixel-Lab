# PIXEL LAB

Local-first, GPU-accelerated image effects studio. Vanilla JS + Vite, WebGPU/WGSL for effects, Rust→WASM for CPU algorithms. No backend; nothing leaves the browser.

## Run

```powershell
npm install
npm run dev        # http://127.0.0.1:5173
```

Needs a WebGPU browser (recent Chrome/Edge). Without WebGPU the app falls back to a Canvas 2D engine (reduced effect set, clearly labelled in the top-right badge). `?engine=canvas` forces the fallback.

### Rust / WASM engine

```powershell
npm run build:wasm   # wasm-pack build rust-engine --target web --release
```

Requires Rust (`rustup`, target `wasm32-unknown-unknown`) and `wasm-pack`. When `rust-engine/pkg` exists the app loads it automatically and the badge tooltip reads **Rust WASM CPU engine**; otherwise it uses a line-for-line JS mirror of the same algorithms (`src/cpu/algorithms.js`) and says so (**JS CPU engine (Rust WASM package not built)**).

**Status: the Rust crate has not been compiled or run yet** — Rust was not installed on the machine where this was written. The JS mirror is what has been tested. Expect to fix small compile errors on the first `build:wasm`.

## What is in it

| Area | Contents |
|---|---|
| Halftone (6) | Classic, CMYK (own angles + inks), Circular, Line, Newspaper, Wave |
| Dithering (6) | Floyd-Steinberg + Atkinson (CPU), Bayer, Random, Blue-noise style, Pixel (GPU) |
| Glitch (8) | RGB split, chromatic aberration, H/V displacement, scanlines, digital noise, VHS (GPU); pixel sorting (CPU) |
| Gradient map (6) | Duotone, tritone, multi-stop (2–8 draggable stops), reverse, posterize map, contrast gradient |
| Emboss & relief (6) | Classic, directional, bevel, edge relief, engraving, contour |
| Texture & print (10) | Film grain, paper, risograph, xerox, noise overlay, dust & scratches, ink bleed, screen print, vintage, grunge (seeded) |
| Additional (16) | Gaussian / motion / radial blur, glow, bloom, wave, ripple, swirl, pixelate, mosaic, Sobel, outline, posterize, solarize, invert, vignette |

Stack: add / remove / duplicate / reorder (drag or arrows) / enable / opacity / 7 blend modes / reset. Undo-redo (Ctrl+Z / Ctrl+Shift+Z), hold `\` for before/after, `F`/`0` fit, `1` 100%. 10 built-in presets + custom presets in `localStorage`. Export PNG / JPEG / WebP at original resolution.

## Architecture

```
Original bitmap (never modified)
  ├─ preview source (≤1200px) ─► GPU effect chain ─► canvas
  └─ full-res source (export) ─► same chain ─► readback ─► PNG/JPEG/WebP
```

- `src/gpu/` – device, pooled textures, pipelines, renderer; `shaders/*.wgsl` (common prelude + one file per category). Each effect is one or more fullscreen passes writing to pooled `rgba8unorm` textures; images stay on the GPU. A CPU effect (dither/sort) reads back, runs, and re-uploads that single stage.
- `src/effects/*.js` + `src/effect-registry.js` – single source of truth for parameters, defaults and uniform packing; the UI is generated from it.
- Parameters are in units of "pixels at 1200px", scaled by output size, so preview and export look the same (verified: mean difference ≈0–3/255 for the smooth effects).
- `src/cpu/` – WASM loader + JS mirror. `rust-engine/` – the crate.

## Known limitations

- "Blue noise" dither is interleaved-gradient noise (blue-noise-like), not a void-and-cluster texture.
- Canvas 2D fallback implements 24 of 58 effects; the rest are dimmed and skipped.
- Export is limited by the GPU's max texture size (commonly 8192px); larger originals are exported at the largest size that fits (the dialog says so).
- CPU stages (error diffusion, pixel sort) are debounced while dragging sliders.
- Layout is desktop-first; under ~820px wide the right panel is hidden.

## Text effects & fonts (replaces the earlier text presets)
The **Text** category has 18 presets (Clean Title, Meme Impact, Neon Glow, Retro 3D, Long Shadow, Outline, Sunset Gradient, Chrome,
Gold Foil, Glitch, Sticker, Comic Pop, Fire, Vaporwave, Editorial Serif, Rubber Stamp, Label Tape, Letterpress). Each is a text
layer in the effect stack (opacity, blend mode, reorder, undo, presets and export all work) with controls for text, font, size, weight,
spacing, fill (solid / gradient / chrome / gold), outline, shadow, glow, 3D depth, long shadow, RGB split and a background box.

Fonts: pick from your uploaded fonts, the installed fonts, or common web-safe ones.
- **Add font file…** (or drop font files on the window): TTF, OTF, WOFF, WOFF2. Stored locally in IndexedDB and restored on next start.
- **Load installed fonts**: lists the computer's installed fonts via the Local Font Access API (Chrome/Edge, asks permission).
Text is drawn with Canvas 2D and composited on the GPU; sizes scale with the image so export matches the preview.

## ASCII art and Texture Lab

- **ASCII Art** (ASCII category): character size, ramps (classic, detailed, blocks, binary, dots, custom), image colours / two colours / cut-out, edge lines.
- **Texture Lab**: Texture Emboss, Overlay, Displace and Wear. Pick a built-in procedural texture, or extract one from a photo ("From photo…" / "From current image"): drag a box over the surface, set detail and strength, keep "Seamless" on, save. Extracted textures persist in this browser (IndexedDB); nothing is uploaded.
- Both need WebGPU; the Canvas 2D fallback skips them.

## Color Range, Invert and lace textures

- **Adjust** category: Color Range (sampled colours, highlights, midtones, shadows; fuzziness; invert; mask / cut out / fill / colour splash) and Invert.
- **Lace**: in Texture Lab, choose "From photo" and pick colours (or add Color Range, pick colours and press "Save selection as a texture…"). Then add Lace Bevel & Emboss and choose that texture.

**Add images** (Texture Lab): drop or pick texture/pattern images. Each is classified as a design or a surface, extracted, given starting settings, applied and saved.

## Clipping

The settings panel has an "Apply to" list for each effect: Whole image, or one element earlier in the stack (a text layer, Lace Bevel & Emboss, or a Color Range selection). The effect then only changes pixels inside that element. Hiding the element hides what is clipped to it. WebGPU only.

## Several images and the clipboard

- **Open image** makes a picture the canvas; pick several and the rest are placed on it. **Add images**, dropping files, or Ctrl+V places pictures on the current canvas.
- Drag a picture to move it, use the corners to resize and the top knob to rotate (Shift = 15° steps). Arrow keys nudge.
- Pictures are entries in the stack, so order, opacity, blend and "Apply to" work. An effect set to "Only <picture>" changes just that picture, and a picture set to "Only <text>" shows inside the text.
- Ctrl+C copies the finished picture at full resolution.
- Presets store effects only. Pictures last for the session and are not saved between visits.

## Color Range (Photoshop-style)

Color Range makes a selection and nothing else; it no longer turns into a texture. Pick with the eyedropper by clicking the canvas (Shift+click adds a colour, Alt+click removes one) or the thumbnail in the panel. Select can also be Reds, Yellows, Greens, Cyans, Blues, Magentas, Highlights, Midtones, Shadows or Skin tones. Fuzziness, Localized colour clusters with Range, Invert, a Selection / Image thumbnail and a Preview (Grayscale, Black matte, White matte, Quick mask) work as in Photoshop. To cut out a placed picture (for example keep only the lace from a photo of lace), select the picture and press "Cut out by colour": click what you want to keep, or Alt+click what you want gone. Only that picture changes, and the image underneath shows through where it was removed. Any effect whose Apply to is a picture now changes only that picture's own pixels, as clipping does in Photoshop. To change only the selected area, add an effect after it and set its Apply to to "Only Color Range". To keep a selection as a lace texture, press "Save selection as a texture…" at the bottom of the panel; it only saves, it never changes the canvas.

## Start a design (guided)

Press "Start a design" (toolbar or the empty screen). 1) Pick what you are making: Instagram post, story, poster, Pinterest pin, YouTube thumbnail, slide, wide post or banner. 2) Pick a style: 55 styles, the 50 from "50 Design Styles Every Designer Should Know" (Neoclassical to Neo-Brutalism) plus Minimalism, Swiss, Editorial, Risograph and Grunge. Every card is a live example at your size; filter by mood or search ("wedding", "gaming"). Click one to read what it looks like, what it is good for, its colours, fonts and background. 3) The canvas opens with the style's background and dashed boxes that say what goes where. "Add photo" (or drop a photo on the box) fills the box and crops the overflow; "Add headline" / "Add details" place text in the style's font, colour and size. The style card (top left) shows the next step, the colours (click to copy), fonts, background advice and one-click finishing touches. Press G to hide the guides; they are never exported. "Try another style" restyles the same photos and words.

## Crop

Press **Crop** in the toolbar or **C**. With a picture selected it crops that picture; with nothing selected it crops the canvas. Drag inside the box to move it, drag edges or corners to resize, pick Free / Original / 1:1 / 4:5 / 3:2 / 16:9 / 9:16 to lock the shape. Enter or double-click applies, Esc cancels. Works on rotated and flipped pictures.

- **Picture crop** keeps the whole picture: the panel shows "Edit crop" and "Uncrop", and undo works. Pictures placed by "Start a design" become editable crops too.
- **Canvas crop** makes the base image smaller and moves every picture, text and positioned effect so it stays where it was. It clears the undo history (the cut part is gone).
#   P i x e l - L a b  
 