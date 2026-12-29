// Clipping mask: src = before the effect, aux = after it, msk.a = the element it is clipped to.
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let a = S(in.uv);
  let b = A(in.uv);
  let m = textureSampleLevel(msk, smp, in.uv, 0.0).a;
  let alpha = mix(a.a, b.a, m);
  return vec4<f32>(mix(a.rgb * a.a, b.rgb * b.a, m) / max(alpha, 0.0001), alpha);
}
