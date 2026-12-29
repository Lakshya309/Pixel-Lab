// ASCII art. aux = glyph atlas: one row of (ramp glyphs + 4 edge glyphs "| / - \"), white on black, plus one extra
// pixel row: for glyph i, texel (i*gw) holds the ink of its top-left, top-right, bottom-left quarters and texel
// (i*gw + 1) the bottom-right quarter and the mean.
// p0 cellW px, p1 cellH px, p2 ramp length, p3 colour mode (0 image, 1 two colours, 2 cut out, 3 gradient ink, 4 matrix),
// p4 contrast, p5 brightness, p6 invert, p7 photo behind, p8 edge lines, p9 colour boost, p10 glow, p11 colour wash,
// p12 match shapes, p13 smooth tones, p14 CRT, p15 transparent background, p16 braille.   c0 ink, c1 background, c2 dark ink

fn cellColor(id: vec2<f32>, cell: vec2<f32>) -> vec3<f32> {
  var acc = vec3<f32>(0.0);
  for (var j = 0; j < 3; j = j + 1) {
    for (var i = 0; i < 3; i = i + 1) {
      let o = (vec2<f32>(f32(i), f32(j)) + 0.5) / 3.0;
      acc = acc + S((id + o) * cell / SZ()).rgb;
    }
  }
  return acc / 9.0;
}
/** Mean colour of a sub-rectangle of a cell (o = top-left, e = size, both in cell units). */
fn subColor(id: vec2<f32>, cell: vec2<f32>, o: vec2<f32>, e: vec2<f32>) -> vec3<f32> {
  var acc = vec3<f32>(0.0);
  for (var j = 0; j < 2; j = j + 1) {
    for (var i = 0; i < 2; i = i + 1) {
      let p = o + (vec2<f32>(f32(i), f32(j)) + 0.5) * 0.5 * e;
      acc = acc + S((id + p) * cell / SZ()).rgb;
    }
  }
  return acc * 0.25;
}
fn toneOf(c: vec3<f32>, flip: bool) -> f32 {
  var l = clamp((luma(c) - 0.5) * P(4u) + 0.5 + P(5u), 0.0, 1.0);
  if (flip) { l = 1.0 - l; }
  return l;
}
fn bayer4(p: vec2<f32>) -> f32 {
  let x = u32(p.x) % 4u;
  let y = u32(p.y) % 4u;
  var m = array<f32, 16>(0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (m[y * 4u + x] + 0.5) / 16.0;
}
fn barrel(uv: vec2<f32>, k: f32) -> vec2<f32> {
  let q = uv - 0.5;
  return 0.5 + q * (1.0 + k * dot(q, q) * 0.9);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let crt = P(14u);
  var uv = in.uv;
  if (crt > 0.0) { uv = barrel(in.uv, crt * 0.35); }
  let outside = uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0;
  let cell = vec2<f32>(P(0u), P(1u));
  let px = uv * SZ();
  let id = floor(px / cell);
  let loc = fract(px / cell);
  let base = S(uv);
  let col = cellColor(id, cell);
  let mode = i32(P(3u) + 0.5);
  let n = P(2u);
  // dark ink on light paper: dark areas need the dense glyphs
  var flip = mode == 1 && luma(u.c[1].rgb) > luma(u.c[0].rgb);
  if (P(6u) > 0.5) { flip = !flip; }
  let dith = select(0.0, bayer4(id) - 0.5, P(13u) > 0.5);

  var l = toneOf(col, flip);
  var m = 0.0;
  var halo = 0.0;

  if (P(16u) > 0.5) {
    // braille: a 2 x 4 grid of dots per cell, each dot on where its patch is bright enough
    let sub = vec2<f32>(2.0, 4.0);
    let sid = floor(loc * sub);
    let sl = fract(loc * sub) - 0.5;
    let pc = subColor(id, cell, sid / sub, 1.0 / sub);
    let lv = toneOf(pc, flip);
    let thr = select(0.5, bayer4(id * sub + sid), P(13u) > 0.5);
    let on = select(0.0, 1.0, lv > thr);
    let d = length(sl * vec2<f32>(cell.x / sub.x, cell.y / sub.y)) / (min(cell.x / sub.x, cell.y / sub.y) * 0.5);
    m = on * (1.0 - smoothstep(0.62, 0.82, d));
    halo = on * (1.0 - smoothstep(0.5, 1.5, d)) * 0.5;
  } else {
    var gi = floor(clamp(l + dith / n, 0.0, 1.0) * (n - 0.001));
    let dims = vec2<f32>(textureDimensions(aux));
    let total = n + 4.0;
    let gw = dims.x / total;
    let gh = dims.y - 1.0;
    if (P(12u) > 0.5) {
      // pick the glyph whose four quarters best match the four quarters of this cell
      let t0 = toneOf(subColor(id, cell, vec2<f32>(0.0, 0.0), vec2<f32>(0.5)), flip) + dith * 0.0;
      let t1 = toneOf(subColor(id, cell, vec2<f32>(0.5, 0.0), vec2<f32>(0.5)), flip) + dith * 0.0;
      let t2 = toneOf(subColor(id, cell, vec2<f32>(0.0, 0.5), vec2<f32>(0.5)), flip) + dith * 0.0;
      let t3 = toneOf(subColor(id, cell, vec2<f32>(0.5, 0.5), vec2<f32>(0.5)), flip) + dith * 0.0;
      let tm = (t0 + t1 + t2 + t3) * 0.25 + dith / n;
      let spread = max(max(t0, t1), max(t2, t3)) - min(min(t0, t1), min(t2, t3));
      let sw = 1.6 * smoothstep(0.08, 0.3, spread);
      var best = 1e9;
      let ni = i32(n);
      for (var k = 0; k < ni; k = k + 1) {
        let x0 = i32(f32(k) * gw);
        let a = textureLoad(aux, vec2<i32>(x0, i32(gh)), 0);
        let b = textureLoad(aux, vec2<i32>(x0 + 1, i32(gh)), 0);
        // brightness first; the shape only counts where the cell has an edge or detail
        let pm = (a.r + a.g + a.b + b.r) * 0.25;
        let d0 = (t0 - tm) - (a.r - pm); let d1 = (t1 - tm) - (a.g - pm);
        let d2 = (t2 - tm) - (a.b - pm); let d3 = (t3 - tm) - (b.r - pm);
        let dm = tm - b.g;
        let dist = 4.0 * dm * dm + sw * (d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3);
        if (dist < best) { best = dist; gi = f32(k); }
      }
    }
    if (P(8u) > 0.0) {
      let tl = luma(cellColor(id + vec2<f32>(-1.0, -1.0), cell));
      let t = luma(cellColor(id + vec2<f32>(0.0, -1.0), cell));
      let tr = luma(cellColor(id + vec2<f32>(1.0, -1.0), cell));
      let le = luma(cellColor(id + vec2<f32>(-1.0, 0.0), cell));
      let ri = luma(cellColor(id + vec2<f32>(1.0, 0.0), cell));
      let bl = luma(cellColor(id + vec2<f32>(-1.0, 1.0), cell));
      let bo = luma(cellColor(id + vec2<f32>(0.0, 1.0), cell));
      let br = luma(cellColor(id + vec2<f32>(1.0, 1.0), cell));
      let gx = tr + 2.0 * ri + br - tl - 2.0 * le - bl;
      let gy = bl + 2.0 * bo + br - tl - 2.0 * t - tr;
      if (length(vec2<f32>(gx, gy)) > mix(2.2, 0.35, P(8u))) {
        var a = atan2(gy, gx);
        if (a < 0.0) { a = a + 3.14159265; }
        gi = n + f32(i32(floor(a / 0.78539816 + 0.5)) % 4);
      }
    }
    let inset = 0.5 / cell.x;
    let ymax = (gh - 0.5) / dims.y;
    let gy0 = gh / dims.y;
    m = A(vec2<f32>((gi + clamp(loc.x, inset, 1.0 - inset)) / total, min(loc.y * gy0, ymax))).r;
    // soft bloom around the strokes: two rings of taps inside the same glyph
    if (P(10u) > 0.0) {
      for (var k = 0; k < 16; k = k + 1) {
        let ang = f32(k) * 0.7853982;
        let rad = select(0.1, 0.22, k >= 8);
        let o = clamp(loc + vec2<f32>(cos(ang) / 0.6, sin(ang)) * rad, vec2<f32>(inset, 0.0), vec2<f32>(1.0 - inset, 1.0));
        halo = halo + A(vec2<f32>((gi + o.x) / total, min(o.y * gy0, ymax))).r;
      }
      halo = halo / 16.0;
    }
  }

  let vivid = clamp(mix(vec3<f32>(luma(col)), col, P(9u)), vec3<f32>(0.0), vec3<f32>(1.0));
  var ink = vivid;
  var bg = u.c[1].rgb;
  if (mode == 1) { ink = u.c[0].rgb; }
  if (mode == 3) { ink = mix(u.c[2].rgb, u.c[0].rgb, smoothstep(0.05, 0.95, toneOf(col, false))); }
  if (mode == 4) {
    // falling green streams: each column has a bright head and a fading tail
    let rows = SZ().y / cell.y;
    let speed = 0.35 + hash11(id.x * 3.7) * 0.9;
    let head = fract(hash11(id.x + 11.0) + SEED() * 0.013) * rows * 1.6;
    let tail = (head - id.y) / (rows * 0.55 * speed);
    let trail = select(0.12, pow(clamp(1.0 - tail, 0.0, 1.0), 1.6), tail >= 0.0);
    let isHead = select(0.0, 1.0, tail >= 0.0 && tail < 0.03);
    ink = mix(vec3<f32>(0.0, 0.25, 0.08), vec3<f32>(0.25, 1.0, 0.45), trail) * (0.45 + 0.75 * luma(col));
    ink = mix(ink, vec3<f32>(0.85, 1.0, 0.9), isHead);
    bg = vec3<f32>(0.0, 0.02, 0.01);
  }
  if (mode == 2) { ink = u.c[1].rgb; bg = vivid; }
  if (mode != 2 && mode != 4) { bg = mix(bg, vivid, P(11u) * 0.55); }
  bg = mix(bg, base.rgb, P(7u));
  var c = mix(bg, ink, m);
  let glowC = clamp(ink * halo * P(10u) * 1.8, vec3<f32>(0.0), vec3<f32>(1.0));
  c = 1.0 - (1.0 - c) * (1.0 - glowC);
  var alpha = base.a;
  if (P(15u) > 0.5 && mode != 2) {
    // only the characters (and their glow) stay; the background becomes see-through
    alpha = clamp(max(m, luma(glowC) * 1.5), 0.0, 1.0) * base.a;
    c = 1.0 - (1.0 - ink) * (1.0 - glowC);
  }
  if (crt > 0.0) {
    let sp = in.uv * SZ();
    let scan = 0.5 + 0.5 * sin(sp.y * 3.14159 * 0.75);
    c = c * (1.0 - crt * 0.35 * (1.0 - scan));
    let k = i32(sp.x) % 3;
    var mask = vec3<f32>(1.0, 0.7, 0.7);
    if (k == 1) { mask = vec3<f32>(0.7, 1.0, 0.7); }
    if (k == 2) { mask = vec3<f32>(0.7, 0.7, 1.0); }
    c = c * mix(vec3<f32>(1.0), mask * 1.15, crt * 0.45);
    let q = in.uv - 0.5;
    c = c * (1.0 - crt * 0.9 * dot(q, q));
    if (outside) { c = vec3<f32>(0.0); alpha = select(1.0, 0.0, P(15u) > 0.5); }
  }
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), alpha);
}
