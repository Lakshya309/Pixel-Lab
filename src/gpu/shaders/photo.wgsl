// Photo adjustments. modes: 0 light & colour, 1 levels, 2 colour mixer (HSL), 3 detail, 4 black & white
// 0: p0 exposure (stops), p1 contrast, p2 highlights, p3 shadows, p4 whites, p5 blacks, p6 temperature, p7 tint,
//    p8 vibrance, p9 saturation
// 1: p0 input black, p1 input white, p2 gamma, p3 output black, p4 output white, p5 channel (0 rgb, 1 r, 2 g, 3 b)
// 2: p0..7 hue shift, p8..15 saturation, p16..23 luminance (bands red, orange, yellow, green, aqua, blue, purple, magenta)
// 3: p0 sharpen, p1 sharpen radius px, p2 clarity, p3 dehaze, p4 clarity radius px, p5 grain-free texture (fine detail)
// 4: p0..5 red, yellow, green, cyan, blue, magenta weights, p6 tint amount; c0 tint colour

fn rgb2hsl(c: vec3<f32>) -> vec3<f32> {
  let mx = max(c.r, max(c.g, c.b));
  let mn = min(c.r, min(c.g, c.b));
  let l = (mx + mn) * 0.5;
  let d = mx - mn;
  if (d < 1e-5) { return vec3<f32>(0.0, 0.0, l); }
  let s = d / (1.0 - abs(2.0 * l - 1.0) + 1e-5);
  var h = 0.0;
  if (mx == c.r) { h = (c.g - c.b) / d + select(0.0, 6.0, c.g < c.b); }
  else if (mx == c.g) { h = (c.b - c.r) / d + 2.0; }
  else { h = (c.r - c.g) / d + 4.0; }
  return vec3<f32>(h / 6.0, clamp(s, 0.0, 1.0), l);
}
fn hsl2rgb(h: vec3<f32>) -> vec3<f32> {
  let k = fract(vec3<f32>(h.x) + vec3<f32>(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0;
  let rgb = clamp(abs(k - 3.0) - 1.0, vec3<f32>(0.0), vec3<f32>(1.0));
  let c = (1.0 - abs(2.0 * h.z - 1.0)) * h.y;
  return h.z + c * (rgb - 0.5);
}

fn ringMean(uv: vec2<f32>, r: f32) -> vec3<f32> {
  let sz = SZ();
  var acc = S(uv).rgb;
  for (var i = 0; i < 12; i = i + 1) {
    let a = f32(i) * 0.5235988 + 0.26;
    let k = select(1.0, 0.5, i % 2 == 0);
    acc = acc + S(uv + vec2<f32>(cos(a), sin(a)) * r * k / sz).rgb;
  }
  return acc / 13.0;
}

fn tone(c0: vec3<f32>) -> vec3<f32> {
  var c = c0;
  // white balance in linear light, keeping brightness
  let T = P(6u);
  let Ti = P(7u);
  var wb = vec3<f32>(1.0 + 0.32 * T + 0.08 * Ti, 1.0 - 0.26 * Ti, 1.0 - 0.34 * T + 0.08 * Ti);
  wb = wb / dot(wb, vec3<f32>(0.2126, 0.7152, 0.0722));
  var lin = pow(max(c, vec3<f32>(0.0)), vec3<f32>(2.2)) * wb * exp2(P(0u));
  c = pow(max(lin, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.2));
  // whites / blacks move the end points
  let b0 = -P(5u) * 0.12;
  let w0 = 1.0 - P(4u) * 0.22;
  c = (c - b0) / max(w0 - b0, 0.05);
  // highlights / shadows on brightness only, so colours keep their hue
  let L = max(luma(c), 1e-4);
  // shadows act on dark midtones (pure black is the Blacks slider's job); highlights on bright midtones
  let Lc = min(L, 1.0);
  let hm = smoothstep(0.35, 0.8, Lc);
  let sm = smoothstep(0.0, 0.12, Lc) * (1.0 - smoothstep(0.18, 0.62, Lc));
  let h = P(2u);
  let sh = P(3u);
  var L2 = L + h * hm * select(0.35 * (1.0 - Lc), 0.3 * Lc * (1.0 - 0.5 * smoothstep(0.85, 1.0, Lc)), h < 0.0);
  L2 = L2 + sh * sm * select(0.32 * (1.0 - Lc), 0.4 * Lc, sh < 0.0);
  // move brightness, and scale the colour around it by a bounded amount (a plain ratio blows up dark pixels)
  let L2c = max(L2, 0.0);
  c = L2c + (c - L) * clamp(L2c / L, 0.0, 1.6);
  // contrast: S-curve up, flatten down
  let k = P(1u);
  c = clamp(c, vec3<f32>(0.0), vec3<f32>(1.0));
  if (k > 0.0) { c = mix(c, c * c * (3.0 - 2.0 * c), k); c = 0.5 + (c - 0.5) * (1.0 + 0.25 * k); }
  else { c = 0.5 + (c - 0.5) * (1.0 + k * 0.7); }
  // vibrance favours dull colours; saturation is even
  let g = luma(c);
  let sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  let f = (1.0 + P(9u)) * (1.0 + P(8u) * (1.0 - sat) * 1.2);
  return g + (c - g) * max(f, 0.0);
}

fn levels(x: f32) -> f32 {
  let t = clamp((x - P(0u)) / max(P(1u) - P(0u), 0.002), 0.0, 1.0);
  return mix(P(3u), P(4u), pow(t, 1.0 / max(P(2u), 0.05)));
}

fn mixer(c: vec3<f32>) -> vec3<f32> {
  var hsl = rgb2hsl(c);
  var centres = array<f32, 9>(0.0, 30.0, 60.0, 120.0, 180.0, 240.0, 270.0, 300.0, 360.0);
  let hd = hsl.x * 360.0;
  var i = 0;
  for (var k = 0; k < 8; k = k + 1) { if (hd >= centres[k]) { i = k; } }
  let t = smoothstep(0.0, 1.0, (hd - centres[i]) / (centres[i + 1] - centres[i]));
  let j = (i + 1) % 8;
  let ui = u32(i);
  let uj = u32(j);
  let dh = mix(P(ui), P(uj), t);
  let ds = mix(P(8u + ui), P(8u + uj), t);
  let dl = mix(P(16u + ui), P(16u + uj), t);
  let w = smoothstep(0.02, 0.25, hsl.y); // greys stay grey
  hsl.x = fract(hsl.x + dh * w * (30.0 / 360.0) + 1.0);
  hsl.y = clamp(hsl.y * (1.0 + ds), 0.0, 1.0);
  hsl.z = clamp(hsl.z + dl * 0.28 * w * hsl.y * (1.0 - abs(2.0 * hsl.z - 1.0) * 0.6), 0.0, 1.0);
  return hsl2rgb(hsl);
}

fn bw(c: vec3<f32>) -> f32 {
  // Photoshop style: min + (mid - min) * secondary weight + (max - mid) * primary weight
  let r = c.r; let g = c.g; let b = c.b;
  var mx = r; var md = g; var mn = b;
  var wp = P(0u); var ws = P(1u); // red, yellow
  if (r >= g && g >= b) { mx = r; md = g; mn = b; wp = P(0u); ws = P(1u); }
  else if (r >= b && b >= g) { mx = r; md = b; mn = g; wp = P(0u); ws = P(5u); }
  else if (g >= r && r >= b) { mx = g; md = r; mn = b; wp = P(2u); ws = P(1u); }
  else if (g >= b && b >= r) { mx = g; md = b; mn = r; wp = P(2u); ws = P(3u); }
  else if (b >= g && g >= r) { mx = b; md = g; mn = r; wp = P(4u); ws = P(3u); }
  else { mx = b; md = r; mn = g; wp = P(4u); ws = P(5u); }
  return clamp(mn + (md - mn) * ws + (mx - md) * wp, 0.0, 1.0);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let uv = in.uv;
  let s = S(uv);
  let m = MODE();
  var c = s.rgb;
  if (m == 0) {
    c = tone(c);
  } else if (m == 1) {
    let ch = i32(P(5u) + 0.5);
    if (ch == 0) { c = vec3<f32>(levels(c.r), levels(c.g), levels(c.b)); }
    else if (ch == 1) { c.r = levels(c.r); }
    else if (ch == 2) { c.g = levels(c.g); }
    else { c.b = levels(c.b); }
  } else if (m == 2) {
    c = mixer(c);
  } else if (m == 3) {
    let L = max(luma(c), 1e-4);
    // sharpen: unsharp mask with a small radius
    if (P(0u) > 0.0) {
      let bl = ringMean(uv, max(P(1u), 0.5));
      c = c + (c - bl) * P(0u);
    }
    // fine texture
    if (abs(P(5u)) > 0.0) {
      let bl = ringMean(uv, 2.5);
      c = c + (c - bl) * P(5u) * 0.8;
    }
    // clarity: local contrast in the midtones
    if (abs(P(2u)) > 0.0) {
      let mean = luma(ringMean(uv, max(P(4u), 2.0)));
      let mid = 1.0 - pow(abs(2.0 * L - 1.0), 2.0);
      let L2 = max(L + (L - mean) * P(2u) * 1.6 * mid, 0.0);
      c = c * (L2 / L);
    }
    // dehaze: remove (or add) a veil estimated from the darkest channel nearby
    let dz = P(3u);
    if (dz > 0.0) {
      let sz = SZ();
      var dark = min(c.r, min(c.g, c.b));
      for (var i = 0; i < 8; i = i + 1) {
        let a = f32(i) * 0.785398;
        let q = S(uv + vec2<f32>(cos(a), sin(a)) * max(P(4u), 2.0) * 0.6 / sz).rgb;
        dark = min(dark, min(q.r, min(q.g, q.b)));
      }
      let A = 0.96;
      let t = max(1.0 - dz * 0.85 * dark / A, 0.25);
      c = (c - A * (1.0 - t)) / t;
      let g = luma(c);
      c = g + (c - g) * (1.0 + dz * 0.25);
    } else if (dz < 0.0) {
      c = mix(c, vec3<f32>(0.86, 0.88, 0.9), -dz * 0.55);
    }
  } else {
    let g = bw(c);
    let t = u.c[0].rgb;
    let tinted = clamp(t + (g - luma(t)), vec3<f32>(0.0), vec3<f32>(1.0));
    c = mix(vec3<f32>(g), tinted, clamp(P(6u), 0.0, 1.0));
  }
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), s.a);
}
