// Blur family. modes: 0 gaussian (2 passes), 1 motion, 2 radial, 3 glow/bloom (3 passes)
// p: 0 radius px, 1 angle deg, 2 centre x, 3 centre y, 4 amount/intensity, 5 threshold, 6 radial type (0 zoom, 1 spin)
// c0 = glow tint
fn extractGlow(c: vec4<f32>) -> vec4<f32> {
  let thr = P(5u);
  let k = smoothstep(thr, thr + 0.2, luma(c.rgb));
  return vec4<f32>(c.rgb * k, c.a);
}
fn gauss(uv: vec2<f32>, dir: vec2<f32>, radius: f32, extract: bool) -> vec4<f32> {
  let sz = SZ();
  let sigma = max(radius * 0.5, 0.01);
  let ext = sigma * 3.0;
  let n = i32(clamp(ceil(ext), 1.0, 48.0));
  let stepPx = ext / f32(n);
  var acc = vec3<f32>(0.0);
  var wa = 0.0;
  var wt = 0.0;
  for (var k = -n; k <= n; k = k + 1) {
    let x = f32(k) * stepPx;
    let w = exp(-0.5 * (x * x) / (sigma * sigma));
    var s = S(uv + dir * x / sz);
    if (extract) { s = extractGlow(s); }
    acc = acc + s.rgb * s.a * w;
    wa = wa + s.a * w;
    wt = wt + w;
  }
  let a = wa / wt;
  return vec4<f32>(acc / max(wa, 1e-5), a);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let m = MODE();
  let ps = PASS();
  let radius = max(P(0u), 0.0);
  if (m == 0) {
    var dir = vec2<f32>(1.0, 0.0);
    if (ps == 1) { dir = vec2<f32>(0.0, 1.0); }
    if (radius < 0.05) { return S(uv); }
    return gauss(uv, dir, radius, false);
  }
  if (m == 1) {
    let a = radians(P(1u));
    let dir = vec2<f32>(cos(a), sin(a));
    let n = i32(clamp(radius, 2.0, 96.0));
    var acc = vec3<f32>(0.0);
    var wa = 0.0;
    for (var i = 0; i < n; i = i + 1) {
      let t = (f32(i) / f32(n - 1) - 0.5) * radius;
      let s = S(uv + dir * t / sz);
      acc = acc + s.rgb * s.a;
      wa = wa + s.a;
    }
    return vec4<f32>(acc / max(wa, 1e-5), wa / f32(n));
  }
  if (m == 2) {
    let ctr = vec2<f32>(P(2u), P(3u));
    let v = uv - ctr;
    var acc = vec3<f32>(0.0);
    var wa = 0.0;
    let amount = P(4u);
    for (var i = 0; i < 32; i = i + 1) {
      let t = f32(i) / 31.0 - 0.5;
      var p = uv;
      if (P(6u) < 0.5) {
        p = ctr + v * (1.0 + t * amount);
      } else {
        let ang = t * amount * 0.6;
        let c = cos(ang);
        let s = sin(ang);
        let vp = vec2<f32>(v.x * sz.x, v.y * sz.y);
        let r = vec2<f32>(c * vp.x - s * vp.y, s * vp.x + c * vp.y);
        p = ctr + vec2<f32>(r.x / sz.x, r.y / sz.y);
      }
      let sm = S(p);
      acc = acc + sm.rgb * sm.a;
      wa = wa + sm.a;
    }
    return vec4<f32>(acc / max(wa, 1e-5), wa / 32.0);
  }
  // glow / bloom
  if (ps == 0) { return gauss(uv, vec2<f32>(1.0, 0.0), radius, true); }
  if (ps == 1) { return gauss(uv, vec2<f32>(0.0, 1.0), radius, false); }
  let orig = A(uv);
  let gl = S(uv).rgb * u.c[0].rgb * P(4u);
  let res = 1.0 - (1.0 - orig.rgb) * (1.0 - clamp(gl, vec3<f32>(0.0), vec3<f32>(1.0)));
  return vec4<f32>(res, orig.a);
}
