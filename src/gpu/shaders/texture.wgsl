// Texture & print. modes: 0 film grain, 1 paper grain, 2 riso, 3 xerox, 4 noise overlay, 5 dust & scratches,
// 6 ink bleed, 7 screen print, 8 vintage print, 9 grunge
// p: 0 grain size px, 1 intensity, 2 texture scale, 3 density, 4 contrast, 5 blend mode
// c0, c1, c2 = colours (meaning depends on mode)
fn bm(base: vec3<f32>, layer: vec3<f32>) -> vec3<f32> { return blendF(i32(P(5u) + 0.5), base, layer); }

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let pos = uv * sz;
  let m = MODE();
  let base = S(uv);
  let c = base.rgb;
  let l = luma(c);
  let gs = max(P(0u), 0.5);
  let inten = P(1u);
  let sc = max(P(2u), 0.05);
  let dens = P(3u);
  let con = P(4u);
  let sd = SEED() * 31.7;
  var outc = c;

  if (m == 0) {
    let g = floor(pos / gs) + sd;
    let n = (hash21(g) + hash21(g + 19.3) + hash21(g + 7.1)) / 3.0;
    let w = 1.0 - pow(abs(l * 2.0 - 1.0), 2.0) * 0.6;
    let act = select(0.0, 1.0, hash21(g * 1.7 + 5.0) < dens * 1.6);
    let layer = vec3<f32>(clamp(0.5 + (n - 0.5) * con * 2.0 * act, 0.0, 1.0));
    outc = mix(c, bm(c, layer), clamp(inten * w, 0.0, 1.0));
  } else if (m == 1) {
    let q = pos / (sc * 40.0);
    let fib = vnoise(vec2<f32>(q.x * 0.6, q.y * 14.0) + sd) * 0.5 + vnoise(vec2<f32>(q.x * 14.0, q.y * 0.6) + sd * 2.0) * 0.5;
    let cl = fbm(q * 2.0 + sd);
    let grain = vnoise(pos / gs + sd * 3.0);
    let t = (fib * 0.5 + cl * 0.3 + grain * 0.2 - 0.5) * con;
    let layer = clamp(u.c[0].rgb * (1.0 + t * 0.9), vec3<f32>(0.0), vec3<f32>(1.0));
    outc = mix(c, bm(c, layer), clamp(inten, 0.0, 1.0));
  } else if (m == 2) {
    let g = floor(pos / gs);
    let nz = hash21(g + sd) * 0.6 + vnoise(pos / (gs * 3.0) + sd) * 0.4;
    let d = clamp((1.0 - l - 0.5) * con + 0.5, 0.0, 1.0);
    let thr = mix(0.5, nz, clamp(inten, 0.0, 1.0));
    let cov = smoothstep(thr - 0.08, thr + 0.08, d * (0.5 + dens));
    let paper = u.c[1].rgb * (0.95 + 0.05 * vnoise(pos / 2.0 + sd));
    outc = mix(paper, u.c[0].rgb, cov);
  } else if (m == 3) {
    var v = (l - 0.5) * con * 2.2 + 0.5 + (0.5 - dens) * 0.6;
    let streak = (vnoise(vec2<f32>(pos.x / (gs * 2.0), pos.y / (sc * 200.0)) + sd) - 0.5) * inten * 0.5;
    let toner = (hash21(floor(pos / gs) + sd) - 0.5) * inten * 0.8;
    v = v + streak + toner;
    let k = smoothstep(0.45, 0.55, v);
    outc = mix(u.c[0].rgb, u.c[1].rgb, k);
  } else if (m == 4) {
    let n = mix(hash21(floor(pos / gs) + sd), vnoise(pos / (gs * sc * 4.0) + sd), 0.5);
    let layer = vec3<f32>(clamp(0.5 + (n - 0.5) * con * 2.0, 0.0, 1.0));
    outc = mix(c, bm(c, layer), clamp(inten, 0.0, 1.0));
  } else if (m == 5) {
    var dv = 0.0;
    let cs = max(gs * 6.0 * sc, 6.0);
    let ci = floor(pos / cs);
    let h = hash21(ci + sd);
    if (h < dens * 0.25) {
      let ctr = (ci + 0.2 + 0.6 * hash22(ci + sd * 1.3)) * cs;
      let rr = (0.5 + 1.5 * hash21(ci + 9.1)) * gs;
      dv = max(dv, 1.0 - smoothstep(rr - 1.0, rr, length(pos - ctr)));
    }
    let cw = cs * 0.5;
    let sx = floor(pos.x / cw);
    let hx = hash21(vec2<f32>(sx, sd));
    if (hx < dens * 0.12) {
      let y0 = hash11(sx * 3.1 + sd) * sz.y;
      let y1 = y0 + (0.2 + 0.6 * hash11(sx * 7.7 + sd)) * sz.y;
      let inSeg = select(0.0, 1.0, pos.y > y0 && pos.y < y1);
      let lx = sx * cw + hash11(sx * 1.3 + sd) * cw + sin(pos.y * 0.02 + sx) * 1.5;
      dv = max(dv, inSeg * (1.0 - smoothstep(0.0, gs * 0.7, abs(pos.x - lx))) * 0.8);
    }
    let isLight = hash21(ci + sd * 5.0) > 0.35;
    let dustc = select(vec3<f32>(0.05), vec3<f32>(0.95), isLight);
    outc = mix(c, dustc, clamp(dv * inten, 0.0, 1.0));
  } else if (m == 6) {
    let r = gs * sc;
    var mn = c;
    for (var i = 0; i < 8; i = i + 1) {
      let a = f32(i) * 0.785398 + hash21(floor(pos / (r * 4.0)) + sd) * 2.0;
      let o = vec2<f32>(cos(a), sin(a)) * r * (0.6 + 0.8 * hash11(f32(i) + sd));
      let s = S(uv + o / sz).rgb;
      if (luma(s) < luma(mn)) { mn = s; }
    }
    let wob = vnoise(pos / max(r * 3.0, 2.0) + sd);
    outc = mix(c, mn, clamp(inten * (0.5 + wob), 0.0, 1.0));
    outc = clamp((outc - 0.5) * con + 0.5, vec3<f32>(0.0), vec3<f32>(1.0));
  } else if (m == 7) {
    let nz = (vnoise(pos / (gs * 2.0) + sd) - 0.5) * inten * 0.3;
    let la = (luma(S(uv + vec2<f32>(gs * 0.8, gs * 0.4) / sz).rgb) - 0.5) * con + 0.5;
    let lb = (luma(S(uv - vec2<f32>(gs * 0.6, gs * 0.3) / sz).rgb) - 0.5) * con + 0.5;
    let t1 = 0.62 + (dens - 0.5) * 0.3 + nz;
    let t2 = 0.3 + (dens - 0.5) * 0.25 + nz;
    let k1 = 1.0 - smoothstep(t1 - 0.04, t1, la);
    let k2 = 1.0 - smoothstep(t2 - 0.04, t2, lb);
    var col = u.c[2].rgb;
    col = mix(col, col * u.c[1].rgb, k1);
    col = mix(col, col * u.c[0].rgb, k2);
    outc = col;
  } else if (m == 8) {
    var v = (c - 0.5) * (0.78 + 0.12 * con) + 0.5 + 0.03;
    let gl = luma(v);
    v = mix(vec3<f32>(gl), v, 0.7);
    v = v * u.c[0].rgb;
    v = mix(u.c[1].rgb, vec3<f32>(1.0), clamp(v, vec3<f32>(0.0), vec3<f32>(1.0)));
    v = v + (hash21(floor(pos / gs) + sd) - 0.5) * inten * 0.22;
    let st = fbm(pos / (300.0 * sc) + sd);
    v = v * (1.0 - smoothstep(0.55, 0.85, st) * 0.3 * dens * 2.0);
    let q = uv - 0.5;
    v = v * (1.0 - dot(q, q) * 0.8);
    outc = v;
  } else {
    let b1 = fbm(pos / (120.0 * sc) + sd);
    let b2 = fbm(pos / (25.0 * sc) + sd * 2.0);
    let dirt = clamp((b1 * 0.6 + b2 * 0.4 - (0.62 - dens * 0.4)) * 3.0 * con, 0.0, 1.0);
    let spk = select(0.0, 1.0, hash21(floor(pos / max(gs, 1.0)) + sd) > 0.985 - dens * 0.03) * inten;
    let layer = vec3<f32>(clamp(1.0 - dirt * inten * 0.9 - spk * 0.8, 0.0, 1.0));
    outc = bm(c, layer);
  }
  return vec4<f32>(clamp(outc, vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
}
