// ASCII art by shape. Two passes:
//   pass 0 chooses a character for every cell and writes it to one pixel per cell (r = glyph, g = tone, b = its ink),
//   and below that block, again one pixel per cell, the cell's mean colour;
//   pass 1 draws the characters. The untouched picture is in `msk` in both passes.
// Choosing: the cell is measured on a 3 x 6 grid, and so is every character. After local contrast is raised, the
// character whose 18 values fit best wins: mean ink for tone, correlation for shape. Comparing shapes instead of one
// brightness per cell follows "ASCII characters are not pixels" (Harri, 2026) and "Structure-based ASCII Art" (Xu et al., 2010).
// aux = glyph atlas: one row of (ramp glyphs + 4 edge glyphs "| / - \"), white on black, plus one extra pixel row: from
// texel i*gw on, 7 texels hold the 18 grid values of glyph i, then its mean (as a brightness) and its true coverage.
// p0 cellW px, p1 cellH px, p2 ramp length, p3 colour mode (0 image, 1 two colours, 2 cut out, 3 gradient ink, 4 matrix),
// p4 contrast, p5 brightness, p6 invert, p7 photo behind, p8 edge lines, p9 colour boost, p10 glow, p11 colour wash,
// p12 match shapes, p13 smooth tones, p14 CRT, p15 transparent background, p16 braille, p17 detail.
// c0 ink, c1 background, c2 dark ink

fn I(uv: vec2<f32>) -> vec3<f32> { return textureSampleLevel(msk, smp, uv, 0.0).rgb; }

fn cellColor(id: vec2<f32>, cell: vec2<f32>) -> vec3<f32> {
  var acc = vec3<f32>(0.0);
  for (var j = 0; j < 3; j = j + 1) {
    for (var i = 0; i < 3; i = i + 1) {
      acc = acc + I((id + (vec2<f32>(f32(i), f32(j)) + 0.5) / 3.0) * cell / SZ());
    }
  }
  return acc / 9.0;
}
/** Brightness of a sub-rectangle of a cell (o = top-left, e = size, both in cell units). */
fn subLuma(id: vec2<f32>, cell: vec2<f32>, o: vec2<f32>, e: vec2<f32>) -> f32 {
  var acc = 0.0;
  for (var j = 0; j < 2; j = j + 1) {
    for (var i = 0; i < 2; i = i + 1) {
      acc = acc + luma(I((id + o + (vec2<f32>(f32(i), f32(j)) + 0.5) * 0.5 * e) * cell / SZ()));
    }
  }
  return acc * 0.25;
}
/** Brightness of the area around a cell, near and further out. */
fn around(id: vec2<f32>, cell: vec2<f32>) -> f32 {
  var acc = 0.0;
  for (var k = 0; k < 16; k = k + 1) {
    let a = f32(k) * 0.7853982 + select(0.0, 0.39, k >= 8);
    let r = cell.y * select(1.1, 2.4, k >= 8);
    acc = acc + luma(I(((id + 0.5) * cell + vec2<f32>(cos(a), sin(a)) * r) / SZ()));
  }
  return acc / 16.0;
}
/** Local contrast first (what differs from its surroundings is pushed further), then the contrast and brightness settings. */
fn toneOf(l0: f32, near: f32, flip: bool) -> f32 {
  let l1 = l0 + (l0 - near) * P(17u) * 1.8;
  var l = clamp((l1 - 0.5) * P(4u) + 0.5 + P(5u), 0.0, 1.0);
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
fn flipped() -> bool {
  // dark ink on light paper: dark areas need the dense glyphs
  let f = i32(P(3u) + 0.5) == 1 && luma(u.c[1].rgb) > luma(u.c[0].rgb);
  return f != (P(6u) > 0.5);
}

fn choose(id: vec2<f32>, cell: vec2<f32>) -> vec4<f32> {
  let n = P(2u);
  let ni = i32(n);
  let flip = flipped();
  let near = around(id, cell);
  let dims = vec2<i32>(textureDimensions(aux));
  let gw = dims.x / (ni + 4);
  let row = dims.y - 1;
  // the cell on a 3 x 6 grid
  var t: array<vec3<f32>, 6>;
  var tm = 0.0;
  for (var j = 0; j < 6; j = j + 1) {
    for (var i = 0; i < 3; i = i + 1) {
      let v = toneOf(subLuma(id, cell, vec2<f32>(f32(i) / 3.0, f32(j) / 6.0), vec2<f32>(1.0 / 3.0, 1.0 / 6.0)), near, flip);
      t[j][i] = v;
      tm = tm + v;
    }
  }
  tm = tm / 18.0;
  var tv = 0.0;
  for (var j = 0; j < 6; j = j + 1) { t[j] = t[j] - tm; tv = tv + dot(t[j], t[j]); }
  let sd = sqrt(tv / 18.0);
  // image colours carry fine tone in the ink itself, so only fixed inks need dithering between characters
  let mode = i32(P(3u) + 0.5);
  var want = tm;
  if (P(13u) > 0.5 && mode != 0) { want = clamp(tm + (bayer4(id) - 0.5) * 1.2 / min(n, 16.0) * (1.0 - smoothstep(0.03, 0.12, sd)), 0.0, 1.0); }

  let shape = select(0.0, 0.34 * smoothstep(0.03, 0.2, sd), P(12u) > 0.5);
  var best = 1e9;
  var gi = 0;
  // from the characters of about the right brightness outwards, so most of the rest can be skipped after one look
  let mid = i32(want * (n - 1.0) + 0.5);
  var misses = 0;
  for (var i = 0; i < ni * 2; i = i + 1) {
    let k = select(mid - i / 2, mid + (i + 1) / 2, (i & 1) == 1);
    if (k < 0 || k >= ni) { continue; }
    let x0 = k * gw;
    let info = textureLoad(aux, vec2<i32>(x0 + 6, row), 0);
    let dm = want - info.r;
    var cost = dm * dm;
    if (cost > best) { // the shape can only add to it
      misses = misses + 1;
      if (misses > 10) { break; }
      continue;
    }
    if (shape > 0.0) {
      var cv = 0.0;
      var gv = 0.0;
      for (var j = 0; j < 6; j = j + 1) {
        let g = textureLoad(aux, vec2<i32>(x0 + j, row), 0).rgb - info.b;
        cv = cv + dot(g, t[j]);
        gv = gv + dot(g, g);
      }
      cost = cost + shape * (1.0 - cv / (sqrt(gv * tv) + 0.02));
    }
    if (cost < best) { best = cost; gi = k; }
  }
  if (P(8u) > 0.0) {
    // an outline runs through this cell: draw it as a line
    var gx = 0.0;
    var gy = 0.0;
    for (var j = 0; j < 6; j = j + 1) {
      gx = gx + (t[j].z - t[j].x) / 6.0;
      gy = gy + (t[j].x + t[j].y + t[j].z) * (f32(j) - 2.5) / 26.0;
    }
    if (length(vec2<f32>(gx, gy)) > mix(1.1, 0.16, sqrt(P(8u)))) {
      var a = atan2(gy, gx);
      if (a < 0.0) { a = a + 3.14159265; }
      gi = ni + i32(floor(a / 0.78539816 + 0.5)) % 4;
    }
  }
  return vec4<f32>(f32(gi) / 255.0, tm, textureLoad(aux, vec2<i32>(gi * gw + 6, row), 0).g, 1.0);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let cell = vec2<f32>(P(0u), P(1u));
  let braille = P(16u) > 0.5;
  let rows = ceil(SZ().y / cell.y);
  if (PASS() == 0) {
    let id = floor(in.pos.xy);
    if (id.x * cell.x >= SZ().x || id.y >= rows * 2.0) { return vec4<f32>(0.0); }
    if (id.y >= rows) { return vec4<f32>(cellColor(id - vec2<f32>(0.0, rows), cell), 1.0); }
    if (braille) { return vec4<f32>(0.0); }
    return choose(id, cell);
  }
  let crt = P(14u);
  var uv = in.uv;
  if (crt > 0.0) { uv = barrel(in.uv, crt * 0.35); }
  let outside = uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0;
  let px = clamp(uv, vec2<f32>(0.0), vec2<f32>(0.99999)) * SZ();
  let id = floor(px / cell);
  let loc = fract(px / cell);
  let base = textureSampleLevel(msk, smp, uv, 0.0);
  let col = textureLoad(src, vec2<i32>(id + vec2<f32>(0.0, rows)), 0).rgb;
  let mode = i32(P(3u) + 0.5);
  var tone = 0.0;
  var cover = 0.4;
  var m = 0.0;
  var halo = 0.0;

  if (braille) {
    // a 2 x 4 grid of dots per cell, each dot on where its patch is bright enough
    let sub = vec2<f32>(2.0, 4.0);
    let sid = floor(loc * sub);
    let sl = fract(loc * sub) - 0.5;
    let near = around(id, cell);
    let flip = flipped();
    let lv = toneOf(subLuma(id, cell, sid / sub, 1.0 / sub), near, flip);
    tone = toneOf(luma(col), near, flip);
    let thr = select(0.5, bayer4(id * sub + sid), P(13u) > 0.5);
    let on = select(0.0, 1.0, lv > thr);
    let dotPx = min(cell.x / sub.x, cell.y / sub.y) * 0.5;
    let d = length(sl * vec2<f32>(cell.x / sub.x, cell.y / sub.y)) / dotPx;
    let aa = clamp(0.6 / dotPx, 0.08, 0.5);
    m = on * (1.0 - smoothstep(0.86 - aa, 0.86 + aa, d));
    halo = on * (1.0 - smoothstep(0.5, 1.5, d)) * 0.5;
    cover = max(tone * 0.58, 0.05);
  } else {
    let pickd = textureLoad(src, vec2<i32>(id), 0);
    let gi = floor(pickd.r * 255.0 + 0.5);
    tone = pickd.g;
    cover = max(pickd.b, 0.03);
    let dims = vec2<f32>(textureDimensions(aux));
    let total = P(2u) + 4.0;
    let gh = dims.y - 1.0;
    let inset = 0.5 * total / dims.x;
    let lo = vec2<f32>(inset, 0.5 / dims.y);
    let hi = vec2<f32>(1.0 - inset, (gh - 0.5) / dims.y);
    // the atlas is drawn larger than the cell; four taps per pixel keep small characters crisp
    for (var k = 0; k < 4; k = k + 1) {
      let o = (vec2<f32>(f32(k & 1), f32(k >> 1u)) - 0.5) * 0.5 / cell;
      let q = clamp(vec2<f32>(loc.x + o.x, (loc.y + o.y) * gh / dims.y), lo, hi);
      m = m + A(vec2<f32>((gi + q.x) / total, q.y)).r * 0.25;
    }
    // soft bloom around the strokes: a ring of taps, near and far by turns, inside the same glyph
    if (P(10u) > 0.0) {
      for (var k = 0; k < 8; k = k + 1) {
        let ang = f32(k) * 0.7853982;
        let rad = select(0.11, 0.21, (k & 1) == 1);
        let o = clamp(loc + vec2<f32>(cos(ang) / 0.6, sin(ang)) * rad, vec2<f32>(0.0), vec2<f32>(1.0));
        let q = clamp(vec2<f32>(o.x, o.y * gh / dims.y), lo, hi);
        halo = halo + A(vec2<f32>((gi + q.x) / total, q.y)).r;
      }
      halo = halo / 8.0;
    }
  }

  let vivid = clamp(mix(vec3<f32>(luma(col)), col, P(9u)), vec3<f32>(0.0), vec3<f32>(1.0));
  var ink = vivid;
  var bg = u.c[1].rgb;
  if (mode == 0 && P(13u) > 0.5) {
    // A character covers only part of its cell. Light the ink up so that ink x coverage gives back the picture's
    // own brightness; without this every tone is darkened twice and the detail sinks.
    let want = pow(select(tone, 1.0 - tone, P(6u) > 0.5), 2.2);
    let lit = pow(clamp(want / cover, 0.0, 1.0), 1.0 / 2.2);
    let hue = vivid / max(max(vivid.r, max(vivid.g, vivid.b)), 0.02);
    ink = clamp(hue * lit * mix(1.0, 1.0 / max(luma(hue), 0.35), 0.45), vec3<f32>(0.0), vec3<f32>(1.0));
  }
  if (mode == 1) { ink = u.c[0].rgb; }
  if (mode == 3) { ink = mix(u.c[2].rgb, u.c[0].rgb, smoothstep(0.05, 0.95, tone)); }
  if (mode == 4) {
    // falling green streams: each column has a bright head and a fading tail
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
  if (mode != 2 && mode != 4) { bg = mix(bg, vivid, P(11u) * select(0.18, 0.55, mode == 0)); }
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
