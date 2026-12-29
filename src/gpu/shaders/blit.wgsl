// Present pass: straight-alpha texture -> premultiplied canvas.
// mode 1 = swap R/B is not needed (canvas format handled by the browser).
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let c = S(in.uv);
  return vec4<f32>(c.rgb * c.a, c.a);
}
