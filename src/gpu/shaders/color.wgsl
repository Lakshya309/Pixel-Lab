// Colour / stylise. modes: 0 sobel, 1 outline, 2 posterize, 3 solarize, 4 invert, 5 vignette
// sobel:    p0 strength, p1 threshold, p2 invert, p3 width px; c0 edge, c1 background
// outline:  p0 width px, p1 strength, p2 threshold; c0 line colour
// posterize:p0 levels   solarize: p0 threshold, p1 amount   invert: p0 amount
// vignette: p0 amount, p1 size, p2 softness, p3 roundness; c0 colour
fn sobelMag(uv: vec2<f32>, d: vec2<f32>) -> f32 {
  let tl = luma(S(uv + vec2<f32>(-d.x, -d.y)).rgb);
  let t = luma(S(uv + vec2<f32>(0.0, -d.y)).rgb);
  let tr = luma(S(uv + vec2<f32>(d.x, -d.y)).rgb);
  let l = luma(S(uv + vec2<f32>(-d.x, 0.0)).rgb);
  let r = luma(S(uv + vec2<f32>(d.x, 0.0)).rgb);
  let bl = luma(S(uv + vec2<f32>(-d.x, d.y)).rgb);
  let b = luma(S(uv + vec2<f32>(0.0, d.y)).rgb);
  let br = luma(S(uv + vec2<f32>(d.x, d.y)).rgb);
  let gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
  let gy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);
  return sqrt(gx * gx + gy * gy);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let m = MODE();
  let s = S(uv);
  var outc = s.rgb;
  if (m == 0) {
    let mag = sobelMag(uv, vec2<f32>(max(P(3u), 0.5)) / sz) * P(0u);
    var e = smoothstep(P(1u), P(1u) + 0.15, mag);
    if (P(2u) > 0.5) { e = 1.0 - e; }
    outc = mix(u.c[1].rgb, u.c[0].rgb, e);
  } else if (m == 1) {
    let mag = sobelMag(uv, vec2<f32>(max(P(0u), 0.5)) / sz) * P(1u);
    let e = smoothstep(P(2u), P(2u) + 0.15, mag);
    outc = mix(s.rgb, u.c[0].rgb, e);
  } else if (m == 2) {
    let n = max(P(0u), 2.0);
    outc = floor(s.rgb * n - 0.0001) / (n - 1.0);
    outc = clamp(outc, vec3<f32>(0.0), vec3<f32>(1.0));
  } else if (m == 3) {
    let thr = P(0u);
    let sol = select(s.rgb, 1.0 - s.rgb, s.rgb > vec3<f32>(thr));
    outc = mix(s.rgb, sol, clamp(P(1u), 0.0, 1.0));
  } else if (m == 6) {
    // threshold: p0 level, p1 softness, p2 invert, p3 type (0 luma, 1 per-channel, 2 adaptive), p4 adaptive radius px
    let soft = max(P(1u), 0.002);
    let ty = i32(P(3u) + 0.5);
    var k = vec3<f32>(0.0);
    if (ty == 1) {
      k = smoothstep(vec3<f32>(P(0u) - soft), vec3<f32>(P(0u) + soft), s.rgb);
    } else {
      var lv = P(0u);
      if (ty == 2) {
        let r = max(P(4u), 1.0) / sz;
        var acc = 0.0;
        for (var i = 0; i < 8; i = i + 1) {
          let a = f32(i) * 0.785398;
          acc = acc + luma(S(uv + vec2<f32>(cos(a), sin(a)) * r).rgb) + luma(S(uv + vec2<f32>(cos(a), sin(a)) * r * 2.5).rgb);
        }
        lv = acc / 16.0 + (P(0u) - 0.5) * 0.4;
      }
      k = vec3<f32>(smoothstep(lv - soft, lv + soft, luma(s.rgb)));
    }
    if (P(2u) > 0.5) { k = 1.0 - k; }
    outc = mix(u.c[0].rgb, u.c[1].rgb, k);
  } else if (m == 4) {
    outc = mix(s.rgb, 1.0 - s.rgb, clamp(P(0u), 0.0, 1.0));
  } else {
    var q = (uv - 0.5) * 2.0;
    let asp = sz.x / sz.y;
    let round = clamp(P(3u), 0.0, 1.0);
    q.x = q.x * mix(1.0, asp, round);
    let d = length(q) / max(P(1u), 0.05);
    let soft = max(P(2u), 0.02);
    let v = smoothstep(1.0 - soft, 1.0 + soft * 0.5, d);
    outc = mix(s.rgb, u.c[0].rgb, clamp(v * P(0u), 0.0, 1.0));
  }
  return vec4<f32>(clamp(outc, vec3<f32>(0.0), vec3<f32>(1.0)), s.a);
}
