// Text effects. Works on a white/alpha glyph mask. 4 passes:
//  0 warp (liquify + drips)   1 blur H   2 blur V   3 style  (src = blurred height, aux = sharp warped mask)
// p: 0 blur px, 1 depth, 2..4 amounts, 5 grain, 6 cell/scale px, 7 soft, 8 warp px, 9 warp scale px, 10 drip px,
//    11 angle rad, 12/13 bbox y0/y1 (uv), 14/15 bbox x0/x1
fn warpmask(uv: vec2<f32>) -> f32 {
  let px = uv * SZ();
  let amt = P(8u);
  let sc = max(P(9u), 4.0);
  var uu = uv;
  if (amt > 0.01) {
    let n = vec2<f32>(fbm(px / sc + SEED() * 7.3), fbm(px / sc + vec2<f32>(41.7, 13.1) + SEED() * 3.1));
    let sw = vec2<f32>(sin(px.y / sc * 1.7 + SEED()), cos(px.x / sc * 1.3 + SEED() * 2.0)) * 0.25;
    uu = uu + ((n - 0.5) * 2.0 + sw) * amt / SZ();
  }
  var a = S(uu).a;
  let dr = P(10u);
  if (dr > 0.5) {
    let col = vnoise(vec2<f32>(px.x / max(sc * 0.3, 6.0), SEED() * 5.0));
    let len = dr * (0.2 + 0.8 * col * col * 1.6);
    for (var i = 1; i <= 14; i = i + 1) {
      let t = f32(i) / 14.0;
      a = max(a, S(uu - vec2<f32>(0.0, t * len / SZ().y)).a * (1.0 - t * t * 0.9));
    }
    a = smoothstep(0.12, 0.6, a);
  }
  return a;
}

fn gblur(uv: vec2<f32>, dir: vec2<f32>, r: f32) -> f32 {
  if (r < 0.6) { return S(uv).a; }
  let stp = r / 10.0;
  var acc = 0.0;
  var ws = 0.0;
  for (var i = -10; i <= 10; i = i + 1) {
    let x = f32(i) / 10.0;
    let w = exp(-x * x * 4.5);
    acc = acc + S(uv + dir * (f32(i) * stp) / SZ()).a * w;
    ws = ws + w;
  }
  return acc / ws;
}

fn pal(t: f32) -> vec3<f32> {
  let x = clamp(t, 0.0, 1.0) * 6.999;
  let i = i32(floor(x));
  let f = fract(x);
  return mix(u.c[i].rgb, u.c[i + 1].rgb, f * f * (3.0 - 2.0 * f));
}

fn nrm(uv: vec2<f32>) -> vec3<f32> {
  let r = max(P(0u), 1.0);
  let ep = max(1.0, r * 0.12);
  let e = vec2<f32>(ep) / SZ();
  let dx = S(uv + vec2<f32>(e.x, 0.0)).a - S(uv - vec2<f32>(e.x, 0.0)).a;
  let dy = S(uv + vec2<f32>(0.0, e.y)).a - S(uv - vec2<f32>(0.0, e.y)).a;
  let k = P(1u) * r / (2.0 * ep);
  return normalize(vec3<f32>(-dx * k, -dy * k, 1.0));
}

fn dots(px: vec2<f32>, cell: f32, ang: f32, gain: f32, soft: f32) -> vec2<f32> {
  let R = rot(ang);
  let q = R * px;
  let id = floor(q / cell);
  let cc = (id + 0.5) * cell;
  let vc = S((transpose(R) * cc) / SZ()).a;
  let rad = cell * 0.5 * sqrt(clamp(vc * gain, 0.0, 1.0)) * 1.2;
  let sf = max(cell * soft, 0.4);
  let a = (1.0 - smoothstep(rad - sf, rad + sf, length(q - cc))) * smoothstep(0.0, 0.05, vc);
  return vec2<f32>(a, vc);
}

fn style(uv: vec2<f32>) -> vec4<f32> {
  let px = uv * SZ();
  let m = A(uv).a;
  let H = S(uv).a;
  let ty = clamp((uv.y - P(12u)) / max(P(13u) - P(12u), 0.001), 0.0, 1.0);
  let md = MODE();
  let l = normalize(vec3<f32>(-0.45, -0.55, 0.7));
  let hv = normalize(l + vec3<f32>(0.0, 0.0, 1.0));

  if (md == 10) { // plain colour, optional soft shadow from the blurred mask
    let sh = H * P(2u) * 0.85;
    let a = m + sh * (1.0 - m);
    return vec4<f32>(mix(u.c[1].rgb, u.c[0].rgb, select(0.0, m / a, a > 0.0001)), a);
  }
  if (md == 0 || md == 1) { // metal / liquid metal
    let n = nrm(uv);
    var e = 0.5 - n.y * P(2u) * 0.5 + n.x * 0.12 * P(2u) + (ty - 0.5) * P(3u);
    if (md == 1) {
      e = e + P(4u) * (fbm(px / max(P(6u), 8.0) + SEED() * 3.0) - 0.5) * 2.0 + P(4u) * 0.4 * sin(n.x * 6.0 + n.y * 7.0 + ty * 4.0);
      let b = max(P(7u), 0.5);
      e = abs(fract(e * b) * 2.0 - 1.0);
    }
    var col = pal(e);
    col = col + pow(max(dot(n, hv), 0.0), 70.0) * 0.9;
    col = col * (1.0 - pow(1.0 - n.z, 3.0) * 0.25);
    col = col + (hash21(px) - 0.5) * P(5u) * 0.12;
    return vec4<f32>(clamp(col, vec3<f32>(0.0), vec3<f32>(1.0)), m);
  }
  if (md == 2) { // ink bleed
    let sc = max(P(6u), 2.0);
    let n1 = vec2<f32>(fbm(px / sc + SEED() * 3.7), fbm(px / sc + vec2<f32>(19.3, 7.7) + SEED() * 5.1));
    let n2 = fbm(px / (sc * 0.22) + 5.0);
    let h = S(uv + (n1 - 0.5) * 2.0 * P(2u) / SZ()).a;
    let thr = P(4u);
    let edge = h + (n2 - 0.5) * P(3u);
    var a = smoothstep(thr - 0.035, thr + 0.035, edge);
    let rim = exp(-pow((edge - thr) / 0.14, 2.0));
    let col = mix(u.c[0].rgb, u.c[1].rgb, rim * 0.85 * a);
    let fib = step(0.55, hash21(floor(px / max(sc * 0.12, 1.0))));
    let feather = fib * smoothstep(thr * 0.45, thr * 0.85, edge) * (1.0 - a) * P(5u);
    let halo = smoothstep(0.01, 0.12, h) * (1.0 - smoothstep(0.12, 0.32, h));
    let sp = step(0.945, hash21(floor(px / max(sc * 0.3, 1.0)))) * halo * P(5u);
    a = clamp(max(max(a * (0.9 + 0.1 * n2), feather), sp), 0.0, 1.0);
    return vec4<f32>(col, a);
  }
  if (md == 3) { // blurry halftone
    let cell = max(P(6u), 3.0);
    let d = dots(px, cell, P(11u), P(2u), P(7u));
    var a = d.x;
    a = max(a, smoothstep(0.55, 0.95, m) * P(4u));
    return vec4<f32>(mix(u.c[0].rgb, u.c[1].rgb, clamp(ty * P(3u), 0.0, 1.0)), a);
  }
  if (md == 4) { // solid -> halftone fade
    let cell = max(P(6u), 3.0);
    let d = dots(px, cell, P(11u), P(2u), P(7u));
    let r = smoothstep(0.0, 1.0, clamp((ty - P(3u)) / max(P(4u), 0.05), 0.0, 1.0));
    return vec4<f32>(mix(u.c[0].rgb, u.c[1].rgb, ty), mix(m, d.x, r));
  }
  if (md == 5) { // neon
    let glow = clamp(pow(H, 0.75) * P(2u), 0.0, 1.0);
    let core = smoothstep(0.35, 0.9, m);
    let col = mix(u.c[0].rgb, vec3<f32>(1.0), core * P(3u));
    return vec4<f32>(col, max(core, glow * 0.85));
  }
  if (md == 6) { // gel / balloon
    let n = nrm(uv);
    let base = mix(u.c[0].rgb, u.c[1].rgb, ty);
    let dif = 0.5 + 0.5 * dot(n, l);
    var col = base * (0.4 + 0.85 * dif);
    col = col + pow(max(dot(n, hv), 0.0), 45.0) * 0.95 + pow(max(dot(n, hv), 0.0), 8.0) * 0.12;
    col = col + u.c[2].rgb * pow(1.0 - n.z, 2.2) * 0.6;
    return vec4<f32>(clamp(col, vec3<f32>(0.0), vec3<f32>(1.0)), m);
  }
  if (md == 7) { // grain glow
    let dir = vec2<f32>(cos(P(11u)), sin(P(11u)));
    let t = clamp(dot(uv - vec2<f32>(0.5), dir) * 1.2 / max(P(13u) - P(12u), 0.2) + 0.5, 0.0, 1.0);
    var col = mix(u.c[0].rgb, u.c[1].rgb, smoothstep(0.0, 0.5, t));
    col = mix(col, u.c[2].rgb, smoothstep(0.5, 1.0, t));
    let a0 = clamp(max(m * P(3u), H * P(2u)), 0.0, 1.0);
    let a = clamp(a0 + (hash21(px) - 0.5) * P(5u) * (1.0 - abs(2.0 * a0 - 1.0)) * 1.6, 0.0, 1.0);
    return vec4<f32>(col + (hash21(px + 7.0) - 0.5) * 0.06 * P(5u), a);
  }
  if (md == 8) { // riso misprint
    let d = P(2u) * vec2<f32>(cos(P(11u)), sin(P(11u))) / SZ();
    let g1 = smoothstep(0.5 - P(7u), 0.5 + P(7u), hash21(floor(px / max(P(6u), 1.0)) + 3.0) + 0.45);
    let g2 = smoothstep(0.5 - P(7u), 0.5 + P(7u), hash21(floor(px / max(P(6u), 1.0)) + 91.0) + 0.45);
    let a1 = A(uv - d).a * g1;
    let a2 = A(uv + d).a * g2;
    let oa = 1.0 - (1.0 - a1) * (1.0 - a2);
    let rgb = (u.c[0].rgb * a1 * (1.0 - a2) + u.c[1].rgb * a2 * (1.0 - a1) + u.c[0].rgb * u.c[1].rgb * a1 * a2) / max(oa, 0.0001);
    return vec4<f32>(rgb, oa);
  }
  // 9: fluid glass
  let n = nrm(uv);
  let ht = mix(1.0, 0.6, P(2u));
  let tube = m * (1.0 - smoothstep(ht - 0.06, ht + 0.03, H));
  let fres = pow(1.0 - n.z, 1.4);
  let s1 = pow(max(dot(n, hv), 0.0), 26.0);
  let l2 = normalize(vec3<f32>(0.5, 0.6, 0.6));
  let s2 = pow(max(dot(n, normalize(l2 + vec3<f32>(0.0, 0.0, 1.0))), 0.0), 18.0) * 0.5;
  let line = exp(-pow((H - 0.5) / 0.07, 2.0)) * m;
  let body = P(3u) + fres * 1.5 + s1 * 1.8 + s2 * 1.6;
  var col = mix(u.c[0].rgb, vec3<f32>(1.0), clamp(s1 + s2 + fres * 0.4, 0.0, 1.0));
  col = mix(col, u.c[1].rgb, line * 0.6);
  let ga = clamp(body, 0.0, 1.0) * tube + line * 0.3;
  let sh = S(uv - vec2<f32>(0.0, 8.0 * (P(0u) / 10.0) / SZ().y)).a * (1.0 - m) * P(4u);
  let oa = clamp(ga + sh * (1.0 - ga), 0.0, 1.0);
  let rgb = (col * ga + u.c[2].rgb * sh * (1.0 - ga)) / max(oa, 0.0001);
  return vec4<f32>(rgb, oa);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let p = PASS();
  if (p == 0) { return vec4<f32>(1.0, 1.0, 1.0, warpmask(in.uv)); }
  if (p == 1) { return vec4<f32>(1.0, 1.0, 1.0, gblur(in.uv, vec2<f32>(1.0, 0.0), P(0u))); }
  if (p == 2) { return vec4<f32>(1.0, 1.0, 1.0, gblur(in.uv, vec2<f32>(0.0, 1.0), P(0u))); }
  return style(in.uv);
}
