//! PIXEL LAB CPU engine. All entry points work in place on an RGBA8 buffer (alpha is never modified)
//! and are deterministic for a given input + seed. JS never needs to know about the internals:
//! see `src/cpu/engine.js` for the facade (`processDither`, `processAtkinson`, `pixelSort`).
use wasm_bindgen::prelude::*;

mod color;
pub mod dithering;
pub mod glitch;
mod image_buffer;
mod palette;
pub mod processing;

use palette::Quantizer;
use processing::kernels;

fn check(data: &[u8], w: u32, h: u32) -> Result<(usize, usize), JsError> {
    image_buffer::validate(data.len(), w, h).map_err(|e| JsError::new(&e))
}

/// Error-diffusion dither. `algo`: 0 = Floyd-Steinberg, 1 = Atkinson.
/// `kind`: 0 = explicit palette (flat rgb floats 0..1 in `palette`), 1 = gray levels, 2 = per-channel levels.
#[wasm_bindgen]
pub fn process_dither(
    data: &mut [u8], width: u32, height: u32, algo: u8, pixel_size: u32, kind: u32, levels: u32,
    palette: &[f32], bias: f32, strength: f32, mono: bool, serpentine: bool,
) -> Result<(), JsError> {
    let (w, h) = check(data, width, height)?;
    let q = Quantizer::new(kind, levels, palette).map_err(|e| JsError::new(&e))?;
    let kernel: &[kernels::Tap] = if algo == 1 { &kernels::ATKINSON } else { &kernels::FLOYD_STEINBERG };
    dithering::error_diffuse(data, w, h, pixel_size.max(1) as usize, &q, kernel, bias, strength, mono, serpentine);
    Ok(())
}

/// Floyd-Steinberg convenience wrapper.
#[wasm_bindgen]
pub fn process_floyd_steinberg(
    data: &mut [u8], width: u32, height: u32, pixel_size: u32, kind: u32, levels: u32, palette: &[f32],
    bias: f32, strength: f32, mono: bool,
) -> Result<(), JsError> {
    process_dither(data, width, height, 0, pixel_size, kind, levels, palette, bias, strength, mono, true)
}

/// Atkinson convenience wrapper.
#[wasm_bindgen]
pub fn process_atkinson(
    data: &mut [u8], width: u32, height: u32, pixel_size: u32, kind: u32, levels: u32, palette: &[f32],
    bias: f32, strength: f32, mono: bool,
) -> Result<(), JsError> {
    process_dither(data, width, height, 1, pixel_size, kind, levels, palette, bias, strength, mono, true)
}

/// Ordered (Bayer) dither with a 2/4/8 matrix.
#[wasm_bindgen]
pub fn process_bayer(
    data: &mut [u8], width: u32, height: u32, matrix: u32, pixel_size: u32, kind: u32, levels: u32,
    palette: &[f32], bias: f32, intensity: f32, spread: f32, mono: bool,
) -> Result<(), JsError> {
    let (w, h) = check(data, width, height)?;
    let q = Quantizer::new(kind, levels, palette).map_err(|e| JsError::new(&e))?;
    dithering::bayer::ordered(data, w, h, matrix, pixel_size.max(1) as usize, &q, bias, intensity * spread, mono);
    Ok(())
}

/// Threshold pixel sorting. `sort_by`: "luma" | "hue" | "red" | "sat".
#[wasm_bindgen]
pub fn pixel_sort(
    data: &mut [u8], width: u32, height: u32, lo: f32, hi: f32, vertical: bool, sort_by: &str,
    reverse: bool, intensity: f32, seed: u32,
) -> Result<(), JsError> {
    let (w, h) = check(data, width, height)?;
    let key = glitch::pixel_sort::SortKey::parse(sort_by);
    glitch::pixel_sort::pixel_sort(data, w, h, lo, hi, vertical, key, reverse, intensity, seed);
    Ok(())
}
