// Distortions. modes: 0 wave, 1 ripple, 2 swirl, 3 pixelate, 4 mosaic
// wave:    p0 amp px, p1 wavelength px, p2 angle deg, p3 phase deg, p4 both axes
// ripple:  p0 amp px, p1 wavelength px, p2 cx, p3 cy, p4 decay, p5 phase deg
// swirl:   p0 radius (fraction of min side), p1 angle deg, p2 cx, p3 cy
// pixelate:p0 size px
// mosaic:  p0 tile px, p1 grout px, p2 variation, c0 grout colour
fn avg5(uv: vec2<f32>, r: vec2<f32>) -> vec4<f32> {
  return (S(uv) * 2.0 + S(uv + vec2<f32>(r.x, 0.0)) + S(uv - vec2<f32>(r.x, 0.0)) + S(uv + vec2<f32>(0.0, r.y)) + S(uv - vec2<f32>(0.0, r.y))) / 6.0;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let pos = uv * sz;
  let m = MODE();
  if (m == 0) {
    let a = radians(P(2u));
    let dir = vec2<f32>(cos(a), sin(a));
    let perp = vec2<f32>(-dir.y, dir.x);
    let ph = radians(P(3u));
    let wl = max(P(1u), 2.0);
    var off = perp * P(0u) * sin(dot(pos, dir) / wl * 6.2831853 + ph);
    if (P(4u) > 0.5) {
      off = off + dir * P(0u) * sin(dot(pos, perp) / wl * 6.2831853 + ph * 1.3);
    }
    return S(uv + off / sz);
  }
  if (m == 1) {
    let ctr = vec2<f32>(P(2u), P(3u)) * sz;
    let v = pos - ctr;
    let d = length(v);
    let dirn = v / max(d, 1e-4);
    let fall = exp(-d * P(4u) / max(sz.x, sz.y) * 2.0);
    let off = dirn * P(0u) * sin(d / max(P(1u), 2.0) * 6.2831853 - radians(P(5u))) * fall;
    return S(uv + off / sz);
  }
  if (m == 2) {
    let ctr = vec2<f32>(P(2u), P(3u)) * sz;
    let v = pos - ctr;
    let rad = max(P(0u), 0.01) * min(sz.x, sz.y);
    let d = length(v);
    let k = clamp(1.0 - d / rad, 0.0, 1.0);
    let th = radians(P(1u)) * k * k;
    let c = cos(th);
    let s = sin(th);
    let r = vec2<f32>(c * v.x - s * v.y, s * v.x + c * v.y);
    return S((ctr + r) / sz);
  }
  if (m == 3) {
    let sp = max(floor(P(0u) + 0.5), 1.0);
    let cc = (floor(pos / sp) + 0.5) * sp;
    return avg5(cc / sz, vec2<f32>(sp * 0.25) / sz);
  }
  // mosaic
  let tile = max(P(0u), 3.0);
  let ti = floor(pos / tile);
  let cc = (ti + 0.5) * tile;
  var col = avg5(cc / sz, vec2<f32>(tile * 0.25) / sz);
  let rnd = hash21(ti + SEED() * 5.0) - 0.5;
  col = vec4<f32>(col.rgb * (1.0 + rnd * P(2u) * 1.2), col.a);
  let local = pos - ti * tile;
  let e = min(min(local.x, tile - local.x), min(local.y, tile - local.y));
  let gr = P(1u) * 0.5;
  let inside = clamp((e - gr) / 1.0 + 0.5, 0.0, 1.0);
  // soft bevel: tiles darken slightly towards their edges
  let bevel = 0.88 + 0.12 * smoothstep(gr, gr + tile * 0.3, e);
  let tc = clamp(col.rgb * bevel, vec3<f32>(0.0), vec3<f32>(1.0));
  return vec4<f32>(mix(u.c[0].rgb, tc, inside), col.a);
}
