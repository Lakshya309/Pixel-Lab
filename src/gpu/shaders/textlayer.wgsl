// Composite a straight-alpha text layer (aux) over the stack input (src), correct for transparent bases.
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let b = S(in.uv);
  let t = A(in.uv);
  let a = clamp(t.a * P(0u), 0.0, 1.0);
  let tb = mix(t.rgb, blendF(MODE(), b.rgb, t.rgb), b.a);
  let oa = a + b.a * (1.0 - a);
  return vec4<f32>((tb * a + b.rgb * b.a * (1.0 - a)) / max(oa, 0.0001), oa);
}
