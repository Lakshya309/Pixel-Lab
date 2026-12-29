use super::error_diffuse;
use crate::palette::Quantizer;
use crate::processing::kernels::ATKINSON;

#[allow(clippy::too_many_arguments)]
pub fn atkinson(data: &mut [u8], w: usize, h: usize, ps: usize, q: &Quantizer, bias: f32, strength: f32, mono: bool) {
    error_diffuse(data, w, h, ps, q, &ATKINSON, bias, strength, mono, true);
}
