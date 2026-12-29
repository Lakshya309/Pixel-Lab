// Glitch family. modes: 0 rgb split, 1 chromatic aberration, 2 horizontal displacement,
// 3 vertical displacement, 4 scanlines, 5 digital noise, 6 VHS
// p: 0 rOff, 1 gOff, 2 bOff (px), 3 direction(deg), 4 slices, 5 strength(px / block px),
//    6 scan period px, 7 noise amount, 8 intensity
fn split3(uv: vec2<f32>, dir: vec2<f32>, sz: vec2<f32>) -> vec3<f32> {
  let r = S(uv + dir * P(0u) / sz).r;
  let g = S(uv + dir * P(1u) / sz).g;
  let b = S(uv + dir * P(2u) / sz).b;
  return vec3<f32>(r, g, b);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let pos = uv * sz;
  let m = MODE();
  let seed = SEED();
  let dir = vec2<f32>(cos(radians(P(3u))), sin(radians(P(3u))));
  let a = S(uv).a;
  var outc = S(uv).rgb;

  if (m == 0) {
    outc = split3(uv, dir, sz);
  } else if (m == 1) {
    let v = (uv - 0.5) * 2.0;
    let rr = dot(v, v);
    let o = v * rr;
    outc = vec3<f32>(
      S(uv + o * P(0u) / sz).r,
      S(uv + o * P(1u) / sz).g,
      S(uv + o * P(2u) / sz).b);
  } else if (m == 2 || m == 3) {
    var axisV = uv.y;
    if (m == 3) { axisV = uv.x; }
    let slice = floor(axisV * max(P(4u), 1.0));
    let rnd = hash11(slice * 7.31 + seed * 13.7);
    let on = select(0.0, 1.0, rnd < P(8u));
    let off = (hash11(slice * 3.17 + seed * 5.1 + 0.5) - 0.5) * 2.0 * P(5u) * on;
    var d = vec2<f32>(1.0, 0.0);
    if (m == 3) { d = vec2<f32>(0.0, 1.0); }
    let uv2 = uv + d * off / sz;
    let sp = P(0u);
    outc = vec3<f32>(
      S(uv2 + d * sp * on / sz).r,
      S(uv2).g,
      S(uv2 - d * sp * on / sz).b);
  } else if (m == 4) {
    let period = max(P(6u), 1.5);
    let s = 0.5 + 0.5 * sin(pos.y / period * 6.2831853);
    let dark = 1.0 - P(8u) * (1.0 - s);
    outc = outc * dark * (1.0 + 0.12 * P(8u));
  } else if (m == 5) {
    let bs = max(P(5u), 1.0);
    let cell = floor(pos / bs);
    let n = vec3<f32>(hash21(cell + seed * 7.0), hash21(cell + seed * 7.0 + 31.7), hash21(cell + seed * 7.0 + 71.3));
    let mono = hash21(cell + seed * 7.0);
    outc = outc + (mix(vec3<f32>(mono), n, 0.5) - 0.5) * P(7u);
    let bid = floor(pos / (sz / vec2<f32>(14.0, 22.0)));
    let hb = hash21(bid + seed * 3.0);
    if (hb < P(8u) * 0.25) {
      let hv = hash21(bid + 11.0);
      if (hv < 0.33) { outc = outc.gbr; }
      else if (hv < 0.66) { outc = 1.0 - outc; }
      else { outc = vec3<f32>(luma(outc)); }
    }
  } else {
    // VHS
    let row = floor(pos.y / 2.0);
    let jitter = (hash11(row + seed * 17.0) - 0.5) * P(5u) * 0.25 * P(8u);
    let wob = sin(uv.y * 40.0 + seed) * P(5u) * 0.12 * P(8u);
    let bandY = fract(seed * 0.37 + 0.2);
    let inBand = select(0.0, 1.0, abs(uv.y - bandY) < 0.04);
    let bandOff = inBand * P(5u) * 1.5 * P(8u) * (0.5 + hash11(row + 3.0));
    let ox = (jitter + wob + bandOff) / sz.x;
    let cs = P(0u);
    outc = vec3<f32>(
      S(vec2<f32>(uv.x + ox + cs / sz.x, uv.y)).r,
      S(vec2<f32>(uv.x + ox, uv.y)).g,
      S(vec2<f32>(uv.x + ox - cs / sz.x, uv.y)).b);
    let g = luma(outc);
    outc = mix(vec3<f32>(g), outc, 0.85);
    let sl = 0.5 + 0.5 * sin(pos.y / max(P(6u), 1.5) * 6.2831853);
    outc = outc * (1.0 - 0.25 * P(8u) * (1.0 - sl));
    let nz = hash21(floor(pos / vec2<f32>(max(P(6u), 1.0) * 1.0, 1.0)) + seed * 9.0);
    outc = outc + (nz - 0.5) * P(7u) * (1.0 + inBand * 2.0);
    outc = outc + vec3<f32>(inBand * 0.06);
  }
  return vec4<f32>(clamp(outc, vec3<f32>(0.0), vec3<f32>(1.0)), a);
}
