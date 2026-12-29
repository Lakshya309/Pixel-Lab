// Glass. modes: 0 fluted (reeded) glass, 1 frosted glass, 2 glass blocks, 3 wavy glass, 4 liquid glass panel
// 0: p0 rib width px, p1 refraction, p2 angle, p3 profile (0 round, 1 prism, 2 wave), p4 frost px, p5 highlight,
//    p6 shadow, p7 dispersion, p8 tint amount; c0 tint
// 1: p0 frost px, p1 grain px, p2 sheen, p3 tint amount; c0 tint
// 2: p0 tile px, p1 refraction, p2 bevel, p3 frost px, p4 highlight, p5 shadow, p6 dispersion; c0 tint, p7 tint amount
// 3: p0 scale px, p1 strength px, p2 frost px, p3 highlight, p4 dispersion, p5 stretch; c0 tint, p6 tint amount
// 4: p0 cx, p1 cy, p2 width, p3 height (share of the image), p4 corner px, p5 blur px, p6 edge refraction,
//    p7 rim light, p8 dispersion, p9 tint amount, p10 edge width px, p11 shadow; c0 tint

fn ribCentre() -> vec2<f32> { return SZ() * 0.5; }
// from rotated (glass) space back to image px
fn fromQ(q: vec2<f32>, a: f32) -> vec2<f32> { return ribCentre() + transpose(rot(a)) * q; }

/** A few taps along a direction (frosted streaks). */
fn streak(px: vec2<f32>, dir: vec2<f32>, len: f32) -> vec4<f32> {
  let sz = SZ();
  if (len < 0.5) { return S(px / sz); }
  var acc = vec4<f32>(0.0);
  for (var i = -3; i <= 3; i = i + 1) {
    let o = f32(i) / 3.0;
    acc = acc + S((px + dir * o * len) / sz) * (1.0 - abs(o) * 0.5);
  }
  return acc / 5.0;
}
fn disp3(base: vec2<f32>, off: vec2<f32>, d: f32, dir: vec2<f32>, len: f32) -> vec4<f32> {
  if (d <= 0.0) { return streak(base + off, dir, len); }
  let r = streak(base + off * (1.0 + d), dir, len);
  let g = streak(base + off, dir, len);
  let b = streak(base + off * (1.0 - d), dir, len);
  return vec4<f32>(r.r, g.g, b.b, g.a);
}
fn sdRound(p: vec2<f32>, b: vec2<f32>, r: f32) -> f32 {
  let q = abs(p) - b + r;
  return length(max(q, vec2<f32>(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let px = in.uv * sz;
  let m = MODE();
  let base = S(in.uv);
  var c = base.rgb;
  var alpha = base.a;

  if (m == 0) {
    let a = radians(P(2u));
    let w = max(P(0u), 2.0);
    let q = rot(a) * (px - ribCentre());
    let t = fract(q.x / w + 0.5);
    let x = 2.0 * t - 1.0; // -1 .. 1 across one rib
    let k = P(1u);
    let prof = i32(P(3u) + 0.5);
    var shift = 0.0;
    var slope = 0.0;
    if (prof == 0) {
      let h = sqrt(max(1.0 - x * x, 0.04));
      slope = x / h;
      shift = -k * w * (0.42 * x + 0.12 * slope);
    } else if (prof == 1) {
      slope = sign(x) * 1.2;
      shift = -k * w * 0.35 * sign(x) + -k * w * 0.2 * x;
    } else {
      slope = cos(t * 6.2831853) * 1.5;
      shift = -k * w * 0.28 * sin(t * 6.2831853);
    }
    let qs = vec2<f32>(q.x + shift, q.y);
    let off = fromQ(qs, a) - px;
    let along = transpose(rot(a)) * vec2<f32>(0.0, 1.0);
    let s4 = disp3(px, off, P(7u), along, P(4u));
    c = s4.rgb;
    alpha = s4.a;
    // shading: light from the upper left, dark seams between ribs
    let shade = 1.0 - P(6u) * (0.18 * x + 0.35 * smoothstep(0.82, 1.0, abs(x)));
    c = c * shade;
    let spec = pow(max(0.0, 1.0 - abs(x + 0.45) / 0.22), 2.0) * P(5u) * 0.55;
    c = c + vec3<f32>(spec);
    c = mix(c, c * u.c[0].rgb * 1.25, P(8u));
  } else if (m == 1) {
    let f = max(P(0u), 0.0);
    let g = max(P(1u), 1.0);
    var acc = vec4<f32>(0.0);
    for (var i = 0; i < 9; i = i + 1) {
      let cellp = floor(px / g) + vec2<f32>(f32(i % 3), f32(i / 3)) * 7.13;
      let o = (hash22(cellp) - 0.5) * 2.0 * f;
      acc = acc + S((px + o) / sz);
    }
    acc = acc / 9.0;
    c = acc.rgb;
    alpha = acc.a;
    let sheen = (1.0 - in.uv.y * 0.7 - in.uv.x * 0.3) * P(2u) * 0.35;
    c = c + vec3<f32>(max(sheen, 0.0)) + (hash21(px) - 0.5) * 0.03;
    c = mix(c, c * u.c[0].rgb * 1.2 + u.c[0].rgb * 0.08, P(3u));
  } else if (m == 2) {
    let w = max(P(0u), 4.0);
    let cell = floor(px / w);
    let l = px / w - cell - 0.5; // -0.5 .. 0.5
    let off = -l * w * P(1u) * 0.9;
    let s4 = disp3(px, off, P(6u), vec2<f32>(0.0, 1.0), P(3u));
    c = s4.rgb;
    alpha = s4.a;
    let e = max(abs(l.x), abs(l.y));
    let rim = smoothstep(0.5 - 0.5 * max(P(2u), 0.02), 0.5, e);
    let lightSide = clamp(-(l.x + l.y) * 1.4, -1.0, 1.0);
    c = c + vec3<f32>(rim * max(lightSide, 0.0) * P(4u) * 0.5);
    c = c * (1.0 - rim * max(-lightSide, 0.0) * P(5u) * 0.5);
    c = c * (1.0 - smoothstep(0.47, 0.5, e) * P(5u) * 0.35);
    c = mix(c, c * u.c[0].rgb * 1.25, P(7u));
  } else if (m == 3) {
    let sc = max(P(0u), 4.0);
    let st = max(P(5u), 0.2);
    let p = vec2<f32>(px.x / sc, px.y / (sc * st));
    let e = 0.05;
    let n = vec2<f32>(fbm(p + vec2<f32>(e, 0.0)) - fbm(p - vec2<f32>(e, 0.0)), fbm(p + vec2<f32>(0.0, e)) - fbm(p - vec2<f32>(0.0, e))) / (2.0 * e);
    let off = n * P(1u);
    let s4 = disp3(px, off, P(4u), vec2<f32>(0.0, 1.0), P(2u));
    c = s4.rgb;
    alpha = s4.a;
    let spec = pow(max(dot(normalize(vec3<f32>(-n * 0.6, 1.0)), normalize(vec3<f32>(-0.5, -0.6, 0.65))), 0.0), 24.0);
    c = c + vec3<f32>(spec * P(3u) * 0.6);
    c = mix(c, c * u.c[0].rgb * 1.25, P(6u));
  } else {
    let ctr = vec2<f32>(P(0u), P(1u)) * sz;
    let hb = vec2<f32>(P(2u), P(3u)) * sz * 0.5;
    let r = min(P(4u), min(hb.x, hb.y));
    let d = sdRound(px - ctr, hb, r);
    if (d < 0.0) {
      let ew = max(P(10u), 1.0);
      let k = clamp(1.0 + d / ew, 0.0, 1.0); // 1 at the edge, 0 deeper inside
      let dirc = normalize(px - ctr + vec2<f32>(1e-4));
      // the rim bends light inwards like the edge of a thick lens
      let off = -dirc * k * k * P(6u);
      var acc = vec4<f32>(0.0);
      let br = P(5u);
      for (var i = 0; i < 13; i = i + 1) {
        let ang = f32(i) * 2.399963;
        let rr = br * sqrt(f32(i) / 12.0);
        let o = vec2<f32>(cos(ang), sin(ang)) * rr;
        acc = acc + disp3(px + o, off, P(8u) * k, vec2<f32>(0.0, 1.0), 0.0);
      }
      acc = acc / 13.0;
      c = acc.rgb;
      alpha = max(acc.a, base.a);
      c = mix(c, c * 0.85 + u.c[0].rgb * 0.15, P(9u));
      c = c + vec3<f32>(0.06) * P(9u);
      // rim light: brighter on the upper left edge
      let rim = smoothstep(ew * 0.35, 0.0, -d);
      let side = clamp(0.5 - 0.5 * dot(dirc, normalize(vec2<f32>(1.0, 1.0))), 0.0, 1.0);
      c = c + vec3<f32>(rim * P(7u) * (0.25 + 0.6 * side));
    } else {
      // soft shadow under the panel
      let sh = exp(-max(d, 0.0) / max(P(10u), 1.0)) * P(11u) * 0.35;
      c = c * (1.0 - sh);
    }
  }
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), alpha);
}
