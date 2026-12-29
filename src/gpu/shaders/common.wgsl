// Shared prelude: uniform layout, bindings, vertex stage and helpers.
// info = (width, height, seed, mode)   q = (pass, passes, 0, 0)
// p = 32 float params, c = 16 colour slots (rgb + position/aux)
struct U {
  info: vec4<f32>,
  q: vec4<f32>,
  p: array<vec4<f32>, 8>,
  c: array<vec4<f32>, 16>,
};
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var src: texture_2d<f32>;
@group(0) @binding(2) var aux: texture_2d<f32>;
@group(0) @binding(3) var smp: sampler;
@group(0) @binding(4) var msk: texture_2d<f32>; // clipping mask (alpha)

struct VO {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs(@builtin(vertex_index) vi: u32) -> VO {
  var xy = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  var o: VO;
  let p = xy[vi];
  o.pos = vec4<f32>(p, 0.0, 1.0);
  o.uv = vec2<f32>(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  return o;
}

fn P(i: u32) -> f32 { return u.p[i >> 2u][i & 3u]; }
fn SZ() -> vec2<f32> { return u.info.xy; }
fn SEED() -> f32 { return u.info.z; }
fn MODE() -> i32 { return i32(u.info.w + 0.5); }
fn PASS() -> i32 { return i32(u.q.x + 0.5); }
fn S(uv: vec2<f32>) -> vec4<f32> { return textureSampleLevel(src, smp, uv, 0.0); }
fn A(uv: vec2<f32>) -> vec4<f32> { return textureSampleLevel(aux, smp, uv, 0.0); }
fn luma(c: vec3<f32>) -> f32 { return dot(c, vec3<f32>(0.299, 0.587, 0.114)); }

fn hash11(x: f32) -> f32 {
  var p = fract(x * 0.1031);
  p = p * (p + 33.33);
  p = p * (p + p);
  return fract(p);
}
fn hash21(p: vec2<f32>) -> f32 {
  var p3 = fract(vec3<f32>(p.x, p.y, p.x) * 0.1031);
  p3 = p3 + dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
fn hash22(p: vec2<f32>) -> vec2<f32> {
  var p3 = fract(vec3<f32>(p.x, p.y, p.x) * vec3<f32>(0.1031, 0.1030, 0.0973));
  p3 = p3 + dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
fn vnoise(p: vec2<f32>) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let w = f * f * (3.0 - 2.0 * f);
  let a = hash21(i);
  let b = hash21(i + vec2<f32>(1.0, 0.0));
  let c = hash21(i + vec2<f32>(0.0, 1.0));
  let d = hash21(i + vec2<f32>(1.0, 1.0));
  return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
}
fn fbm(p0: vec2<f32>) -> f32 {
  var p = p0;
  var a = 0.5;
  var s = 0.0;
  for (var i = 0; i < 4; i = i + 1) {
    s = s + a * vnoise(p);
    p = p * 2.03 + vec2<f32>(17.1, 9.2);
    a = a * 0.5;
  }
  return s / 0.9375;
}
// rotation matrix: rot(a) * v rotates v by -a; transpose(rot(a)) undoes it
fn rot(a: f32) -> mat2x2<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat2x2<f32>(c, -s, s, c);
}

// 0 normal, 1 multiply, 2 screen, 3 overlay, 4 soft light, 5 hard light, 6 difference
fn blendF(mode: i32, b: vec3<f32>, t: vec3<f32>) -> vec3<f32> {
  if (mode == 1) { return b * t; }
  if (mode == 2) { return 1.0 - (1.0 - b) * (1.0 - t); }
  if (mode == 3) { return select(1.0 - 2.0 * (1.0 - b) * (1.0 - t), 2.0 * b * t, b < vec3<f32>(0.5)); }
  if (mode == 4) {
    let d = select(sqrt(b), ((16.0 * b - 12.0) * b + 4.0) * b, b <= vec3<f32>(0.25));
    return select(b + (2.0 * t - 1.0) * (d - b), b - (1.0 - 2.0 * t) * b * (1.0 - b), t <= vec3<f32>(0.5));
  }
  if (mode == 5) { return select(1.0 - 2.0 * (1.0 - b) * (1.0 - t), 2.0 * b * t, t < vec3<f32>(0.5)); }
  if (mode == 6) { return abs(b - t); }
  return t;
}
