/// One tap of an error-diffusion kernel: neighbour offset and weight.
#[derive(Clone, Copy)]
pub struct Tap {
    pub dx: i32,
    pub dy: i32,
    pub w: f32,
}

pub const FLOYD_STEINBERG: [Tap; 4] = [
    Tap { dx: 1, dy: 0, w: 7.0 / 16.0 },
    Tap { dx: -1, dy: 1, w: 3.0 / 16.0 },
    Tap { dx: 0, dy: 1, w: 5.0 / 16.0 },
    Tap { dx: 1, dy: 1, w: 1.0 / 16.0 },
];

/// Atkinson diffuses only 6/8 of the error, which keeps highlights and shadows crisp.
pub const ATKINSON: [Tap; 6] = [
    Tap { dx: 1, dy: 0, w: 0.125 },
    Tap { dx: 2, dy: 0, w: 0.125 },
    Tap { dx: -1, dy: 1, w: 0.125 },
    Tap { dx: 0, dy: 1, w: 0.125 },
    Tap { dx: 1, dy: 1, w: 0.125 },
    Tap { dx: 0, dy: 2, w: 0.125 },
];
