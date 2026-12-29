// Colour grading, one formula shared by colour wheels, split toning and film looks.
// p0..2 lift rgb, p3..5 gamma rgb, p6..8 gain rgb, p9 saturation, p10 contrast, p11 pivot, p12 fade (matte blacks),
// p13 amount (mix with the original), p14 highlight roll-off, p15 shadow saturation, p16 keep brightness (0/1)
fn v3(i: u32) -> vec3<f32> { return vec3<f32>(P(i), P(i + 1u), P(i + 2u)); }

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let s = S(in.uv);
  var c = clamp(s.rgb, vec3<f32>(0.0), vec3<f32>(1.0));
  let L0 = luma(c);
  // contrast around a pivot
  c = P(11u) + (c - P(11u)) * P(10u);
  // lift / gamma / gain (lift moves the shadows, gamma the midtones, gain the highlights)
  let lift = v3(0u);
  let gam = max(v3(3u), vec3<f32>(0.05));
  let gain = v3(6u);
  c = gain * (c + lift * (1.0 - c));
  c = pow(max(c, vec3<f32>(0.0)), 1.0 / gam);
  // saturation, a little less in deep shadows when asked
  let g = luma(c);
  let shadowK = mix(1.0, P(15u), 1.0 - smoothstep(0.0, 0.35, g));
  c = g + (c - g) * P(9u) * shadowK;
  // soft highlight roll-off instead of a hard clip
  let ro = P(14u);
  if (ro > 0.0) {
    let rolled = 0.8 + 0.2 * (1.0 - exp(-(c - 0.8) / 0.2));
    c = select(c, mix(c, rolled, clamp(ro, 0.0, 1.0)), c > vec3<f32>(0.8));
  }
  // matte fade: blacks lift, whites dip a little
  let f = P(12u);
  c = mix(vec3<f32>(f * 0.32), vec3<f32>(1.0 - f * 0.06), clamp(c, vec3<f32>(0.0), vec3<f32>(1.2)));
  if (P(16u) > 0.5) { c = c * (L0 / max(luma(c), 1e-4)); }
  c = mix(s.rgb, c, clamp(P(13u), 0.0, 1.0));
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), s.a);
}
