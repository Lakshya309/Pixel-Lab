// Gradient map. p: 0 stop count, 1 brightness, 2 contrast, 3 reverse, 4 interpolation (0 linear, 1 smooth, 2 step),
// 5 posterize levels (0 = off), 6 contrast-curve amount. c[i] = (rgb, position)
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let s = S(in.uv);
  var t = clamp((luma(s.rgb) - 0.5) * P(2u) + 0.5 + P(1u), 0.0, 1.0);
  t = mix(t, t * t * (3.0 - 2.0 * t), clamp(P(6u), 0.0, 1.0));
  let pz = P(5u);
  if (pz > 1.5) {
    t = clamp(floor(t * pz - 0.0001) / (pz - 1.0), 0.0, 1.0);
  }
  if (P(3u) > 0.5) { t = 1.0 - t; }
  let n = i32(P(0u) + 0.5);
  var res = u.c[0].rgb;
  if (t > u.c[0].a) {
    res = u.c[n - 1].rgb;
    for (var i = 0; i < n - 1; i = i + 1) {
      let a = u.c[i];
      let b = u.c[i + 1];
      if (t <= b.a) {
        var k = clamp((t - a.a) / max(b.a - a.a, 1e-5), 0.0, 1.0);
        let it = i32(P(4u) + 0.5);
        if (it == 1) { k = k * k * (3.0 - 2.0 * k); }
        if (it == 2) { k = 0.0; }
        res = mix(a.rgb, b.rgb, k);
        break;
      }
    }
  }
  return vec4<f32>(res, s.a);
}
