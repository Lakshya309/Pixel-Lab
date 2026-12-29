use crate::color::{hue_sat, luma};

#[derive(Clone, Copy)]
pub enum SortKey {
    Luma,
    Hue,
    Red,
    Sat,
}

impl SortKey {
    pub fn parse(s: &str) -> Self {
        match s {
            "hue" => SortKey::Hue,
            "red" => SortKey::Red,
            "sat" => SortKey::Sat,
            _ => SortKey::Luma,
        }
    }
    #[inline]
    fn value(self, r: f32, g: f32, b: f32) -> f32 {
        match self {
            SortKey::Luma => luma(r, g, b) / 255.0,
            SortKey::Red => r / 255.0,
            SortKey::Hue => hue_sat(r, g, b).0,
            SortKey::Sat => hue_sat(r, g, b).1,
        }
    }
}

/// Deterministic integer hash, identical to the JS mirror in src/cpu/algorithms.js.
#[inline]
fn hash32(n: u32) -> f32 {
    let mut n = (n ^ (n >> 16)).wrapping_mul(0x45d9f3b);
    n = (n ^ (n >> 16)).wrapping_mul(0x45d9f3b);
    ((n ^ (n >> 16)) as f64 / 4294967296.0) as f32
}

/// Sort runs of pixels whose brightness lies in [lo, hi] along rows (or columns when `vertical`).
#[allow(clippy::too_many_arguments)]
pub fn pixel_sort(
    data: &mut [u8], w: usize, h: usize, lo: f32, hi: f32, vertical: bool, key: SortKey, reverse: bool, intensity: f32, seed: u32,
) {
    let (lines, len, stride) = if vertical { (w, h, w) } else { (h, w, 1) };
    let mut lum = vec![0f32; len];
    let mut run: Vec<[u8; 4]> = Vec::with_capacity(len);
    let mut keys: Vec<u64> = Vec::with_capacity(len);
    for line in 0..lines {
        if hash32((line as u32).wrapping_mul(7919).wrapping_add(seed.wrapping_mul(104729))) > intensity {
            continue;
        }
        let base = if vertical { line } else { line * w };
        let idx = |i: usize| (base + i * stride) * 4;
        for i in 0..len {
            let o = idx(i);
            lum[i] = luma(data[o] as f32, data[o + 1] as f32, data[o + 2] as f32) / 255.0;
        }
        let mut i = 0;
        while i < len {
            while i < len && (lum[i] < lo || lum[i] > hi) {
                i += 1;
            }
            let start = i;
            while i < len && lum[i] >= lo && lum[i] <= hi {
                i += 1;
            }
            let n = i - start;
            if n < 2 {
                continue;
            }
            run.clear();
            keys.clear();
            for k in 0..n {
                let o = idx(start + k);
                run.push([data[o], data[o + 1], data[o + 2], data[o + 3]]);
                let kv = (key.value(data[o] as f32, data[o + 1] as f32, data[o + 2] as f32) * 65535.0) as u64;
                keys.push((kv << 32) | k as u64);
            }
            keys.sort_unstable();
            for k in 0..n {
                let src = (keys[if reverse { n - 1 - k } else { k }] & 0xFFFF_FFFF) as usize;
                let o = idx(start + k);
                data[o..o + 4].copy_from_slice(&run[src]);
            }
        }
    }
}
