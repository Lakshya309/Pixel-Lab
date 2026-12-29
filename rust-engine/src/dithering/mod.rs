pub mod atkinson;
pub mod bayer;
pub mod floyd_steinberg;

use crate::color::luma;
use crate::palette::Quantizer;
use crate::processing::kernels::Tap;

/// Generic error diffusion on a (possibly down-scaled) grid, then nearest-neighbour upscale.
/// Alpha is untouched. Allocation happens once per call, never inside the pixel loops.
#[allow(clippy::too_many_arguments)]
pub fn error_diffuse(
    data: &mut [u8], w: usize, h: usize, ps: usize, q: &Quantizer, kernel: &[Tap], bias: f32, strength: f32,
    mono: bool, serpentine: bool,
) {
    let bw = (w + ps - 1) / ps;
    let bh = (h + ps - 1) / ps;
    let mut buf = vec![0f32; bw * bh * 3];
    for by in 0..bh {
        for bx in 0..bw {
            let (x0, x1) = (bx * ps, ((bx + 1) * ps).min(w));
            let (y0, y1) = (by * ps, ((by + 1) * ps).min(h));
            let (mut r, mut g, mut b, mut n) = (0f32, 0f32, 0f32, 0f32);
            for y in y0..y1 {
                for x in x0..x1 {
                    let i = (y * w + x) * 4;
                    r += data[i] as f32;
                    g += data[i + 1] as f32;
                    b += data[i + 2] as f32;
                    n += 1.0;
                }
            }
            let (mut r, mut g, mut b) = (r / n, g / n, b / n);
            if mono {
                let l = luma(r, g, b);
                r = l;
                g = l;
                b = l;
            }
            let o = (by * bw + bx) * 3;
            buf[o] = r;
            buf[o + 1] = g;
            buf[o + 2] = b;
        }
    }

    let mut out = vec![0u8; bw * bh * 3];
    let bias255 = bias * 255.0;
    for y in 0..bh {
        let ltr = !serpentine || y % 2 == 0;
        for k in 0..bw {
            let x = if ltr { k } else { bw - 1 - k };
            let o = (y * bw + x) * 3;
            let (r, g, b) = (buf[o] + bias255, buf[o + 1] + bias255, buf[o + 2] + bias255);
            let qc = q.quantize(r, g, b);
            out[o] = qc[0].round().clamp(0.0, 255.0) as u8;
            out[o + 1] = qc[1].round().clamp(0.0, 255.0) as u8;
            out[o + 2] = qc[2].round().clamp(0.0, 255.0) as u8;
            let (er, eg, eb) = ((r - qc[0]) * strength, (g - qc[1]) * strength, (b - qc[2]) * strength);
            for t in kernel {
                let dx = if ltr { t.dx } else { -t.dx };
                let nx = x as i32 + dx;
                let ny = y as i32 + t.dy;
                if nx < 0 || nx >= bw as i32 || ny >= bh as i32 {
                    continue;
                }
                let no = (ny as usize * bw + nx as usize) * 3;
                buf[no] += er * t.w;
                buf[no + 1] += eg * t.w;
                buf[no + 2] += eb * t.w;
            }
        }
    }

    for y in 0..h {
        let by = y / ps;
        for x in 0..w {
            let o = (by * bw + x / ps) * 3;
            let i = (y * w + x) * 4;
            data[i] = out[o];
            data[i + 1] = out[o + 1];
            data[i + 2] = out[o + 2];
        }
    }
}
