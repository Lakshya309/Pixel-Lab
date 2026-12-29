// Lighting. modes: 0 light leak, 1 lens flare, 2 light rays, 3 spotlight, 4 window light, 5 colour gels, 6 sun haze
// 0: p0 intensity, p1 size, p2 angle (where the light comes from), p3 warp, p4 hot core; c0 colour A, c1 colour B
// 1: p0 cx, p1 cy, p2 intensity, p3 size, p4 streaks, p5 ghosts, p6 anamorphic streak, p7 halo; c0 tint
// 2: p0 cx, p1 cy, p2 intensity, p3 length, p4 threshold; c0 colour
// 3: p0 cx, p1 cy, p2 size, p3 softness, p4 ambient darkness, p5 boost, p6 stretch, p7 angle; c0 light colour
// 4: p0 angle, p1 period px, p2 opening, p3 softness, p4 darkness, p5 perspective, p6 light boost; c0 light, c1 shade
// 5: p0 angle, p1 strength, p2 spread; c0 colour A, c1 colour B
// 6: p0 cx, p1 cy, p2 intensity, p3 size, p4 haze; c0 colour

fn screen3(a: vec3<f32>, b: vec3<f32>) -> vec3<f32> { return 1.0 - (1.0 - a) * (1.0 - clamp(b, vec3<f32>(0.0), vec3<f32>(1.0))); }
fn aspectV(v: vec2<f32>) -> vec2<f32> { let sz = SZ(); return vec2<f32>(v.x * sz.x / sz.y, v.y); }

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let m = MODE();
  let base = S(uv);
  var c = base.rgb;

  if (m == 0) {
    let a = radians(P(2u));
    let dir = vec2<f32>(cos(a), sin(a));
    let q = aspectV(uv - 0.5);
    let e = 0.5 + dot(q, dir) / (0.5 + 0.5 * abs(dir.x) * (sz.x / sz.y - 1.0));
    let n = fbm(uv * 2.2 + vec2<f32>(SEED() * 0.37, SEED() * 0.11));
    let n2 = fbm(uv * 4.0 + vec2<f32>(3.1, SEED() * 0.21));
    let size = max(P(1u), 0.05);
    let k = smoothstep(1.0 - size, 1.08, e + (n - 0.5) * P(3u) * 0.7);
    let col = mix(u.c[1].rgb, u.c[0].rgb, smoothstep(0.2, 0.9, k + (n2 - 0.5) * 0.5));
    var light = col * k * P(0u);
    light = light + vec3<f32>(pow(k, 4.0) * P(4u) * P(0u));
    c = screen3(c, light);
  } else if (m == 1) {
    let L = vec2<f32>(P(0u), P(1u));
    let q = aspectV(uv - L);
    let r = length(q);
    let size = max(P(3u), 0.05);
    let s0 = 0.05 * size;
    var f = vec3<f32>(exp(-pow(r / s0, 2.0)) * 1.2 + exp(-r / (s0 * 3.5)) * 0.45);
    // starburst streaks
    let ang = atan2(q.y, q.x);
    let rays = pow(abs(cos(ang * 4.0 + 0.3)), 60.0) + pow(abs(cos(ang * 7.0 + 1.1)), 120.0) * 0.6;
    f = f + vec3<f32>(rays * exp(-r / (s0 * 9.0)) * P(4u) * (0.7 + 0.3 * vnoise(vec2<f32>(ang * 9.0, 1.0))));
    // anamorphic horizontal streak, blue-ish
    let an = exp(-abs(q.y) / (0.0035 * size)) * exp(-abs(q.x) / (0.6 * size));
    f = f + vec3<f32>(0.45, 0.65, 1.0) * an * P(6u) * 1.4;
    // halo ring with a slight rainbow
    let hr = 0.32 * size;
    let ring = vec3<f32>(exp(-pow((r - hr * 1.03) / 0.012, 2.0)), exp(-pow((r - hr) / 0.012, 2.0)), exp(-pow((r - hr * 0.97) / 0.012, 2.0)));
    f = f + ring * P(7u) * 0.35;
    // ghosts along the line through the centre
    let C0 = vec2<f32>(0.5);
    var tints = array<vec3<f32>, 5>(vec3<f32>(1.0, 0.6, 0.3), vec3<f32>(0.4, 1.0, 0.6), vec3<f32>(0.6, 0.5, 1.0), vec3<f32>(1.0, 0.85, 0.5), vec3<f32>(0.5, 0.8, 1.0));
    var fs5 = array<f32, 5>(0.45, 0.8, 1.25, 1.55, 1.9);
    var rs5 = array<f32, 5>(0.03, 0.055, 0.02, 0.08, 0.04);
    for (var i = 0; i < 5; i = i + 1) {
      let gp = L + (C0 - L) * fs5[i];
      let gr = length(aspectV(uv - gp));
      let rad = rs5[i] * size;
      let disc = smoothstep(rad, rad * 0.7, gr) * (0.35 + 0.65 * smoothstep(0.0, rad, gr));
      f = f + tints[i] * disc * P(5u) * 0.22;
    }
    c = screen3(c, f * u.c[0].rgb * P(2u));
  } else if (m == 2) {
    let L = vec2<f32>(P(0u), P(1u));
    let len = clamp(P(3u), 0.05, 1.0);
    var acc = vec3<f32>(0.0);
    var w = 1.0;
    var wt = 0.0;
    let N = 48;
    let jitter = hash21(uv * sz) / f32(N);
    for (var i = 0; i < N; i = i + 1) {
      let t = (f32(i) / f32(N) + jitter) * len;
      let p = mix(uv, L, t);
      let sc = S(p).rgb;
      let br = smoothstep(P(4u), P(4u) + 0.25, luma(sc));
      acc = acc + sc * br * w;
      wt = wt + w;
      w = w * 0.96;
    }
    let rays = acc / wt;
    c = screen3(c, rays * u.c[0].rgb * P(2u) * 2.2);
  } else if (m == 3) {
    let L = vec2<f32>(P(0u), P(1u));
    var q = aspectV(uv - L);
    q = rot(radians(P(7u))) * q;
    q.x = q.x / max(P(6u), 0.2);
    let d = length(q);
    let size = max(P(2u), 0.02);
    let lit = 1.0 - smoothstep(size * (1.0 - P(3u)), size, d);
    let lc = u.c[0].rgb / max(luma(u.c[0].rgb), 0.05);
    let amb = 1.0 - P(4u);
    c = c * mix(vec3<f32>(amb) * mix(vec3<f32>(1.0), vec3<f32>(0.85, 0.9, 1.05), P(4u)), mix(vec3<f32>(1.0), lc, 0.35) * (1.0 + P(5u)), lit);
  } else if (m == 4) {
    let a = radians(P(0u));
    let dir = vec2<f32>(cos(a), sin(a));
    let pr = vec2<f32>(-dir.y, dir.x);
    let pxp = uv * sz - sz * 0.5;
    let persp = 1.0 + P(5u) * dot(uv - 0.5, pr) * 2.0;
    let y = dot(pxp, dir) / (max(P(1u), 4.0) * max(persp, 0.2));
    let ph = fract(y);
    let opn = clamp(P(2u), 0.05, 0.95);
    let soft = max(P(3u), 0.005);
    let lit = smoothstep(0.0, soft, ph) * (1.0 - smoothstep(opn, opn + soft, ph));
    let shade = mix(vec3<f32>(1.0), u.c[1].rgb, 0.5) * (1.0 - P(4u));
    let light = mix(vec3<f32>(1.0), u.c[0].rgb / max(luma(u.c[0].rgb), 0.05), 0.4) * (1.0 + P(6u));
    c = c * mix(shade, light, lit);
  } else if (m == 5) {
    let a = radians(P(0u));
    let dir = vec2<f32>(cos(a), sin(a));
    let t = 0.5 + dot(aspectV(uv - 0.5), dir) / (0.5 * (abs(dir.x) * sz.x / sz.y + abs(dir.y)));
    let sp = max(P(2u), 0.02);
    let gel = mix(u.c[0].rgb, u.c[1].rgb, smoothstep(0.5 - sp * 0.5, 0.5 + sp * 0.5, t));
    let lit = blendF(4, c, gel) * 0.55 + screen3(c, gel * 0.55) * 0.45;
    c = mix(c, lit, clamp(P(1u), 0.0, 1.0));
  } else {
    let L = vec2<f32>(P(0u), P(1u));
    let r = length(aspectV(uv - L));
    let size = max(P(3u), 0.02);
    let glow = exp(-r / (size * 0.35)) * P(2u);
    c = screen3(c, u.c[0].rgb * glow);
    c = mix(c, u.c[0].rgb * 0.9 + 0.1, P(4u) * 0.35 * (0.4 + 0.6 * exp(-r / size)));
  }
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
}
