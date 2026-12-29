use crate::color::luma;
use crate::palette::Quantizer;

/// Bayer threshold in (-0.5, 0.5) for a 2^bits matrix (bit-interleaved construction, same as the GPU shader).
#[inline]
fn bayer_value(x: u32, y: u32, bits: u32) -> f32 {
    let mut v = 0u32;
    for i in 0..bits {
        let xb = (x >> i) & 1;
        let yb = (y >> i) & 1;
        v = (v << 2) | (((xb ^ yb) << 1) | yb);
    }
    let n = (1u32 << (2 * bits)) as f32;
    (v as f32 + 0.5) / n - 0.5
}

#[allow(clippy::too_many_arguments)]
pub fn ordered(data: &mut [u8], w: usize, h: usize, matrix: u32, ps: usize, q: &Quantizer, bias: f32, spread: f32, mono: bool) {
    let bits = if matrix > 6 { 3 } else if matrix > 3 { 2 } else { 1 };
    for y in 0..h {
        for x in 0..w {
            let t = bayer_value((x / ps) as u32, (y / ps) as u32, bits) * spread * 255.0 + bias * 255.0;
            let i = (y * w + x) * 4;
            let (mut r, mut g, mut b) = (data[i] as f32, data[i + 1] as f32, data[i + 2] as f32);
            if mono {
                let l = luma(r, g, b);
                r = l;
                g = l;
                b = l;
            }
            let qc = q.quantize(r + t, g + t, b + t);
            data[i] = qc[0].round().clamp(0.0, 255.0) as u8;
            data[i + 1] = qc[1].round().clamp(0.0, 255.0) as u8;
            data[i + 2] = qc[2].round().clamp(0.0, 255.0) as u8;
        }
    }
}
