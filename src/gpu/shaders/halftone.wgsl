// Halftone family. modes: 0 classic, 1 circular, 2 line, 3 newspaper, 4 wave
// p: 0 size, 1 spacing, 2 angle(deg), 3 contrast, 4 brightness, 5 density,
//    6 patternScale, 7 invert, 8 colorMode (0 ink on paper, 1 colour dots, 2 ink over image), 9 waveAmp, 10 detail
// Detail: the tone that sizes a dot is read partly at the pixel itself instead of only at the dot's centre, so an edge in
// the picture cuts through the dots and stays sharp (what a print shop's screen does).
// c0 = ink, c1 = paper
fn blur5(uv: vec2<f32>, r: vec2<f32>) -> vec3<f32> {
  return (S(uv).rgb * 2.0 + S(uv + vec2<f32>(r.x, 0.0)).rgb + S(uv - vec2<f32>(r.x, 0.0)).rgb
        + S(uv + vec2<f32>(0.0, r.y)).rgb + S(uv - vec2<f32>(0.0, r.y)).rgb) / 6.0;
}
fn toneOf(col: vec3<f32>) -> f32 {
  var t = clamp((luma(col) - 0.5) * P(3u) + 0.5 + P(4u), 0.0, 1.0);
  if (P(7u) > 0.5) { return t; }
  return 1.0 - t;
}

/** Dot radius for a tone, area-true, growing past the cell's corners so full ink prints solid. */
fn dotR(size: f32, t: f32) -> f32 { return size * sqrt(t) * mix(0.565, 0.72, smoothstep(0.55, 1.0, t)); }
/** Tone of the dot at `c`, pulled towards the picture right here. */
fn cut(c: vec3<f32>, here: f32) -> f32 { return mix(toneOf(c), here, P(10u)); }

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let pos = in.uv * sz;
  let m = MODE();
  let ps = max(P(6u), 0.1);
  var cell = max(P(1u), 2.0);
  var size = P(0u);
  if (m != 4) { cell = max(P(1u) * ps, 2.0); size = P(0u) * ps; }
  let dens = P(5u);
  let ang = radians(P(2u));
  let mid = sz * 0.5;
  let R = rot(ang);
  let Rt = transpose(R);
  let orig = S(in.uv);
  var cov = 0.0;
  let here = toneOf(blur5(in.uv, vec2<f32>(0.75) / sz));
  var dotCol = orig.rgb;
  let br = vec2<f32>(cell * 0.5) / sz;

  if (m == 0 || m == 3) {
    let q = R * (pos - mid);
    let ci = floor(q / cell);
    let cc = (ci + 0.5) * cell;
    let cpos = Rt * cc + mid;
    let col = blur5(cpos / sz, br);
    let t = cut(col, here);
    var r = dotR(size, t) * dens;
    if (m == 3) { r = r * (0.82 + 0.36 * vnoise(pos * 0.45 + SEED())); }
    let d = length(q - cc);
    cov = clamp(r - d + 0.5, 0.0, 1.0);
    dotCol = col;
  } else if (m == 1) {
    let v = pos - mid;
    let rr = length(v);
    let ring = floor(rr / cell);
    let rc = (ring + 0.5) * cell;
    let n = max(floor(6.2831853 * rc / cell), 1.0);
    let th = atan2(v.y, v.x);
    let ai = floor((th / 6.2831853 + 0.5) * n);
    let ca = (ai + 0.5) / n * 6.2831853 - 3.1415927;
    let cc = mid + rc * vec2<f32>(cos(ca), sin(ca));
    let col = blur5(cc / sz, br);
    let t = cut(col, here);
    let r = dotR(size, t) * dens;
    cov = clamp(r - length(pos - cc) + 0.5, 0.0, 1.0);
    dotCol = col;
  } else {
    var q = R * (pos - mid);
    if (m == 4) {
      let wl = max(cell * 6.0 * ps, 4.0);
      q.y = q.y + cell * P(9u) * sin(q.x / wl * 6.2831853);
    }
    let li = floor(q.y / cell);
    let cy = (li + 0.5) * cell;
    var sp = vec2<f32>(q.x, cy);
    if (m == 4) { sp.y = cy - cell * P(9u) * sin(q.x / max(cell * 6.0 * ps, 4.0) * 6.2831853); }
    let cpos = Rt * sp + mid;
    let col = blur5(cpos / sz, br);
    let t = cut(col, here);
    let th = size * t * dens;
    cov = clamp(th * 0.5 - abs(q.y - cy) + 0.5, 0.0, 1.0);
    dotCol = col;
  }

  let ink = u.c[0].rgb;
  let paper = u.c[1].rgb;
  let cm = i32(P(8u) + 0.5);
  var outc = mix(paper, ink, cov);
  if (cm == 1) { outc = mix(paper, dotCol, cov); }
  if (cm == 2) { outc = mix(orig.rgb, ink, cov); }
  return vec4<f32>(outc, orig.a);
}
