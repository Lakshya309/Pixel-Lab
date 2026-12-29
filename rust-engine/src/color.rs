#[inline]
pub fn luma(r: f32, g: f32, b: f32) -> f32 {
    0.299 * r + 0.587 * g + 0.114 * b
}

/// Hue 0..1, saturation 0..1 from 0..255 channels.
#[inline]
pub fn hue_sat(r: f32, g: f32, b: f32) -> (f32, f32) {
    let mx = r.max(g).max(b);
    let mn = r.min(g).min(b);
    let d = mx - mn;
    let sat = if mx == 0.0 { 0.0 } else { d / mx };
    if d == 0.0 {
        return (0.0, sat);
    }
    let h = if mx == r { ((g - b) / d + 6.0) % 6.0 } else if mx == g { (b - r) / d + 2.0 } else { (r - g) / d + 4.0 };
    (h / 6.0, sat)
}
