// Composite pass. src = base (stack input), aux = effect result.
// p0 = opacity, mode = blend mode. Straight alpha, alpha follows the effect result.
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let b = S(in.uv);
  let t = A(in.uv);
  let op = clamp(P(0u), 0.0, 1.0);
  let bl = blendF(MODE(), b.rgb, t.rgb);
  return vec4<f32>(mix(b.rgb, bl, op), mix(b.a, t.a, op));
}
