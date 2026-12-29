// CMYK halftone with independent screen angles and ink colours.
// p: 0 size, 1 spacing, 2 angC, 3 angM, 4 angY, 5 angK, 6 contrast, 7 brightness, 8 density
// c0..c3 = ink C M Y K, c4 = paper
fn blur5(uv: vec2<f32>, r: vec2<f32>) -> vec3<f32> {
  return (S(uv).rgb * 2.0 + S(uv + vec2<f32>(r.x, 0.0)).rgb + S(uv - vec2<f32>(r.x, 0.0)).rgb
        + S(uv + vec2<f32>(0.0, r.y)).rgb + S(uv - vec2<f32>(0.0, r.y)).rgb) / 6.0;
}
fn toCMYK(c: vec3<f32>) -> vec4<f32> {
  let k = 1.0 - max(c.r, max(c.g, c.b));
  let d = max(1.0 - k, 1e-4);
  return vec4<f32>((1.0 - c.r - k) / d, (1.0 - c.g - k) / d, (1.0 - c.b - k) / d, k);
}
fn chan(pos: vec2<f32>, sz: vec2<f32>, angDeg: f32, idx: i32) -> f32 {
  let cell = max(P(1u), 2.0);
  let mid = sz * 0.5;
  let R = rot(radians(angDeg));
  let Rt = transpose(R);
  let q = R * (pos - mid);
  let cc = (floor(q / cell) + 0.5) * cell;
  let cpos = Rt * cc + mid;
  let col = blur5(cpos / sz, vec2<f32>(cell * 0.5) / sz);
  var v = toCMYK(col);
  var tone = v.x;
  if (idx == 1) { tone = v.y; }
  if (idx == 2) { tone = v.z; }
  if (idx == 3) { tone = v.w; }
  tone = clamp((tone - 0.5) * P(6u) + 0.5 + P(7u), 0.0, 1.0);
  let r = 0.5 * P(0u) * sqrt(tone) * P(8u);
  return clamp(r - length(q - cc) + 0.5, 0.0, 1.0);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let pos = in.uv * sz;
  let a = S(in.uv).a;
  var col = u.c[4].rgb;
  col = col * mix(vec3<f32>(1.0), u.c[0].rgb, chan(pos, sz, P(2u), 0));
  col = col * mix(vec3<f32>(1.0), u.c[1].rgb, chan(pos, sz, P(3u), 1));
  col = col * mix(vec3<f32>(1.0), u.c[2].rgb, chan(pos, sz, P(4u), 2));
  col = col * mix(vec3<f32>(1.0), u.c[3].rgb, chan(pos, sz, P(5u), 3));
  return vec4<f32>(col, a);
}
