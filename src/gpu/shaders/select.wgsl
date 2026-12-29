// mode 0: Color Range (Photoshop-style). MODE 2 = the selection as alpha only (used for clipping).
//   p0 select: 0 sampled colours, 1 reds, 2 yellows, 3 greens, 4 cyans, 5 blues, 6 magentas,
//              7 highlights, 8 midtones, 9 shadows, 10 skin tones
//   p1 fuzziness 0..200   p2 invert   p3 output   p4 added colours (<= 8)   p5 subtracted colours (<= 4)
//   p6 localized clusters   p7 range (fraction of the longer side)   p8..p23 sample positions (uv pairs)
//   c0..c7 added colours, c8..c11 subtracted colours, c12 fill colour
//   output: 0 selection only (image unchanged), 1 delete outside, 2 fill, 3 colour splash,
//           11 grayscale preview, 12 black matte, 13 white matte, 14 quick mask
// mode 1: Invert. p0 channel (0 all, 1 lightness only, 2 red, 3 green, 4 blue), p1 amount.

fn toLab(c: vec3<f32>) -> vec3<f32> {
  let l = select(pow((c + 0.055) / 1.055, vec3<f32>(2.4)), c / 12.92, c <= vec3<f32>(0.04045));
  let xyz = vec3<f32>(
    dot(l, vec3<f32>(0.4124, 0.3576, 0.1805)) / 0.95047,
    dot(l, vec3<f32>(0.2126, 0.7152, 0.0722)),
    dot(l, vec3<f32>(0.0193, 0.1192, 0.9505)) / 1.08883);
  let f = select(pow(xyz, vec3<f32>(1.0 / 3.0)), xyz * 7.787 + 16.0 / 116.0, xyz <= vec3<f32>(0.008856));
  return vec3<f32>(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}

fn hsv(c: vec3<f32>) -> vec3<f32> {
  let mx = max(c.r, max(c.g, c.b));
  let mn = min(c.r, min(c.g, c.b));
  let d = mx - mn;
  var h = 0.0;
  if (d > 1e-5) {
    if (mx == c.r) { h = (c.g - c.b) / d; }
    else if (mx == c.g) { h = (c.b - c.r) / d + 2.0; }
    else { h = (c.r - c.g) / d + 4.0; }
  }
  return vec3<f32>(fract(h / 6.0 + 1.0) * 360.0, select(0.0, d / mx, mx > 0.0), mx);
}

// closeness of a colour to a sample: 1 at the sample, falling to 0 at the fuzziness radius (Delta E)
fn near(lab: vec3<f32>, sample: vec3<f32>, f: f32) -> f32 {
  let t = clamp(1.0 - length(lab - toLab(sample)) / (f * 0.5 + 0.75), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

fn hueBand(c: vec3<f32>, centre: f32) -> f32 {
  let h = hsv(c);
  let d = abs(fract((h.x - centre) / 360.0 + 0.5) - 0.5) * 360.0;
  return (1.0 - smoothstep(20.0, 45.0, d)) * smoothstep(0.06, 0.25, h.y) * smoothstep(0.04, 0.18, h.z);
}

fn weight(c: vec3<f32>, uv: vec2<f32>) -> f32 {
  let kind = i32(P(0u) + 0.5);
  let f = P(1u);
  let lum = luma(c);
  if (kind >= 1 && kind <= 6) { return hueBand(c, f32(kind - 1) * 60.0); }
  let soft = f / 200.0 * 0.25 + 0.02;
  if (kind == 7) { return smoothstep(0.75 - soft, 0.75 + soft * 0.5, lum); }
  if (kind == 8) { return 1.0 - smoothstep(0.2, 0.2 + soft * 1.5, abs(lum - 0.5)); }
  if (kind == 9) { return 1.0 - smoothstep(0.25 - soft * 0.5, 0.25 + soft, lum); }
  if (kind == 10) {
    let h = hsv(c);
    let hd = abs(fract((h.x - 25.0) / 360.0 + 0.5) - 0.5) * 360.0;
    return (1.0 - smoothstep(14.0 + f * 0.05, 30.0 + f * 0.1, hd)) * smoothstep(0.1, 0.2, h.y) * (1.0 - smoothstep(0.62, 0.8, h.y)) * smoothstep(0.2, 0.35, h.z);
  }
  // sampled colours (+ localized colour clusters)
  let lab = toLab(c);
  let aspect = SZ() / max(SZ().x, SZ().y);
  let local = P(6u) > 0.5;
  let n = i32(P(4u) + 0.5);
  var w = select(0.0, 1.0, n == 0); // nothing picked yet: everything, so Alt-click can remove colours
  for (var i = 0; i < n; i = i + 1) {
    var k = near(lab, u.c[i].rgb, f);
    if (local) {
      let pos = vec2<f32>(P(8u + u32(i) * 2u), P(9u + u32(i) * 2u));
      k = k * clamp(1.0 - length((uv - pos) * aspect) / max(P(7u), 0.01), 0.0, 1.0);
    }
    w = max(w, k);
  }
  let m = i32(P(5u) + 0.5);
  for (var j = 0; j < m; j = j + 1) { w = w * (1.0 - near(lab, u.c[8 + j].rgb, f)); }
  return w;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let b = S(in.uv);
  if (MODE() == 1) {
    let ch = i32(P(0u) + 0.5);
    var c = 1.0 - b.rgb;
    if (ch == 1) { c = clamp(b.rgb + vec3<f32>(1.0 - 2.0 * luma(b.rgb)), vec3<f32>(0.0), vec3<f32>(1.0)); }
    if (ch == 2) { c = vec3<f32>(1.0 - b.r, b.g, b.b); }
    if (ch == 3) { c = vec3<f32>(b.r, 1.0 - b.g, b.b); }
    if (ch == 4) { c = vec3<f32>(b.r, b.g, 1.0 - b.b); }
    return vec4<f32>(mix(b.rgb, c, P(1u)), b.a);
  }
  var w = weight(b.rgb, in.uv);
  if (P(2u) > 0.5) { w = 1.0 - w; }
  w = w * step(0.0001, b.a); // nothing is selected where there are no pixels
  if (MODE() == 2) { return vec4<f32>(0.0, 0.0, 0.0, w); }
  let out = i32(P(3u) + 0.5);
  if (out == 1) { return vec4<f32>(b.rgb, b.a * w); }
  if (out == 2) { return vec4<f32>(mix(b.rgb, u.c[12].rgb, w), b.a); }
  if (out == 3) { return vec4<f32>(mix(vec3<f32>(luma(b.rgb)), b.rgb, w), b.a); }
  if (out == 11) { return vec4<f32>(vec3<f32>(w), 1.0); }
  if (out == 12) { return vec4<f32>(b.rgb * w * b.a, 1.0); }
  if (out == 13) { return vec4<f32>(mix(vec3<f32>(1.0), b.rgb, w * b.a), 1.0); }
  if (out == 14) { return vec4<f32>(mix(mix(b.rgb, vec3<f32>(1.0, 0.0, 0.0), 0.5), b.rgb, w), max(b.a, 1.0 - w)); }
  return b;
}
