// Parallel dithers. modes: 0 bayer, 1 random, 2 blue-noise style (interleaved gradient), 3 pixel (bayer)
// p: 0 bias, 1 matrix size (2/4/8), 2 intensity, 3 pixelSize, 4 levels n, 5 mono,
//    6 kind (0 palette list, 1 gray levels, 2 rgb levels), 7 palette count, 8 spread
// c0.. = palette colours
fn bayerV(x0: u32, y0: u32, bits: u32) -> f32 {
  var v = 0u;
  for (var i = 0u; i < bits; i = i + 1u) {
    let xb = (x0 >> i) & 1u;
    let yb = (y0 >> i) & 1u;
    v = (v << 2u) | (((xb ^ yb) << 1u) | yb);
  }
  let n = f32(1u << (2u * bits));
  return (f32(v) + 0.5) / n - 0.5;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let pos = in.uv * sz;
  let pix = max(floor(P(3u) + 0.5), 1.0);
  let cellI = floor(pos / pix);
  let suv = (cellI + 0.5) * pix / sz;
  let sc = S(suv);
  var c = sc.rgb;
  if (P(5u) > 0.5) { c = vec3<f32>(luma(c)); }
  let m = MODE();
  var t = 0.0;
  if (m == 0 || m == 3) {
    let msz = max(P(1u), 2.0);
    var bits = 1u;
    if (msz > 3.0) { bits = 2u; }
    if (msz > 6.0) { bits = 3u; }
    let ci = vec2<u32>(u32(max(cellI.x, 0.0)), u32(max(cellI.y, 0.0)));
    t = bayerV(ci.x, ci.y, bits);
  } else if (m == 1) {
    t = hash21(cellI + SEED() * 17.13) - 0.5;
  } else {
    let g = cellI + vec2<f32>(SEED() * 3.7, SEED() * 1.3);
    t = fract(52.9829189 * fract(dot(g, vec2<f32>(0.06711056, 0.00583715)))) - 0.5;
  }
  let off = t * P(2u) * P(8u) + P(0u);
  let kind = i32(P(6u) + 0.5);
  var outc = c;
  if (kind == 1) {
    let n = max(P(4u), 2.0);
    let g = luma(c) + off;
    let q = floor(clamp(g, 0.0, 1.0) * (n - 1.0) + 0.5) / (n - 1.0);
    outc = vec3<f32>(q);
  } else if (kind == 2) {
    let n = max(P(4u), 2.0);
    outc = floor(clamp(c + vec3<f32>(off), vec3<f32>(0.0), vec3<f32>(1.0)) * (n - 1.0) + 0.5) / (n - 1.0);
  } else {
    let cnt = i32(P(7u) + 0.5);
    let tgt = c + vec3<f32>(off);
    var best = 1e9;
    var pick = u.c[0].rgb;
    for (var i = 0; i < cnt; i = i + 1) {
      let pc = u.c[i].rgb;
      let d = dot(tgt - pc, tgt - pc);
      if (d < best) { best = d; pick = pc; }
    }
    outc = pick;
  }
  return vec4<f32>(outc, sc.a);
}
