// Emboss / relief. modes: 0 classic, 1 directional, 2 bevel & relief, 3 edge relief, 4 engraving, 5 contour
// p: 0 depth(px), 1 light angle(deg), 2 strength, 3 contrast, 4 keep-colour mix, 5 frequency (px period / levels), 6 elevation
fn Hh(uv: vec2<f32>) -> f32 { return luma(S(uv).rgb); }
fn grad(uv: vec2<f32>, d: vec2<f32>) -> vec2<f32> {
  let tl = Hh(uv + vec2<f32>(-d.x, -d.y));
  let t = Hh(uv + vec2<f32>(0.0, -d.y));
  let tr = Hh(uv + vec2<f32>(d.x, -d.y));
  let l = Hh(uv + vec2<f32>(-d.x, 0.0));
  let r = Hh(uv + vec2<f32>(d.x, 0.0));
  let bl = Hh(uv + vec2<f32>(-d.x, d.y));
  let b = Hh(uv + vec2<f32>(0.0, d.y));
  let br = Hh(uv + vec2<f32>(d.x, d.y));
  let gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
  let gy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);
  return vec2<f32>(gx, gy) * 0.125;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let pos = uv * sz;
  let m = MODE();
  let depth = max(P(0u), 0.5);
  let d = vec2<f32>(depth) / sz;
  let a = radians(P(1u));
  let L = vec2<f32>(cos(a), sin(a));
  let base = S(uv);
  let g = grad(uv, d);
  var val = 0.5;
  if (m == 0) {
    val = 0.5 + dot(g, L) * P(2u) * 4.0;
  } else if (m == 1) {
    let h1 = Hh(uv + L * d * 1.5);
    let h0 = Hh(uv - L * d * 1.5);
    val = 0.5 + (h0 - h1) * P(2u) * 1.5;
  } else if (m == 2) {
    let g2 = grad(uv, d * 3.0);
    let n = normalize(vec3<f32>(-g2 * P(2u) * 10.0, 1.0));
    let el = clamp(P(6u), 0.05, 0.95);
    let lv = normalize(vec3<f32>(L * (1.0 - el), el));
    val = 0.5 + (dot(n, lv) - lv.z) * 1.6;
  } else if (m == 3) {
    let mag = clamp(length(g) * P(2u) * 8.0, 0.0, 1.0);
    let dirn = g / max(length(g), 1e-5);
    val = 0.5 + dot(dirn, L) * mag * 0.5 + (mag - 0.1) * 0.0;
  } else if (m == 4) {
    let per = max(P(5u), 2.0);
    let v = dot(pos, vec2<f32>(-L.y, L.x));
    let tri = abs(fract(v / per) - 0.5) * 2.0;
    let dark = 1.0 - clamp((Hh(uv) - 0.5) * P(3u) + 0.5, 0.0, 1.0);
    let aa = 3.0 / per;
    let cov = clamp((dark - tri) / aa + 0.5, 0.0, 1.0);
    val = clamp(1.0 - cov + dot(g, L) * P(2u) * 2.0, 0.0, 1.0);
  } else {
    let lev = max(P(5u), 2.0);
    let h = Hh(uv) * lev;
    let f = abs(fract(h + 0.5) - 0.5);
    let slope = max(length(g) * lev / depth * 2.0, 0.015);
    let line = 1.0 - smoothstep(0.0, slope * P(2u) * 1.2 + 0.01, f);
    val = 1.0 - line;
  }
  if (m != 4) { val = clamp((val - 0.5) * P(3u) + 0.5, 0.0, 1.0); }
  let gray = vec3<f32>(val);
  let colored = clamp(base.rgb * val * 2.0, vec3<f32>(0.0), vec3<f32>(1.0));
  let outc = mix(gray, colored, clamp(P(4u), 0.0, 1.0));
  return vec4<f32>(outc, base.a);
}
