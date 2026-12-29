use crate::color::luma;

/// Nearest-colour quantiser. All values are in 0..255 space.
pub enum Quantizer {
    List(Vec<[f32; 3]>),
    Gray(u32),
    Rgb(u32),
}

impl Quantizer {
    pub fn new(kind: u32, levels: u32, flat: &[f32]) -> Result<Self, String> {
        match kind {
            1 => Ok(Quantizer::Gray(levels.max(2))),
            2 => Ok(Quantizer::Rgb(levels.max(2))),
            _ => {
                if flat.len() < 3 || flat.len() % 3 != 0 {
                    return Err("palette must contain at least one rgb triple".into());
                }
                Ok(Quantizer::List(flat.chunks_exact(3).map(|c| [c[0] * 255.0, c[1] * 255.0, c[2] * 255.0]).collect()))
            }
        }
    }

    #[inline]
    pub fn quantize(&self, r: f32, g: f32, b: f32) -> [f32; 3] {
        match self {
            Quantizer::Gray(n) => {
                let n = *n as f32;
                let y = (luma(r, g, b) / 255.0).clamp(0.0, 1.0);
                let q = (y * (n - 1.0)).round() / (n - 1.0) * 255.0;
                [q, q, q]
            }
            Quantizer::Rgb(n) => {
                let n = *n as f32;
                let f = |x: f32| ((x / 255.0).clamp(0.0, 1.0) * (n - 1.0)).round() / (n - 1.0) * 255.0;
                [f(r), f(g), f(b)]
            }
            Quantizer::List(cols) => {
                let mut best = f32::INFINITY;
                let mut pick = cols[0];
                for c in cols {
                    let d = (r - c[0]).powi(2) + (g - c[1]).powi(2) + (b - c[2]).powi(2);
                    if d < best {
                        best = d;
                        pick = *c;
                    }
                }
                pick
            }
        }
    }
}
