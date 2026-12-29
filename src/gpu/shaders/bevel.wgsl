// Bevel & Emboss a design (lace, pattern, ornament) over the image.
// aux: R = design mask, G = mask blurred by the bevel size, B = mask blurred for the drop shadow.
// p0 size (fraction of long side), p1 rotation, p2 offset x, p3 offset y, p4 tiled, p5 invert, p6 style (0 inner, 1 emboss),
// p7 bevel size in texels, p8 depth, p9 light angle, p10 light height, p11 highlight opacity, p12 shadow opacity,
// p13 fill (0 colour, 1 image), p14 fill opacity, p15 drop shadow opacity, p16 drop distance (texels), p17 background (0 image, 1 none)
// c0 fill, c1 highlight, c2 shadow
fn tuv(px: vec2<f32>) -> vec2<f32> {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  return rot(P(1u)) * ((px - SZ() * 0.5) / tile) + vec2<f32>(0.5) - vec2<f32>(P(2u), P(3u));
}

fn tex(px: vec2<f32>) -> vec3<f32> {
  var q = tuv(px);
  if (P(4u) > 0.5) { q = fract(q); }
  else if (any(q < vec2<f32>(0.0)) || any(q > vec2<f32>(1.0))) { return vec3<f32>(0.0); }
  var t = A(q).rgb;
  if (P(5u) > 0.5) { t = 1.0 - t; }
  return t;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let px = in.uv * SZ();
  let base = S(in.uv);
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let texel = tile / 1024.0;
  let t = tex(px);
  let mask = t.r;
  if (MODE() == 1) { return vec4<f32>(0.0, 0.0, 0.0, mask); }

  let d = max(texel * 2.0, 0.75);
  let gx = tex(px + vec2<f32>(d, 0.0)).g - tex(px - vec2<f32>(d, 0.0)).g;
  let gy = tex(px + vec2<f32>(0.0, d)).g - tex(px - vec2<f32>(0.0, d)).g;
  let g = vec2<f32>(gx, gy) / (2.0 * d / texel) * max(P(7u), 1.0) * P(8u) * 2.0;
  let n = normalize(vec3<f32>(-g.x, -g.y, 1.0));
  let dir = vec2<f32>(cos(P(9u)), -sin(P(9u)));
  let lt = normalize(vec3<f32>(dir, P(10u)));
  let diff = dot(n, lt) - lt.z;
  let area = select(mask, clamp(max(mask, t.g * 2.0), 0.0, 1.0), P(6u) > 0.5);
  let hi = clamp(diff * 1.8, 0.0, 1.0) * P(11u) * area;
  let lo = clamp(-diff * 1.8, 0.0, 1.0) * P(12u) * area;

  // drop shadow falls away from the light
  let dropA = tex(px + dir * P(16u) * texel).b * P(15u) * (1.0 - mask);

  let layerA = mask * P(14u);
  let fill = select(u.c[0].rgb, base.rgb, P(13u) > 0.5);
  let transparent = P(17u) > 0.5;

  var under = mix(base.rgb, vec3<f32>(0.0), dropA);
  var underA = base.a;
  if (transparent) { under = vec3<f32>(0.0); underA = dropA; }

  var a = layerA + underA * (1.0 - layerA);
  var c = (fill * layerA + under * underA * (1.0 - layerA)) / max(a, 0.0001);
  c = mix(c, u.c[1].rgb, hi);
  c = mix(c, u.c[2].rgb, lo);
  a = max(a, max(hi, lo) * area);
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), a);
}
