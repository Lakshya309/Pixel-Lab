// The hero: one photo with one effect over all of it. A new effect spreads sideways from the name you point at,
// and the 12-column grid is used to bring the effect on at load and take it off as you scroll.
// WebGL 2, so it also runs where WebGPU does not. The editor's own versions are in src/gpu/shaders.
const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D T, G;      // photo, glyph strip
uniform vec2 R, P;           // size and pointer, CSS px
uniform vec4 M;              // px -> photo uv
uniform float D, K, t, X, Q, A[12];   // pixel ratio, texels per px, seconds, where the new effect starts, how far it has spread (px), how much of each column is on
uniform int F0, F1;                  // effect showing now, effect spreading over it
out vec4 o;
const vec3 INK = vec3(.24, .082, .204), PAPER = vec3(1., .957, .922), BLUE = vec3(.243, .294, .557);
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
vec3 S(vec2 p){ return texture(T, p * M.xy + M.zw).rgb; }
vec3 SL(vec2 p, float px){ return textureLod(T, p * M.xy + M.zw, max(0., log2(px * K))).rgb; }
float h1(float n){ return fract(sin(n * 91.345) * 47453.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float bayer(vec2 p){ ivec2 q = ivec2(p) & 3; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x]) + .5) / 16.; }
float dots(vec2 p, float cell, float a, int ch){
  mat2 r = rot(a); vec2 q = r * p / cell, c = floor(q) + .5;
  vec3 s = SL(transpose(r) * (c * cell), cell);
  float v = ch < 0 ? lum(s) : s[ch];
  float rad = sqrt(1. - clamp(v * 1.35, 0., 1.)) * .74;
  return smoothstep(rad + .09, rad - .09, length(q - c));
}
vec3 fx(int f, vec2 p, float x0){
  vec3 b = S(p);
  if (f == 0) { // wavy glass
    vec2 q = p / vec2(46., 120.) + vec2(0., t * .05); float e = .06;
    vec2 n = vec2(vn(q + vec2(e,0)) - vn(q - vec2(e,0)), vn(q + vec2(0,e)) - vn(q - vec2(0,e))) / e;
    return S(p + n * 26.) + pow(max(0., dot(normalize(vec3(-n, 1.6)), normalize(vec3(-.5,-.4,.8)))), 30.) * .3;
  }
  if (f == 1) return mix(INK, vec3(1., .69, .5), step(bayer(p / 3.), lum(SL(floor(p / 3.) * 3., 3.)) * 1.5)); // dither
  if (f == 2) return mix(PAPER, INK, dots(p, 7., .785, -1)); // halftone
  if (f == 3) { // ascii
    vec2 cs = vec2(8., 13.), id = floor(p / cs); vec3 c = SL((id + .5) * cs, 9.);
    float g = floor(clamp(lum(c) * 1.45, 0., .99) * 10.);
    vec2 l = fract(p / cs); float m = texture(G, vec2((g + l.x) / 10., l.y)).r;
    return mix(vec3(.05, .02, .05), clamp(c * 1.7 + .1, 0., 1.), m);
  }
  if (f == 4) { float l = smoothstep(.02, .8, lum(b)); return l < .5 ? mix(INK * .6, vec3(.86, .2, .36), l * 2.) : mix(vec3(.86, .2, .36), vec3(1., .86, .6), l * 2. - 1.); } // gradient map
  if (f == 5) { // fluted glass, light follows the pointer
    float w = 26., x = fract((p.x - x0) / w) * 2. - 1.;
    vec3 c; float k = -w * (.95 * x + .3 * x / sqrt(max(1. - x*x, .05)));
    c.r = S(p + vec2(k * 1.08, 0)).r; c.g = S(p + vec2(k, 0)).g; c.b = S(p + vec2(k * .92, 0)).b;
    float s = clamp((P.x - p.x) / R.x, -.6, .6);
    return c * (1. - .2 * x - .35 * smoothstep(.8, 1., abs(x))) + pow(max(0., 1. - abs(x - s) / .28), 2.) * .2;
  }
  if (f == 6) { // engraved lines, thick where it is dark
    float l = lum(SL(p, 5.)), y = p.y + sin(p.x / 34.) * 4.; float d = abs(fract(y / 6.) - .5) * 2.;
    return mix(PAPER, BLUE, smoothstep(d - .12, d + .12, 1. - l * 1.45));
  }
  if (f == 7) { float s = 20.; vec2 c = (floor(p / s) + .5) * s, l = abs(fract(p / s) - .5); return SL(c, s) * (1. - .3 * step(.45, max(l.x, l.y))) * 1.12; } // mosaic
  if (f == 8) return PAPER * (1. - vec3(.95,.25,.1) * dots(p, 7., .26, 0)) * (1. - vec3(.1,.9,.3) * dots(p, 7., 1.31, 1)) * (1. - vec3(0.,.1,.9) * dots(p, 7., 0., 2)); // CMYK
  if (f == 9) { // glitch
    float tk = floor(t * 5.), y = floor(p.y / 14.), j = (h1(y + tk) - .5) * step(.72, h1(y * 1.7 + tk)) * 90.;
    return vec3(S(p + vec2(j + 9., 0)).r, S(p + vec2(j, 0)).g, S(p + vec2(j - 9., 0)).b) * (.84 + .16 * sin(p.y * 2.1));
  }
  if (f == 10) { // glass blocks
    float w = 44.; vec2 l = fract((p - vec2(x0, 0)) / w) - .5; vec3 c = S(p - l * w * .95);
    float r = smoothstep(.3, .5, max(abs(l.x), abs(l.y))), s = clamp(-(l.x + l.y) * 1.5, -1., 1.);
    return c + r * max(s, 0.) * .3 - r * max(-s, 0.) * .3;
  }
  float g = (h2(floor(p / 1.5)) - .5) * .5; // riso, two inks
  float l = lum(b) * 1.5 + g; vec3 c = PAPER; c *= mix(vec3(1.), vec3(1., .45, .42), step(l, .95)); return c * mix(vec3(1.), BLUE * 1.1, step(lum(S(p + vec2(3., 2.))) * 1.5 + g, .42));
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, R.y * D - gl_FragCoord.y) / D;
  int i = clamp(int(p.x / R.x * 12.), 0, 11);
  float edge = A[i] * (R.y + 8.) - 4.;
  vec3 c;
  if (p.y < edge) {
    float d = abs(p.x - X) - Q;
    c = clamp(fx(d < 0. ? F1 : F0, p, 0.), 0., 1.);
    if (Q > 0. && abs(d) < 1.5) c = BLUE * 1.3;
  } else c = S(p);
  if (A[i] > .001 && A[i] < .999 && abs(p.y - edge) < 2.) c = BLUE * 1.3; // the wipe
  o = vec4(c, 1.);
}`;

export function createHero(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('hero shader:', gl.getShaderInfoLog(s)); return null; }
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('hero shader:', gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  gl.bindVertexArray(gl.createVertexArray());
  const at = (n) => gl.getUniformLocation(prog, n);
  const U = { T: at('T'), G: at('G'), R: at('R'), P: at('P'), M: at('M'), D: at('D'), K: at('K'), t: at('t'), X: at('X'), Q: at('Q'), A: at('A'), F0: at('F0'), F1: at('F1') };
  gl.uniform1i(U.T, 0); gl.uniform1i(U.G, 1);

  const upload = (unit, source) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, unit ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT);
    return tex;
  };
  const glyphs = document.createElement('canvas');
  glyphs.width = 320; glyphs.height = 52;
  const g = glyphs.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 320, 52);
  g.fillStyle = '#fff'; g.font = '700 46px Consolas, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [...' .:-=+*#%@'].forEach((ch, i) => g.fillText(ch, i * 32 + 16, 28));
  upload(1, glyphs);

  let photo = null, iw = 1, ih = 1, focus = [0.5, 0.4];
  return {
    setPhoto(source, w, h, f = [0.5, 0.4]) { if (photo) gl.deleteTexture(photo); photo = upload(0, source); iw = w; ih = h; focus = f; },
    draw({ on, from, to, origin, spread, time, pointer }) {
      if (!photo) return;
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      const W = Math.round(w * dpr), H = Math.round(h * dpr);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
      const s = Math.max(w / iw, h / ih);
      const ox = (w - iw * s) * focus[0], oy = (h - ih * s) * focus[1];
      gl.uniform2f(U.R, w, h); gl.uniform2f(U.P, pointer[0], pointer[1]); gl.uniform1f(U.D, dpr); gl.uniform1f(U.K, 1 / s); gl.uniform1f(U.t, time);
      gl.uniform4f(U.M, 1 / (iw * s), 1 / (ih * s), -ox / (iw * s), -oy / (ih * s));
      gl.uniform1f(U.X, origin * w); gl.uniform1f(U.Q, spread * w); gl.uniform1fv(U.A, new Float32Array(on)); gl.uniform1i(U.F0, from); gl.uniform1i(U.F1, to);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
