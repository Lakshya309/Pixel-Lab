// Texture Lab. aux = a tileable height map (grey). mode 0 emboss, 1 blend, 2 displace, 3 wear.
// p0 tile size (fraction of long side), p1 rotation rad, p2 offset x, p3 offset y, p4 contrast, p5 invert,
// p6.. per-mode.   c0 paper colour (wear)
fn height(px: vec2<f32>) -> f32 {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let q = rot(P(1u)) * ((px - SZ() * 0.5) / tile) + vec2<f32>(P(2u), P(3u));
  var h = A(fract(q)).r;
  h = clamp((h - 0.5) * P(4u) + 0.5, 0.0, 1.0);
  if (P(5u) > 0.5) { h = 1.0 - h; }
  return h;
}

// all three height channels (sharp, fine, broad) with contrast / invert applied
fn maps(px: vec2<f32>) -> vec3<f32> {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let q = rot(P(1u)) * ((px - SZ() * 0.5) / tile) + vec2<f32>(P(2u), P(3u));
  var h = clamp((A(fract(q)).rgb - 0.5) * P(4u) + 0.5, vec3<f32>(0.0), vec3<f32>(1.0));
  if (P(5u) > 0.5) { h = 1.0 - h; }
  return h;
}

fn slope2(px: vec2<f32>, ch: u32) -> vec2<f32> {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let d = max(tile / 1024.0 * select(1.5, 7.0, ch == 2u), 0.6);
  return vec2<f32>(
    maps(px + vec2<f32>(d, 0.0))[ch] - maps(px - vec2<f32>(d, 0.0))[ch],
    maps(px + vec2<f32>(0.0, d))[ch] - maps(px - vec2<f32>(0.0, d))[ch]);
}

fn slope(px: vec2<f32>) -> vec2<f32> {
  let d = max(P(0u) * max(SZ().x, SZ().y) / 600.0, 0.5);
  return vec2<f32>(
    height(px + vec2<f32>(d, 0.0)) - height(px - vec2<f32>(d, 0.0)),
    height(px + vec2<f32>(0.0, d)) - height(px - vec2<f32>(0.0, d)));
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let px = in.uv * SZ();
  let base = S(in.uv);
  let m = MODE();

  if (m == 0) { // p6 depth, p7 light angle, p8 light height, p9 strength, p10 gloss, p11 grain tone
    let g = (slope2(px, 1u) * 0.75 + slope2(px, 2u) * 1.6) * P(6u) * 3.2;
    let nr = normalize(vec3<f32>(-g.x, -g.y, 1.0));
    let lt = normalize(vec3<f32>(cos(P(7u)), -sin(P(7u)), P(8u)));
    let diff = clamp(dot(nr, lt) - lt.z, -1.0, 1.0);
    let hv = normalize(lt + vec3<f32>(0.0, 0.0, 1.0));
    let spec = max(pow(max(dot(nr, hv), 0.0), 28.0) - pow(max(hv.z, 0.0), 28.0), 0.0);
    let hs = maps(px);
    let ao = clamp((hs.z - hs.y) * 1.6, 0.0, 0.45) * min(P(9u), 1.0);
    // screen the highlights and multiply the shadows so the photo keeps its colour
    let light = clamp(diff * P(9u) * 1.15, 0.0, 0.8);
    let shade = clamp(-diff * P(9u) * 1.05, 0.0, 0.75);
    var c = 1.0 - (1.0 - base.rgb) * (1.0 - light * (0.35 + 0.65 * base.rgb));
    c = c * (1.0 - shade) * (1.0 - ao);
    c = c + spec * P(10u) * (0.4 + 0.6 * base.rgb);
    c = c * mix(1.0, hs.x * 1.1 + 0.45, P(11u));
    return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
  }

  if (m == 1) { // p6 amount, p7 blend mode
    let h = height(px);
    let c = blendF(i32(P(7u) + 0.5), base.rgb, vec3<f32>(h));
    return vec4<f32>(clamp(mix(base.rgb, c, P(6u)), vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
  }

  if (m == 2) { // p6 distance px
    let g = slope(px);
    return S(in.uv + g * P(6u) / SZ());
  }

  // wear: p6 coverage, p7 softness, p8 amount, p9 cut to transparency
  let th = 1.0 - P(6u);
  let w = smoothstep(th - P(7u) - 0.001, th + P(7u) + 0.001, height(px)) * P(8u);
  if (P(9u) > 0.5) { return vec4<f32>(base.rgb, base.a * (1.0 - w)); }
  return vec4<f32>(mix(base.rgb, u.c[0].rgb, w), base.a);
}
