(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))a(i);new MutationObserver(i=>{for(const r of i)if(r.type==="childList")for(const s of r.addedNodes)s.tagName==="LINK"&&s.rel==="modulepreload"&&a(s)}).observe(document,{childList:!0,subtree:!0});function n(i){const r={};return i.integrity&&(r.integrity=i.integrity),i.referrerPolicy&&(r.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?r.credentials="include":i.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function a(i){if(i.ep)return;i.ep=!0;const r=n(i);fetch(i.href,r)}})();const y={image:null,stack:[],selectedId:null,before:!1,zoom:1,tx:0,ty:0,fit:!0,engine:{kind:"none",label:"Starting…",cpu:"",problems:[]},render:{ms:0,count:0,pending:!1},favorites:new Set(JSON.parse(localStorage.getItem("pixellab.favs")||"[]")),presets:[],library:{q:"",group:"all"},busy:null},xt=new Map,W=(e,t)=>(xt.has(e)||xt.set(e,new Set),xt.get(e).add(t),()=>xt.get(e).delete(t)),G=(e,t)=>xt.get(e)?.forEach(n=>n(t));let gn=1;const Jt=()=>"fx"+gn++,Pa=e=>{for(const t of e){const n=parseInt(String(t.id).replace(/\D/g,""),10);n>=gn&&(gn=n+1)}},Ne=()=>y.stack.find(e=>e.id===y.selectedId)||null;function yi(e){y.favorites.has(e)?y.favorites.delete(e):y.favorites.add(e),localStorage.setItem("pixellab.favs",JSON.stringify([...y.favorites])),G("favorites")}async function xi(){if(typeof navigator>"u"||!("gpu"in navigator))return{ok:!1,reason:"WebGPU is not available in this browser (navigator.gpu missing)."};try{let e=await navigator.gpu.requestAdapter({powerPreference:"high-performance"});if(e||(e=await navigator.gpu.requestAdapter()),!e)return{ok:!1,reason:"No WebGPU adapter was returned by the browser."};const t=e.limits.maxTextureDimension2D,n=await e.requestDevice({requiredLimits:{maxTextureDimension2D:t}});let a={};try{a=e.info||await e.requestAdapterInfo?.()||{}}catch{}const i=new Promise(r=>n.lost.then(r));return{ok:!0,adapter:e,device:n,maxTextureSize:t,lost:i,name:[a.vendor,a.architecture,a.description].filter(Boolean).join(" ")||"GPU",software:!!e.isFallbackAdapter||!!a.isFallbackAdapter}}catch(e){return{ok:!1,reason:"WebGPU initialisation failed: "+(e?.message||e)}}}const bn="rgba8unorm",Vn=GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC|GPUTextureUsage.COPY_DST;class vi{constructor(t){this.device=t,this.free=new Map,this.live=new Set,this.views=new WeakMap}key(t,n){return t+"x"+n}acquire(t,n){const a=this.key(t,n),i=this.free.get(a),r=i&&i.length?i.pop():this.device.createTexture({size:[t,n],format:bn,usage:Vn});return this.live.add(r),r}release(t){if(!t||!this.live.has(t))return;this.live.delete(t);const n=this.key(t.width,t.height),a=this.free.get(n)||[];if(a.length>=6){t.destroy();return}a.push(t),this.free.set(n,a)}create(t,n){return this.device.createTexture({size:[t,n],format:bn,usage:Vn})}view(t){let n=this.views.get(t);return n||(n=t.createView(),this.views.set(t,n)),n}trim(t=[]){const n=new Set(t.map(([a,i])=>this.key(a,i)));for(const[a,i]of this.free)n.has(a)||(i.forEach(r=>r.destroy()),this.free.delete(a))}dispose(){this.trim([]),this.live.forEach(t=>t.destroy()),this.live.clear()}}const wi=`// ASCII art. aux = glyph atlas: one row of (ramp glyphs + 4 edge glyphs "| / - \\"), white on black, plus one extra
// pixel row: for glyph i, texel (i*gw) holds the ink of its top-left, top-right, bottom-left quarters and texel
// (i*gw + 1) the bottom-right quarter and the mean.
// p0 cellW px, p1 cellH px, p2 ramp length, p3 colour mode (0 image, 1 two colours, 2 cut out, 3 gradient ink, 4 matrix),
// p4 contrast, p5 brightness, p6 invert, p7 photo behind, p8 edge lines, p9 colour boost, p10 glow, p11 colour wash,
// p12 match shapes, p13 smooth tones, p14 CRT, p15 transparent background, p16 braille.   c0 ink, c1 background, c2 dark ink

fn cellColor(id: vec2<f32>, cell: vec2<f32>) -> vec3<f32> {
  var acc = vec3<f32>(0.0);
  for (var j = 0; j < 3; j = j + 1) {
    for (var i = 0; i < 3; i = i + 1) {
      let o = (vec2<f32>(f32(i), f32(j)) + 0.5) / 3.0;
      acc = acc + S((id + o) * cell / SZ()).rgb;
    }
  }
  return acc / 9.0;
}
/** Mean colour of a sub-rectangle of a cell (o = top-left, e = size, both in cell units). */
fn subColor(id: vec2<f32>, cell: vec2<f32>, o: vec2<f32>, e: vec2<f32>) -> vec3<f32> {
  var acc = vec3<f32>(0.0);
  for (var j = 0; j < 2; j = j + 1) {
    for (var i = 0; i < 2; i = i + 1) {
      let p = o + (vec2<f32>(f32(i), f32(j)) + 0.5) * 0.5 * e;
      acc = acc + S((id + p) * cell / SZ()).rgb;
    }
  }
  return acc * 0.25;
}
fn toneOf(c: vec3<f32>, flip: bool) -> f32 {
  var l = clamp((luma(c) - 0.5) * P(4u) + 0.5 + P(5u), 0.0, 1.0);
  if (flip) { l = 1.0 - l; }
  return l;
}
fn bayer4(p: vec2<f32>) -> f32 {
  let x = u32(p.x) % 4u;
  let y = u32(p.y) % 4u;
  var m = array<f32, 16>(0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (m[y * 4u + x] + 0.5) / 16.0;
}
fn barrel(uv: vec2<f32>, k: f32) -> vec2<f32> {
  let q = uv - 0.5;
  return 0.5 + q * (1.0 + k * dot(q, q) * 0.9);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let crt = P(14u);
  var uv = in.uv;
  if (crt > 0.0) { uv = barrel(in.uv, crt * 0.35); }
  let outside = uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0;
  let cell = vec2<f32>(P(0u), P(1u));
  let px = uv * SZ();
  let id = floor(px / cell);
  let loc = fract(px / cell);
  let base = S(uv);
  let col = cellColor(id, cell);
  let mode = i32(P(3u) + 0.5);
  let n = P(2u);
  // dark ink on light paper: dark areas need the dense glyphs
  var flip = mode == 1 && luma(u.c[1].rgb) > luma(u.c[0].rgb);
  if (P(6u) > 0.5) { flip = !flip; }
  let dith = select(0.0, bayer4(id) - 0.5, P(13u) > 0.5);

  var l = toneOf(col, flip);
  var m = 0.0;
  var halo = 0.0;

  if (P(16u) > 0.5) {
    // braille: a 2 x 4 grid of dots per cell, each dot on where its patch is bright enough
    let sub = vec2<f32>(2.0, 4.0);
    let sid = floor(loc * sub);
    let sl = fract(loc * sub) - 0.5;
    let pc = subColor(id, cell, sid / sub, 1.0 / sub);
    let lv = toneOf(pc, flip);
    let thr = select(0.5, bayer4(id * sub + sid), P(13u) > 0.5);
    let on = select(0.0, 1.0, lv > thr);
    let d = length(sl * vec2<f32>(cell.x / sub.x, cell.y / sub.y)) / (min(cell.x / sub.x, cell.y / sub.y) * 0.5);
    m = on * (1.0 - smoothstep(0.62, 0.82, d));
    halo = on * (1.0 - smoothstep(0.5, 1.5, d)) * 0.5;
  } else {
    var gi = floor(clamp(l + dith / n, 0.0, 1.0) * (n - 0.001));
    let dims = vec2<f32>(textureDimensions(aux));
    let total = n + 4.0;
    let gw = dims.x / total;
    let gh = dims.y - 1.0;
    if (P(12u) > 0.5) {
      // pick the glyph whose four quarters best match the four quarters of this cell
      let t0 = toneOf(subColor(id, cell, vec2<f32>(0.0, 0.0), vec2<f32>(0.5)), flip) + dith * 0.0;
      let t1 = toneOf(subColor(id, cell, vec2<f32>(0.5, 0.0), vec2<f32>(0.5)), flip) + dith * 0.0;
      let t2 = toneOf(subColor(id, cell, vec2<f32>(0.0, 0.5), vec2<f32>(0.5)), flip) + dith * 0.0;
      let t3 = toneOf(subColor(id, cell, vec2<f32>(0.5, 0.5), vec2<f32>(0.5)), flip) + dith * 0.0;
      let tm = (t0 + t1 + t2 + t3) * 0.25 + dith / n;
      let spread = max(max(t0, t1), max(t2, t3)) - min(min(t0, t1), min(t2, t3));
      let sw = 1.6 * smoothstep(0.08, 0.3, spread);
      var best = 1e9;
      let ni = i32(n);
      for (var k = 0; k < ni; k = k + 1) {
        let x0 = i32(f32(k) * gw);
        let a = textureLoad(aux, vec2<i32>(x0, i32(gh)), 0);
        let b = textureLoad(aux, vec2<i32>(x0 + 1, i32(gh)), 0);
        // brightness first; the shape only counts where the cell has an edge or detail
        let pm = (a.r + a.g + a.b + b.r) * 0.25;
        let d0 = (t0 - tm) - (a.r - pm); let d1 = (t1 - tm) - (a.g - pm);
        let d2 = (t2 - tm) - (a.b - pm); let d3 = (t3 - tm) - (b.r - pm);
        let dm = tm - b.g;
        let dist = 4.0 * dm * dm + sw * (d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3);
        if (dist < best) { best = dist; gi = f32(k); }
      }
    }
    if (P(8u) > 0.0) {
      let tl = luma(cellColor(id + vec2<f32>(-1.0, -1.0), cell));
      let t = luma(cellColor(id + vec2<f32>(0.0, -1.0), cell));
      let tr = luma(cellColor(id + vec2<f32>(1.0, -1.0), cell));
      let le = luma(cellColor(id + vec2<f32>(-1.0, 0.0), cell));
      let ri = luma(cellColor(id + vec2<f32>(1.0, 0.0), cell));
      let bl = luma(cellColor(id + vec2<f32>(-1.0, 1.0), cell));
      let bo = luma(cellColor(id + vec2<f32>(0.0, 1.0), cell));
      let br = luma(cellColor(id + vec2<f32>(1.0, 1.0), cell));
      let gx = tr + 2.0 * ri + br - tl - 2.0 * le - bl;
      let gy = bl + 2.0 * bo + br - tl - 2.0 * t - tr;
      if (length(vec2<f32>(gx, gy)) > mix(2.2, 0.35, P(8u))) {
        var a = atan2(gy, gx);
        if (a < 0.0) { a = a + 3.14159265; }
        gi = n + f32(i32(floor(a / 0.78539816 + 0.5)) % 4);
      }
    }
    let inset = 0.5 / cell.x;
    let ymax = (gh - 0.5) / dims.y;
    let gy0 = gh / dims.y;
    m = A(vec2<f32>((gi + clamp(loc.x, inset, 1.0 - inset)) / total, min(loc.y * gy0, ymax))).r;
    // soft bloom around the strokes: two rings of taps inside the same glyph
    if (P(10u) > 0.0) {
      for (var k = 0; k < 16; k = k + 1) {
        let ang = f32(k) * 0.7853982;
        let rad = select(0.1, 0.22, k >= 8);
        let o = clamp(loc + vec2<f32>(cos(ang) / 0.6, sin(ang)) * rad, vec2<f32>(inset, 0.0), vec2<f32>(1.0 - inset, 1.0));
        halo = halo + A(vec2<f32>((gi + o.x) / total, min(o.y * gy0, ymax))).r;
      }
      halo = halo / 16.0;
    }
  }

  let vivid = clamp(mix(vec3<f32>(luma(col)), col, P(9u)), vec3<f32>(0.0), vec3<f32>(1.0));
  var ink = vivid;
  var bg = u.c[1].rgb;
  if (mode == 1) { ink = u.c[0].rgb; }
  if (mode == 3) { ink = mix(u.c[2].rgb, u.c[0].rgb, smoothstep(0.05, 0.95, toneOf(col, false))); }
  if (mode == 4) {
    // falling green streams: each column has a bright head and a fading tail
    let rows = SZ().y / cell.y;
    let speed = 0.35 + hash11(id.x * 3.7) * 0.9;
    let head = fract(hash11(id.x + 11.0) + SEED() * 0.013) * rows * 1.6;
    let tail = (head - id.y) / (rows * 0.55 * speed);
    let trail = select(0.12, pow(clamp(1.0 - tail, 0.0, 1.0), 1.6), tail >= 0.0);
    let isHead = select(0.0, 1.0, tail >= 0.0 && tail < 0.03);
    ink = mix(vec3<f32>(0.0, 0.25, 0.08), vec3<f32>(0.25, 1.0, 0.45), trail) * (0.45 + 0.75 * luma(col));
    ink = mix(ink, vec3<f32>(0.85, 1.0, 0.9), isHead);
    bg = vec3<f32>(0.0, 0.02, 0.01);
  }
  if (mode == 2) { ink = u.c[1].rgb; bg = vivid; }
  if (mode != 2 && mode != 4) { bg = mix(bg, vivid, P(11u) * 0.55); }
  bg = mix(bg, base.rgb, P(7u));
  var c = mix(bg, ink, m);
  let glowC = clamp(ink * halo * P(10u) * 1.8, vec3<f32>(0.0), vec3<f32>(1.0));
  c = 1.0 - (1.0 - c) * (1.0 - glowC);
  var alpha = base.a;
  if (P(15u) > 0.5 && mode != 2) {
    // only the characters (and their glow) stay; the background becomes see-through
    alpha = clamp(max(m, luma(glowC) * 1.5), 0.0, 1.0) * base.a;
    c = 1.0 - (1.0 - ink) * (1.0 - glowC);
  }
  if (crt > 0.0) {
    let sp = in.uv * SZ();
    let scan = 0.5 + 0.5 * sin(sp.y * 3.14159 * 0.75);
    c = c * (1.0 - crt * 0.35 * (1.0 - scan));
    let k = i32(sp.x) % 3;
    var mask = vec3<f32>(1.0, 0.7, 0.7);
    if (k == 1) { mask = vec3<f32>(0.7, 1.0, 0.7); }
    if (k == 2) { mask = vec3<f32>(0.7, 0.7, 1.0); }
    c = c * mix(vec3<f32>(1.0), mask * 1.15, crt * 0.45);
    let q = in.uv - 0.5;
    c = c * (1.0 - crt * 0.9 * dot(q, q));
    if (outside) { c = vec3<f32>(0.0); alpha = select(1.0, 0.0, P(15u) > 0.5); }
  }
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), alpha);
}
`,ki=`// Bevel & Emboss a design (lace, pattern, ornament) over the image.
// aux: R = design mask, G = mask blurred by the bevel size, B = mask blurred for the drop shadow.
// p0 size (fraction of long side), p1 rotation, p2 offset x, p3 offset y, p4 tiled, p5 invert, p6 style (0 inner, 1 emboss),
// p7 bevel size in texels, p8 depth, p9 light angle, p10 light height, p11 highlight opacity, p12 shadow opacity,
// p13 fill (0 colour, 1 image), p14 fill opacity, p15 drop shadow opacity, p16 drop distance (texels), p17 background (0 image, 1 none)
// c0 fill, c1 highlight, c2 shadow
fn tuv(px: vec2<f32>) -> vec2<f32> {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  return rot(P(1u)) * ((px - SZ() * 0.5) / tile) + vec2<f32>(0.5) - vec2<f32>(P(2u), P(3u));
}

fn tex(px: vec2<f32>) -> vec3<f32> {
  var q = tuv(px);
  if (P(4u) > 0.5) { q = fract(q); }
  else if (any(q < vec2<f32>(0.0)) || any(q > vec2<f32>(1.0))) { return vec3<f32>(0.0); }
  var t = A(q).rgb;
  if (P(5u) > 0.5) { t = 1.0 - t; }
  return t;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let px = in.uv * SZ();
  let base = S(in.uv);
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let texel = tile / 1024.0;
  let t = tex(px);
  let mask = t.r;
  if (MODE() == 1) { return vec4<f32>(0.0, 0.0, 0.0, mask); }

  let d = max(texel * 2.0, 0.75);
  let gx = tex(px + vec2<f32>(d, 0.0)).g - tex(px - vec2<f32>(d, 0.0)).g;
  let gy = tex(px + vec2<f32>(0.0, d)).g - tex(px - vec2<f32>(0.0, d)).g;
  let g = vec2<f32>(gx, gy) / (2.0 * d / texel) * max(P(7u), 1.0) * P(8u) * 2.0;
  let n = normalize(vec3<f32>(-g.x, -g.y, 1.0));
  let dir = vec2<f32>(cos(P(9u)), -sin(P(9u)));
  let lt = normalize(vec3<f32>(dir, P(10u)));
  let diff = dot(n, lt) - lt.z;
  let area = select(mask, clamp(max(mask, t.g * 2.0), 0.0, 1.0), P(6u) > 0.5);
  let hi = clamp(diff * 1.8, 0.0, 1.0) * P(11u) * area;
  let lo = clamp(-diff * 1.8, 0.0, 1.0) * P(12u) * area;

  // drop shadow falls away from the light
  let dropA = tex(px + dir * P(16u) * texel).b * P(15u) * (1.0 - mask);

  let layerA = mask * P(14u);
  let fill = select(u.c[0].rgb, base.rgb, P(13u) > 0.5);
  let transparent = P(17u) > 0.5;

  var under = mix(base.rgb, vec3<f32>(0.0), dropA);
  var underA = base.a;
  if (transparent) { under = vec3<f32>(0.0); underA = dropA; }

  var a = layerA + underA * (1.0 - layerA);
  var c = (fill * layerA + under * underA * (1.0 - layerA)) / max(a, 0.0001);
  c = mix(c, u.c[1].rgb, hi);
  c = mix(c, u.c[2].rgb, lo);
  a = max(a, max(hi, lo) * area);
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), a);
}
`,Si=`// Present pass: straight-alpha texture -> premultiplied canvas.
// mode 1 = swap R/B is not needed (canvas format handled by the browser).
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let c = S(in.uv);
  return vec4<f32>(c.rgb * c.a, c.a);
}
`,Pi=`// Blur family. modes: 0 gaussian (2 passes), 1 motion, 2 radial, 3 glow/bloom (3 passes)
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
`,Mi=`// Clipping mask: src = before the effect, aux = after it, msk.a = the element it is clipped to.
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let a = S(in.uv);
  let b = A(in.uv);
  let m = textureSampleLevel(msk, smp, in.uv, 0.0).a;
  let alpha = mix(a.a, b.a, m);
  return vec4<f32>(mix(a.rgb * a.a, b.rgb * b.a, m) / max(alpha, 0.0001), alpha);
}
`,zi=`// CMYK halftone with independent screen angles and ink colours.
// p: 0 size, 1 spacing, 2 angC, 3 angM, 4 angY, 5 angK, 6 contrast, 7 brightness, 8 density
// c0..c3 = ink C M Y K, c4 = paper
fn blur5(uv: vec2<f32>, r: vec2<f32>) -> vec3<f32> {
  return (S(uv).rgb * 2.0 + S(uv + vec2<f32>(r.x, 0.0)).rgb + S(uv - vec2<f32>(r.x, 0.0)).rgb
        + S(uv + vec2<f32>(0.0, r.y)).rgb + S(uv - vec2<f32>(0.0, r.y)).rgb) / 6.0;
}
fn toCMYK(c: vec3<f32>) -> vec4<f32> {
  let k = 1.0 - max(c.r, max(c.g, c.b));
  let d = max(1.0 - k, 1e-4);
  return vec4<f32>((1.0 - c.r - k) / d, (1.0 - c.g - k) / d, (1.0 - c.b - k) / d, k);
}
fn chan(pos: vec2<f32>, sz: vec2<f32>, angDeg: f32, idx: i32) -> f32 {
  let cell = max(P(1u), 2.0);
  let mid = sz * 0.5;
  let R = rot(radians(angDeg));
  let Rt = transpose(R);
  let q = R * (pos - mid);
  let cc = (floor(q / cell) + 0.5) * cell;
  let cpos = Rt * cc + mid;
  let col = blur5(cpos / sz, vec2<f32>(cell * 0.5) / sz);
  var v = toCMYK(col);
  var tone = v.x;
  if (idx == 1) { tone = v.y; }
  if (idx == 2) { tone = v.z; }
  if (idx == 3) { tone = v.w; }
  tone = clamp((tone - 0.5) * P(6u) + 0.5 + P(7u), 0.0, 1.0);
  let r = 0.5 * P(0u) * sqrt(tone) * P(8u);
  return clamp(r - length(q - cc) + 0.5, 0.0, 1.0);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let pos = in.uv * sz;
  let a = S(in.uv).a;
  var col = u.c[4].rgb;
  col = col * mix(vec3<f32>(1.0), u.c[0].rgb, chan(pos, sz, P(2u), 0));
  col = col * mix(vec3<f32>(1.0), u.c[1].rgb, chan(pos, sz, P(3u), 1));
  col = col * mix(vec3<f32>(1.0), u.c[2].rgb, chan(pos, sz, P(4u), 2));
  col = col * mix(vec3<f32>(1.0), u.c[3].rgb, chan(pos, sz, P(5u), 3));
  return vec4<f32>(col, a);
}
`,Ci=`// Colour / stylise. modes: 0 sobel, 1 outline, 2 posterize, 3 solarize, 4 invert, 5 vignette
// sobel:    p0 strength, p1 threshold, p2 invert, p3 width px; c0 edge, c1 background
// outline:  p0 width px, p1 strength, p2 threshold; c0 line colour
// posterize:p0 levels   solarize: p0 threshold, p1 amount   invert: p0 amount
// vignette: p0 amount, p1 size, p2 softness, p3 roundness; c0 colour
fn sobelMag(uv: vec2<f32>, d: vec2<f32>) -> f32 {
  let tl = luma(S(uv + vec2<f32>(-d.x, -d.y)).rgb);
  let t = luma(S(uv + vec2<f32>(0.0, -d.y)).rgb);
  let tr = luma(S(uv + vec2<f32>(d.x, -d.y)).rgb);
  let l = luma(S(uv + vec2<f32>(-d.x, 0.0)).rgb);
  let r = luma(S(uv + vec2<f32>(d.x, 0.0)).rgb);
  let bl = luma(S(uv + vec2<f32>(-d.x, d.y)).rgb);
  let b = luma(S(uv + vec2<f32>(0.0, d.y)).rgb);
  let br = luma(S(uv + vec2<f32>(d.x, d.y)).rgb);
  let gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
  let gy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);
  return sqrt(gx * gx + gy * gy);
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let m = MODE();
  let s = S(uv);
  var outc = s.rgb;
  if (m == 0) {
    let mag = sobelMag(uv, vec2<f32>(max(P(3u), 0.5)) / sz) * P(0u);
    var e = smoothstep(P(1u), P(1u) + 0.15, mag);
    if (P(2u) > 0.5) { e = 1.0 - e; }
    outc = mix(u.c[1].rgb, u.c[0].rgb, e);
  } else if (m == 1) {
    let mag = sobelMag(uv, vec2<f32>(max(P(0u), 0.5)) / sz) * P(1u);
    let e = smoothstep(P(2u), P(2u) + 0.15, mag);
    outc = mix(s.rgb, u.c[0].rgb, e);
  } else if (m == 2) {
    let n = max(P(0u), 2.0);
    outc = floor(s.rgb * n - 0.0001) / (n - 1.0);
    outc = clamp(outc, vec3<f32>(0.0), vec3<f32>(1.0));
  } else if (m == 3) {
    let thr = P(0u);
    let sol = select(s.rgb, 1.0 - s.rgb, s.rgb > vec3<f32>(thr));
    outc = mix(s.rgb, sol, clamp(P(1u), 0.0, 1.0));
  } else if (m == 6) {
    // threshold: p0 level, p1 softness, p2 invert, p3 type (0 luma, 1 per-channel, 2 adaptive), p4 adaptive radius px
    let soft = max(P(1u), 0.002);
    let ty = i32(P(3u) + 0.5);
    var k = vec3<f32>(0.0);
    if (ty == 1) {
      k = smoothstep(vec3<f32>(P(0u) - soft), vec3<f32>(P(0u) + soft), s.rgb);
    } else {
      var lv = P(0u);
      if (ty == 2) {
        let r = max(P(4u), 1.0) / sz;
        var acc = 0.0;
        for (var i = 0; i < 8; i = i + 1) {
          let a = f32(i) * 0.785398;
          acc = acc + luma(S(uv + vec2<f32>(cos(a), sin(a)) * r).rgb) + luma(S(uv + vec2<f32>(cos(a), sin(a)) * r * 2.5).rgb);
        }
        lv = acc / 16.0 + (P(0u) - 0.5) * 0.4;
      }
      k = vec3<f32>(smoothstep(lv - soft, lv + soft, luma(s.rgb)));
    }
    if (P(2u) > 0.5) { k = 1.0 - k; }
    outc = mix(u.c[0].rgb, u.c[1].rgb, k);
  } else if (m == 4) {
    outc = mix(s.rgb, 1.0 - s.rgb, clamp(P(0u), 0.0, 1.0));
  } else {
    var q = (uv - 0.5) * 2.0;
    let asp = sz.x / sz.y;
    let round = clamp(P(3u), 0.0, 1.0);
    q.x = q.x * mix(1.0, asp, round);
    let d = length(q) / max(P(1u), 0.05);
    let soft = max(P(2u), 0.02);
    let v = smoothstep(1.0 - soft, 1.0 + soft * 0.5, d);
    outc = mix(s.rgb, u.c[0].rgb, clamp(v * P(0u), 0.0, 1.0));
  }
  return vec4<f32>(clamp(outc, vec3<f32>(0.0), vec3<f32>(1.0)), s.a);
}
`,Ti=`// Shared prelude: uniform layout, bindings, vertex stage and helpers.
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
`,Ei=`// Composite pass. src = base (stack input), aux = effect result.
// p0 = opacity, mode = blend mode. Straight alpha, alpha follows the effect result.
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let b = S(in.uv);
  let t = A(in.uv);
  let op = clamp(P(0u), 0.0, 1.0);
  let bl = blendF(MODE(), b.rgb, t.rgb);
  return vec4<f32>(mix(b.rgb, bl, op), mix(b.a, t.a, op));
}
`,Li=`// Distortions. modes: 0 wave, 1 ripple, 2 swirl, 3 pixelate, 4 mosaic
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
`,Ii=`// Parallel dithers. modes: 0 bayer, 1 random, 2 blue-noise style (interleaved gradient), 3 pixel (bayer)
// p: 0 bias, 1 matrix size (2/4/8), 2 intensity, 3 pixelSize, 4 levels n, 5 mono,
//    6 kind (0 palette list, 1 gray levels, 2 rgb levels), 7 palette count, 8 spread
// c0.. = palette colours
fn bayerV(x0: u32, y0: u32, bits: u32) -> f32 {
  var v = 0u;
  for (var i = 0u; i < bits; i = i + 1u) {
    let xb = (x0 >> i) & 1u;
    let yb = (y0 >> i) & 1u;
    v = (v << 2u) | (((xb ^ yb) << 1u) | yb);
  }
  let n = f32(1u << (2u * bits));
  return (f32(v) + 0.5) / n - 0.5;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let pos = in.uv * sz;
  let pix = max(floor(P(3u) + 0.5), 1.0);
  let cellI = floor(pos / pix);
  let suv = (cellI + 0.5) * pix / sz;
  let sc = S(suv);
  var c = sc.rgb;
  if (P(5u) > 0.5) { c = vec3<f32>(luma(c)); }
  let m = MODE();
  var t = 0.0;
  if (m == 0 || m == 3) {
    let msz = max(P(1u), 2.0);
    var bits = 1u;
    if (msz > 3.0) { bits = 2u; }
    if (msz > 6.0) { bits = 3u; }
    let ci = vec2<u32>(u32(max(cellI.x, 0.0)), u32(max(cellI.y, 0.0)));
    t = bayerV(ci.x, ci.y, bits);
  } else if (m == 1) {
    t = hash21(cellI + SEED() * 17.13) - 0.5;
  } else {
    let g = cellI + vec2<f32>(SEED() * 3.7, SEED() * 1.3);
    t = fract(52.9829189 * fract(dot(g, vec2<f32>(0.06711056, 0.00583715)))) - 0.5;
  }
  let off = t * P(2u) * P(8u) + P(0u);
  let kind = i32(P(6u) + 0.5);
  var outc = c;
  if (kind == 1) {
    let n = max(P(4u), 2.0);
    let g = luma(c) + off;
    let q = floor(clamp(g, 0.0, 1.0) * (n - 1.0) + 0.5) / (n - 1.0);
    outc = vec3<f32>(q);
  } else if (kind == 2) {
    let n = max(P(4u), 2.0);
    outc = floor(clamp(c + vec3<f32>(off), vec3<f32>(0.0), vec3<f32>(1.0)) * (n - 1.0) + 0.5) / (n - 1.0);
  } else {
    let cnt = i32(P(7u) + 0.5);
    let tgt = c + vec3<f32>(off);
    var best = 1e9;
    var pick = u.c[0].rgb;
    for (var i = 0; i < cnt; i = i + 1) {
      let pc = u.c[i].rgb;
      let d = dot(tgt - pc, tgt - pc);
      if (d < best) { best = d; pick = pc; }
    }
    outc = pick;
  }
  return vec4<f32>(outc, sc.a);
}
`,Ai=`// Emboss / relief. modes: 0 classic, 1 directional, 2 bevel & relief, 3 edge relief, 4 engraving, 5 contour
// p: 0 depth(px), 1 light angle(deg), 2 strength, 3 contrast, 4 keep-colour mix, 5 frequency (px period / levels), 6 elevation
fn Hh(uv: vec2<f32>) -> f32 { return luma(S(uv).rgb); }
fn grad(uv: vec2<f32>, d: vec2<f32>) -> vec2<f32> {
  let tl = Hh(uv + vec2<f32>(-d.x, -d.y));
  let t = Hh(uv + vec2<f32>(0.0, -d.y));
  let tr = Hh(uv + vec2<f32>(d.x, -d.y));
  let l = Hh(uv + vec2<f32>(-d.x, 0.0));
  let r = Hh(uv + vec2<f32>(d.x, 0.0));
  let bl = Hh(uv + vec2<f32>(-d.x, d.y));
  let b = Hh(uv + vec2<f32>(0.0, d.y));
  let br = Hh(uv + vec2<f32>(d.x, d.y));
  let gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
  let gy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);
  return vec2<f32>(gx, gy) * 0.125;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let uv = in.uv;
  let pos = uv * sz;
  let m = MODE();
  let depth = max(P(0u), 0.5);
  let d = vec2<f32>(depth) / sz;
  let a = radians(P(1u));
  let L = vec2<f32>(cos(a), sin(a));
  let base = S(uv);
  let g = grad(uv, d);
  var val = 0.5;
  if (m == 0) {
    val = 0.5 + dot(g, L) * P(2u) * 4.0;
  } else if (m == 1) {
    let h1 = Hh(uv + L * d * 1.5);
    let h0 = Hh(uv - L * d * 1.5);
    val = 0.5 + (h0 - h1) * P(2u) * 1.5;
  } else if (m == 2) {
    let g2 = grad(uv, d * 3.0);
    let n = normalize(vec3<f32>(-g2 * P(2u) * 10.0, 1.0));
    let el = clamp(P(6u), 0.05, 0.95);
    let lv = normalize(vec3<f32>(L * (1.0 - el), el));
    val = 0.5 + (dot(n, lv) - lv.z) * 1.6;
  } else if (m == 3) {
    let mag = clamp(length(g) * P(2u) * 8.0, 0.0, 1.0);
    let dirn = g / max(length(g), 1e-5);
    val = 0.5 + dot(dirn, L) * mag * 0.5 + (mag - 0.1) * 0.0;
  } else if (m == 4) {
    let per = max(P(5u), 2.0);
    let v = dot(pos, vec2<f32>(-L.y, L.x));
    let tri = abs(fract(v / per) - 0.5) * 2.0;
    let dark = 1.0 - clamp((Hh(uv) - 0.5) * P(3u) + 0.5, 0.0, 1.0);
    let aa = 3.0 / per;
    let cov = clamp((dark - tri) / aa + 0.5, 0.0, 1.0);
    val = clamp(1.0 - cov + dot(g, L) * P(2u) * 2.0, 0.0, 1.0);
  } else {
    let lev = max(P(5u), 2.0);
    let h = Hh(uv) * lev;
    let f = abs(fract(h + 0.5) - 0.5);
    let slope = max(length(g) * lev / depth * 2.0, 0.015);
    let line = 1.0 - smoothstep(0.0, slope * P(2u) * 1.2 + 0.01, f);
    val = 1.0 - line;
  }
  if (m != 4) { val = clamp((val - 0.5) * P(3u) + 0.5, 0.0, 1.0); }
  let gray = vec3<f32>(val);
  let colored = clamp(base.rgb * val * 2.0, vec3<f32>(0.0), vec3<f32>(1.0));
  let outc = mix(gray, colored, clamp(P(4u), 0.0, 1.0));
  return vec4<f32>(outc, base.a);
}
`,Oi=`// Glass. modes: 0 fluted (reeded) glass, 1 frosted glass, 2 glass blocks, 3 wavy glass, 4 liquid glass panel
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
`,Di=`// Glitch family. modes: 0 rgb split, 1 chromatic aberration, 2 horizontal displacement,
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
`,Ri=`// Colour grading, one formula shared by colour wheels, split toning and film looks.
// p0..2 lift rgb, p3..5 gamma rgb, p6..8 gain rgb, p9 saturation, p10 contrast, p11 pivot, p12 fade (matte blacks),
// p13 amount (mix with the original), p14 highlight roll-off, p15 shadow saturation, p16 keep brightness (0/1)
fn v3(i: u32) -> vec3<f32> { return vec3<f32>(P(i), P(i + 1u), P(i + 2u)); }

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let s = S(in.uv);
  var c = clamp(s.rgb, vec3<f32>(0.0), vec3<f32>(1.0));
  let L0 = luma(c);
  // contrast around a pivot
  c = P(11u) + (c - P(11u)) * P(10u);
  // lift / gamma / gain (lift moves the shadows, gamma the midtones, gain the highlights)
  let lift = v3(0u);
  let gam = max(v3(3u), vec3<f32>(0.05));
  let gain = v3(6u);
  c = gain * (c + lift * (1.0 - c));
  c = pow(max(c, vec3<f32>(0.0)), 1.0 / gam);
  // saturation, a little less in deep shadows when asked
  let g = luma(c);
  let shadowK = mix(1.0, P(15u), 1.0 - smoothstep(0.0, 0.35, g));
  c = g + (c - g) * P(9u) * shadowK;
  // soft highlight roll-off instead of a hard clip
  let ro = P(14u);
  if (ro > 0.0) {
    let rolled = 0.8 + 0.2 * (1.0 - exp(-(c - 0.8) / 0.2));
    c = select(c, mix(c, rolled, clamp(ro, 0.0, 1.0)), c > vec3<f32>(0.8));
  }
  // matte fade: blacks lift, whites dip a little
  let f = P(12u);
  c = mix(vec3<f32>(f * 0.32), vec3<f32>(1.0 - f * 0.06), clamp(c, vec3<f32>(0.0), vec3<f32>(1.2)));
  if (P(16u) > 0.5) { c = c * (L0 / max(luma(c), 1e-4)); }
  c = mix(s.rgb, c, clamp(P(13u), 0.0, 1.0));
  return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), s.a);
}
`,Gi=`// Gradient map. p: 0 stop count, 1 brightness, 2 contrast, 3 reverse, 4 interpolation (0 linear, 1 smooth, 2 step),
// 5 posterize levels (0 = off), 6 contrast-curve amount. c[i] = (rgb, position)
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let s = S(in.uv);
  var t = clamp((luma(s.rgb) - 0.5) * P(2u) + 0.5 + P(1u), 0.0, 1.0);
  t = mix(t, t * t * (3.0 - 2.0 * t), clamp(P(6u), 0.0, 1.0));
  let pz = P(5u);
  if (pz > 1.5) {
    t = clamp(floor(t * pz - 0.0001) / (pz - 1.0), 0.0, 1.0);
  }
  if (P(3u) > 0.5) { t = 1.0 - t; }
  let n = i32(P(0u) + 0.5);
  var res = u.c[0].rgb;
  if (t > u.c[0].a) {
    res = u.c[n - 1].rgb;
    for (var i = 0; i < n - 1; i = i + 1) {
      let a = u.c[i];
      let b = u.c[i + 1];
      if (t <= b.a) {
        var k = clamp((t - a.a) / max(b.a - a.a, 1e-5), 0.0, 1.0);
        let it = i32(P(4u) + 0.5);
        if (it == 1) { k = k * k * (3.0 - 2.0 * k); }
        if (it == 2) { k = 0.0; }
        res = mix(a.rgb, b.rgb, k);
        break;
      }
    }
  }
  return vec4<f32>(res, s.a);
}
`,qi=`// Halftone family. modes: 0 classic, 1 circular, 2 line, 3 newspaper, 4 wave
// p: 0 size, 1 spacing, 2 angle(deg), 3 contrast, 4 brightness, 5 density,
//    6 patternScale, 7 invert, 8 colorMode (0 ink on paper, 1 colour dots, 2 ink over image), 9 waveAmp
// c0 = ink, c1 = paper
fn blur5(uv: vec2<f32>, r: vec2<f32>) -> vec3<f32> {
  return (S(uv).rgb * 2.0 + S(uv + vec2<f32>(r.x, 0.0)).rgb + S(uv - vec2<f32>(r.x, 0.0)).rgb
        + S(uv + vec2<f32>(0.0, r.y)).rgb + S(uv - vec2<f32>(0.0, r.y)).rgb) / 6.0;
}
fn toneOf(col: vec3<f32>) -> f32 {
  var t = clamp((luma(col) - 0.5) * P(3u) + 0.5 + P(4u), 0.0, 1.0);
  if (P(7u) > 0.5) { return t; }
  return 1.0 - t;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let sz = SZ();
  let pos = in.uv * sz;
  let m = MODE();
  let ps = max(P(6u), 0.1);
  var cell = max(P(1u), 2.0);
  var size = P(0u);
  if (m != 4) { cell = max(P(1u) * ps, 2.0); size = P(0u) * ps; }
  let dens = P(5u);
  let ang = radians(P(2u));
  let mid = sz * 0.5;
  let R = rot(ang);
  let Rt = transpose(R);
  let orig = S(in.uv);
  var cov = 0.0;
  var dotCol = orig.rgb;
  let br = vec2<f32>(cell * 0.5) / sz;

  if (m == 0 || m == 3) {
    let q = R * (pos - mid);
    let ci = floor(q / cell);
    let cc = (ci + 0.5) * cell;
    let cpos = Rt * cc + mid;
    let col = blur5(cpos / sz, br);
    let t = toneOf(col);
    var r = 0.5 * size * sqrt(t) * dens;
    if (m == 3) { r = r * (0.82 + 0.36 * vnoise(pos * 0.45 + SEED())); }
    let d = length(q - cc);
    cov = clamp(r - d + 0.5, 0.0, 1.0);
    dotCol = col;
  } else if (m == 1) {
    let v = pos - mid;
    let rr = length(v);
    let ring = floor(rr / cell);
    let rc = (ring + 0.5) * cell;
    let n = max(floor(6.2831853 * rc / cell), 1.0);
    let th = atan2(v.y, v.x);
    let ai = floor((th / 6.2831853 + 0.5) * n);
    let ca = (ai + 0.5) / n * 6.2831853 - 3.1415927;
    let cc = mid + rc * vec2<f32>(cos(ca), sin(ca));
    let col = blur5(cc / sz, br);
    let t = toneOf(col);
    let r = 0.5 * size * sqrt(t) * dens;
    cov = clamp(r - length(pos - cc) + 0.5, 0.0, 1.0);
    dotCol = col;
  } else {
    var q = R * (pos - mid);
    if (m == 4) {
      let wl = max(cell * 6.0 * ps, 4.0);
      q.y = q.y + cell * P(9u) * sin(q.x / wl * 6.2831853);
    }
    let li = floor(q.y / cell);
    let cy = (li + 0.5) * cell;
    var sp = vec2<f32>(q.x, cy);
    if (m == 4) { sp.y = cy - cell * P(9u) * sin(q.x / max(cell * 6.0 * ps, 4.0) * 6.2831853); }
    let cpos = Rt * sp + mid;
    let col = blur5(cpos / sz, br);
    let t = toneOf(col);
    let th = size * t * dens;
    cov = clamp(th * 0.5 - abs(q.y - cy) + 0.5, 0.0, 1.0);
    dotCol = col;
  }

  let ink = u.c[0].rgb;
  let paper = u.c[1].rgb;
  let cm = i32(P(8u) + 0.5);
  var outc = mix(paper, ink, cov);
  if (cm == 1) { outc = mix(paper, dotCol, cov); }
  if (cm == 2) { outc = mix(orig.rgb, ink, cov); }
  return vec4<f32>(outc, orig.a);
}
`,Bi=`// Lighting. modes: 0 light leak, 1 lens flare, 2 light rays, 3 spotlight, 4 window light, 5 colour gels, 6 sun haze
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
`,Fi=`// Photo adjustments. modes: 0 light & colour, 1 levels, 2 colour mixer (HSL), 3 detail, 4 black & white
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
`,$i=`// mode 0: Color Range (Photoshop-style). MODE 2 = the selection as alpha only (used for clipping).
//   p0 select: 0 sampled colours, 1 reds, 2 yellows, 3 greens, 4 cyans, 5 blues, 6 magentas,
//              7 highlights, 8 midtones, 9 shadows, 10 skin tones
//   p1 fuzziness 0..200   p2 invert   p3 output   p4 added colours (<= 8)   p5 subtracted colours (<= 4)
//   p6 localized clusters   p7 range (fraction of the longer side)   p8..p23 sample positions (uv pairs)
//   c0..c7 added colours, c8..c11 subtracted colours, c12 fill colour
//   output: 0 selection only (image unchanged), 1 delete outside, 2 fill, 3 colour splash,
//           11 grayscale preview, 12 black matte, 13 white matte, 14 quick mask
// mode 1: Invert. p0 channel (0 all, 1 lightness only, 2 red, 3 green, 4 blue), p1 amount.

fn toLab(c: vec3<f32>) -> vec3<f32> {
  let l = select(pow((c + 0.055) / 1.055, vec3<f32>(2.4)), c / 12.92, c <= vec3<f32>(0.04045));
  let xyz = vec3<f32>(
    dot(l, vec3<f32>(0.4124, 0.3576, 0.1805)) / 0.95047,
    dot(l, vec3<f32>(0.2126, 0.7152, 0.0722)),
    dot(l, vec3<f32>(0.0193, 0.1192, 0.9505)) / 1.08883);
  let f = select(pow(xyz, vec3<f32>(1.0 / 3.0)), xyz * 7.787 + 16.0 / 116.0, xyz <= vec3<f32>(0.008856));
  return vec3<f32>(116.0 * f.y - 16.0, 500.0 * (f.x - f.y), 200.0 * (f.y - f.z));
}

fn hsv(c: vec3<f32>) -> vec3<f32> {
  let mx = max(c.r, max(c.g, c.b));
  let mn = min(c.r, min(c.g, c.b));
  let d = mx - mn;
  var h = 0.0;
  if (d > 1e-5) {
    if (mx == c.r) { h = (c.g - c.b) / d; }
    else if (mx == c.g) { h = (c.b - c.r) / d + 2.0; }
    else { h = (c.r - c.g) / d + 4.0; }
  }
  return vec3<f32>(fract(h / 6.0 + 1.0) * 360.0, select(0.0, d / mx, mx > 0.0), mx);
}

// closeness of a colour to a sample: 1 at the sample, falling to 0 at the fuzziness radius (Delta E)
fn near(lab: vec3<f32>, sample: vec3<f32>, f: f32) -> f32 {
  let t = clamp(1.0 - length(lab - toLab(sample)) / (f * 0.5 + 0.75), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

fn hueBand(c: vec3<f32>, centre: f32) -> f32 {
  let h = hsv(c);
  let d = abs(fract((h.x - centre) / 360.0 + 0.5) - 0.5) * 360.0;
  return (1.0 - smoothstep(20.0, 45.0, d)) * smoothstep(0.06, 0.25, h.y) * smoothstep(0.04, 0.18, h.z);
}

fn weight(c: vec3<f32>, uv: vec2<f32>) -> f32 {
  let kind = i32(P(0u) + 0.5);
  let f = P(1u);
  let lum = luma(c);
  if (kind >= 1 && kind <= 6) { return hueBand(c, f32(kind - 1) * 60.0); }
  let soft = f / 200.0 * 0.25 + 0.02;
  if (kind == 7) { return smoothstep(0.75 - soft, 0.75 + soft * 0.5, lum); }
  if (kind == 8) { return 1.0 - smoothstep(0.2, 0.2 + soft * 1.5, abs(lum - 0.5)); }
  if (kind == 9) { return 1.0 - smoothstep(0.25 - soft * 0.5, 0.25 + soft, lum); }
  if (kind == 10) {
    let h = hsv(c);
    let hd = abs(fract((h.x - 25.0) / 360.0 + 0.5) - 0.5) * 360.0;
    return (1.0 - smoothstep(14.0 + f * 0.05, 30.0 + f * 0.1, hd)) * smoothstep(0.1, 0.2, h.y) * (1.0 - smoothstep(0.62, 0.8, h.y)) * smoothstep(0.2, 0.35, h.z);
  }
  // sampled colours (+ localized colour clusters)
  let lab = toLab(c);
  let aspect = SZ() / max(SZ().x, SZ().y);
  let local = P(6u) > 0.5;
  let n = i32(P(4u) + 0.5);
  var w = select(0.0, 1.0, n == 0); // nothing picked yet: everything, so Alt-click can remove colours
  for (var i = 0; i < n; i = i + 1) {
    var k = near(lab, u.c[i].rgb, f);
    if (local) {
      let pos = vec2<f32>(P(8u + u32(i) * 2u), P(9u + u32(i) * 2u));
      k = k * clamp(1.0 - length((uv - pos) * aspect) / max(P(7u), 0.01), 0.0, 1.0);
    }
    w = max(w, k);
  }
  let m = i32(P(5u) + 0.5);
  for (var j = 0; j < m; j = j + 1) { w = w * (1.0 - near(lab, u.c[8 + j].rgb, f)); }
  return w;
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let b = S(in.uv);
  if (MODE() == 1) {
    let ch = i32(P(0u) + 0.5);
    var c = 1.0 - b.rgb;
    if (ch == 1) { c = clamp(b.rgb + vec3<f32>(1.0 - 2.0 * luma(b.rgb)), vec3<f32>(0.0), vec3<f32>(1.0)); }
    if (ch == 2) { c = vec3<f32>(1.0 - b.r, b.g, b.b); }
    if (ch == 3) { c = vec3<f32>(b.r, 1.0 - b.g, b.b); }
    if (ch == 4) { c = vec3<f32>(b.r, b.g, 1.0 - b.b); }
    return vec4<f32>(mix(b.rgb, c, P(1u)), b.a);
  }
  var w = weight(b.rgb, in.uv);
  if (P(2u) > 0.5) { w = 1.0 - w; }
  w = w * step(0.0001, b.a); // nothing is selected where there are no pixels
  if (MODE() == 2) { return vec4<f32>(0.0, 0.0, 0.0, w); }
  let out = i32(P(3u) + 0.5);
  if (out == 1) { return vec4<f32>(b.rgb, b.a * w); }
  if (out == 2) { return vec4<f32>(mix(b.rgb, u.c[12].rgb, w), b.a); }
  if (out == 3) { return vec4<f32>(mix(vec3<f32>(luma(b.rgb)), b.rgb, w), b.a); }
  if (out == 11) { return vec4<f32>(vec3<f32>(w), 1.0); }
  if (out == 12) { return vec4<f32>(b.rgb * w * b.a, 1.0); }
  if (out == 13) { return vec4<f32>(mix(vec3<f32>(1.0), b.rgb, w * b.a), 1.0); }
  if (out == 14) { return vec4<f32>(mix(mix(b.rgb, vec3<f32>(1.0, 0.0, 0.0), 0.5), b.rgb, w), max(b.a, 1.0 - w)); }
  return b;
}
`,Ni=`// Texture Lab. aux = a tileable height map (grey). mode 0 emboss, 1 blend, 2 displace, 3 wear.
// p0 tile size (fraction of long side), p1 rotation rad, p2 offset x, p3 offset y, p4 contrast, p5 invert,
// p6.. per-mode.   c0 paper colour (wear)
fn height(px: vec2<f32>) -> f32 {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let q = rot(P(1u)) * ((px - SZ() * 0.5) / tile) + vec2<f32>(P(2u), P(3u));
  var h = A(fract(q)).r;
  h = clamp((h - 0.5) * P(4u) + 0.5, 0.0, 1.0);
  if (P(5u) > 0.5) { h = 1.0 - h; }
  return h;
}

// all three height channels (sharp, fine, broad) with contrast / invert applied
fn maps(px: vec2<f32>) -> vec3<f32> {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let q = rot(P(1u)) * ((px - SZ() * 0.5) / tile) + vec2<f32>(P(2u), P(3u));
  var h = clamp((A(fract(q)).rgb - 0.5) * P(4u) + 0.5, vec3<f32>(0.0), vec3<f32>(1.0));
  if (P(5u) > 0.5) { h = 1.0 - h; }
  return h;
}

fn slope2(px: vec2<f32>, ch: u32) -> vec2<f32> {
  let tile = max(P(0u) * max(SZ().x, SZ().y), 2.0);
  let d = max(tile / 1024.0 * select(1.5, 7.0, ch == 2u), 0.6);
  return vec2<f32>(
    maps(px + vec2<f32>(d, 0.0))[ch] - maps(px - vec2<f32>(d, 0.0))[ch],
    maps(px + vec2<f32>(0.0, d))[ch] - maps(px - vec2<f32>(0.0, d))[ch]);
}

fn slope(px: vec2<f32>) -> vec2<f32> {
  let d = max(P(0u) * max(SZ().x, SZ().y) / 600.0, 0.5);
  return vec2<f32>(
    height(px + vec2<f32>(d, 0.0)) - height(px - vec2<f32>(d, 0.0)),
    height(px + vec2<f32>(0.0, d)) - height(px - vec2<f32>(0.0, d)));
}

@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let px = in.uv * SZ();
  let base = S(in.uv);
  let m = MODE();

  if (m == 0) { // p6 depth, p7 light angle, p8 light height, p9 strength, p10 gloss, p11 grain tone
    let g = (slope2(px, 1u) * 0.75 + slope2(px, 2u) * 1.6) * P(6u) * 3.2;
    let nr = normalize(vec3<f32>(-g.x, -g.y, 1.0));
    let lt = normalize(vec3<f32>(cos(P(7u)), -sin(P(7u)), P(8u)));
    let diff = clamp(dot(nr, lt) - lt.z, -1.0, 1.0);
    let hv = normalize(lt + vec3<f32>(0.0, 0.0, 1.0));
    let spec = max(pow(max(dot(nr, hv), 0.0), 28.0) - pow(max(hv.z, 0.0), 28.0), 0.0);
    let hs = maps(px);
    let ao = clamp((hs.z - hs.y) * 1.6, 0.0, 0.45) * min(P(9u), 1.0);
    // screen the highlights and multiply the shadows so the photo keeps its colour
    let light = clamp(diff * P(9u) * 1.15, 0.0, 0.8);
    let shade = clamp(-diff * P(9u) * 1.05, 0.0, 0.75);
    var c = 1.0 - (1.0 - base.rgb) * (1.0 - light * (0.35 + 0.65 * base.rgb));
    c = c * (1.0 - shade) * (1.0 - ao);
    c = c + spec * P(10u) * (0.4 + 0.6 * base.rgb);
    c = c * mix(1.0, hs.x * 1.1 + 0.45, P(11u));
    return vec4<f32>(clamp(c, vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
  }

  if (m == 1) { // p6 amount, p7 blend mode
    let h = height(px);
    let c = blendF(i32(P(7u) + 0.5), base.rgb, vec3<f32>(h));
    return vec4<f32>(clamp(mix(base.rgb, c, P(6u)), vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
  }

  if (m == 2) { // p6 distance px
    let g = slope(px);
    return S(in.uv + g * P(6u) / SZ());
  }

  // wear: p6 coverage, p7 softness, p8 amount, p9 cut to transparency
  let th = 1.0 - P(6u);
  let w = smoothstep(th - P(7u) - 0.001, th + P(7u) + 0.001, height(px)) * P(8u);
  if (P(9u) > 0.5) { return vec4<f32>(base.rgb, base.a * (1.0 - w)); }
  return vec4<f32>(mix(base.rgb, u.c[0].rgb, w), base.a);
}
`,_i=`// Text effects. Works on a white/alpha glyph mask. 4 passes:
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
`,Ui=`// Composite a straight-alpha text layer (aux) over the stack input (src), correct for transparent bases.
@fragment
fn fs(in: VO) -> @location(0) vec4<f32> {
  let b = S(in.uv);
  let t = A(in.uv);
  let a = clamp(t.a * P(0u), 0.0, 1.0);
  let tb = mix(t.rgb, blendF(MODE(), b.rgb, t.rgb), b.a);
  let oa = a + b.a * (1.0 - a);
  return vec4<f32>((tb * a + b.rgb * b.a * (1.0 - a)) / max(oa, 0.0001), oa);
}
`,ji=`// Texture & print. modes: 0 film grain, 1 paper grain, 2 riso, 3 xerox, 4 noise overlay, 5 dust & scratches,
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
`,Hi=Object.assign({"./shaders/ascii.wgsl":wi,"./shaders/bevel.wgsl":ki,"./shaders/blit.wgsl":Si,"./shaders/blur.wgsl":Pi,"./shaders/clip.wgsl":Mi,"./shaders/cmyk.wgsl":zi,"./shaders/color.wgsl":Ci,"./shaders/common.wgsl":Ti,"./shaders/composite.wgsl":Ei,"./shaders/distortion.wgsl":Li,"./shaders/dither.wgsl":Ii,"./shaders/emboss.wgsl":Ai,"./shaders/glass.wgsl":Oi,"./shaders/glitch.wgsl":Di,"./shaders/grade.wgsl":Ri,"./shaders/gradient-map.wgsl":Gi,"./shaders/halftone.wgsl":qi,"./shaders/lighting.wgsl":Bi,"./shaders/photo.wgsl":Fi,"./shaders/select.wgsl":$i,"./shaders/texlab.wgsl":Ni,"./shaders/textfx.wgsl":_i,"./shaders/textlayer.wgsl":Ui,"./shaders/texture.wgsl":ji}),nt={};for(const[e,t]of Object.entries(Hi))nt[e.match(/shaders\/(.+)\.wgsl$/)[1]]=t;const Yi=Object.keys(nt).filter(e=>e!=="common");class Vi{constructor(t){this.device=t,this.modules=new Map,this.pipes=new Map,this.bgl=t.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:2,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}},{binding:3,visibility:GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:4,visibility:GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}]}),this.layout=t.createPipelineLayout({bindGroupLayouts:[this.bgl]})}module(t){let n=this.modules.get(t);if(!n){if(!nt[t])throw new Error("Unknown shader: "+t);n=this.device.createShaderModule({label:t,code:nt.common+`
`+nt[t]}),this.modules.set(t,n)}return n}get(t,n=bn){const a=t+":"+n;let i=this.pipes.get(a);if(!i){const r=this.module(t);i=this.device.createRenderPipeline({label:a,layout:this.layout,vertex:{module:r,entryPoint:"vs"},fragment:{module:r,entryPoint:"fs",targets:[{format:n}]},primitive:{topology:"triangle-list"}}),this.pipes.set(a,i)}return i}async validate(){const t=[];for(const n of Yi){const a=await this.module(n).getCompilationInfo();for(const i of a.messages)i.type==="error"&&t.push(`${n}.wgsl: line ${i.lineNum-nt.common.split(`
`).length-1}: ${i.message}`)}return t}}const fe=e=>{e=String(e||"#000000").replace("#",""),e.length===3&&(e=[...e].map(n=>n+n).join(""));const t=parseInt(e,16)||0;return[(t>>16&255)/255,(t>>8&255)/255,(t&255)/255]},jt=(e,t,n)=>"#"+[e,t,n].map(a=>Math.round(Math.min(1,Math.max(0,a))*255).toString(16).padStart(2,"0")).join(""),u=(e,t,n,a,i,r=1,s={})=>({key:e,label:t,type:"range",min:n,max:a,def:i,step:r,...s}),O=(e,t,n)=>({key:e,label:t,type:"color",def:n}),X=(e,t,n,a)=>({key:e,label:t,type:"select",options:n,def:a}),ee=(e,t,n)=>({key:e,label:t,type:"toggle",def:n}),zt=(e,t,n)=>({key:e,label:t,type:"gradient",def:n}),re=(e=1)=>u("seed","Random seed",0,999,e,1),Ma=[[0,"Normal"],[1,"Multiply"],[2,"Screen"],[3,"Overlay"],[4,"Soft Light"],[5,"Hard Light"],[6,"Difference"]],Xi=Ma.slice(0,5),F=(e=[],t=[])=>({p:e,c:t}),Wi=[{id:"adjust",name:"Adjust"},{id:"grade",name:"Colour Grading"},{id:"lighting",name:"Lighting"},{id:"glass",name:"Glass"},{id:"ascii",name:"ASCII"},{id:"texlab",name:"Texture Lab"},{id:"halftone",name:"Halftone"},{id:"dither",name:"Dithering"},{id:"glitch",name:"Glitch"},{id:"gradient",name:"Gradient Map"},{id:"relief",name:"Emboss & Relief"},{id:"texture",name:"Texture & Print"},{id:"blur",name:"Blur & Glow"},{id:"distort",name:"Distortion"},{id:"stylize",name:"Stylize"},{id:"text",name:"Text"}],Xn={gameboy:{colors:["#0f380f","#306230","#8bac0f","#9bbc0f"],spread:.34},cga:{colors:["#000000","#55ffff","#ff55ff","#ffffff"],spread:.55},pico8:{colors:["#000000","#1d2b53","#7e2553","#008751","#ab5236","#5f574f","#c2c3c7","#fff1e8","#ff004d","#ffa300","#ffec27","#00e436","#29adff","#83769c","#ff77a8","#ffccaa"],spread:.28},sepia:{colors:["#1b120b","#4a3322","#8a6a47","#c9a97b","#f3e4c4"],spread:.26},amber:{colors:["#000000","#2b1500","#7a3d00","#d17a00","#ffb000"],spread:.26}},Ki=[["twotone","Two-tone (ink / paper)"],["gray","Grayscale levels"],["rgb","RGB levels"],["gameboy","Game Boy"],["cga","CGA"],["pico8","PICO-8 (16)"],["sepia","Sepia ramp"],["amber","Amber terminal"]];function za(e){const t=Math.max(2,Math.round(e.numColors||2));switch(e.palette){case"gray":return{kind:1,n:t,colors:[],spread:1/(t-1)};case"rgb":return{kind:2,n:t,colors:[],spread:1/(t-1)};case"twotone":return{kind:0,n:2,colors:[fe(e.ink),fe(e.paper)],spread:1};default:{const n=Xn[e.palette]||Xn.gameboy;return{kind:0,n:n.colors.length,colors:n.colors.map(fe),spread:n.spread}}}}function Zi(e){if(e.kind===1){const n=e.n;return(a,i,r,s)=>{const o=(.299*a+.587*i+.114*r)/255,l=Math.round(Math.min(1,Math.max(0,o))*(n-1))/(n-1)*255;s[0]=s[1]=s[2]=l}}if(e.kind===2){const n=e.n,a=i=>Math.round(Math.min(1,Math.max(0,i/255))*(n-1))/(n-1)*255;return(i,r,s,o)=>{o[0]=a(i),o[1]=a(r),o[2]=a(s)}}const t=e.colors.map(n=>[n[0]*255,n[1]*255,n[2]*255]);return(n,a,i,r)=>{let s=1/0,o=0;for(let l=0;l<t.length;l++){const c=t[l],f=(n-c[0])**2+(a-c[1])**2+(i-c[2])**2;f<s&&(s=f,o=l)}r[0]=t[o][0],r[1]=t[o][1],r[2]=t[o][2]}}const Ji=[[1,0,7/16],[-1,1,3/16],[0,1,5/16],[1,1,1/16]],Qi=[[1,0,1/8],[2,0,1/8],[-1,1,1/8],[0,1,1/8],[1,1,1/8],[0,2,1/8]];function es(e,t,n,a){const{algo:i,ps:r,pal:s,bias:o,strength:l,mono:c}=a,f=i==="atkinson"?Qi:Ji,d=Math.ceil(t/r),p=Math.ceil(n/r),g=new Float32Array(d*p*3);for(let h=0;h<p;h++)for(let M=0;M<d;M++){let k=0,P=0,z=0,L=0;const S=Math.min(t,(M+1)*r),w=Math.min(n,(h+1)*r);for(let T=h*r;T<w;T++){let R=(T*t+M*r)*4;for(let D=M*r;D<S;D++,R+=4)k+=e[R],P+=e[R+1],z+=e[R+2],L++}const C=(h*d+M)*3;k/=L,P/=L,z/=L,c&&(k=P=z=.299*k+.587*P+.114*z),g[C]=k,g[C+1]=P,g[C+2]=z}const b=Zi(s),m=new Uint8ClampedArray(d*p*3),v=[0,0,0],x=o*255;for(let h=0;h<p;h++){const M=(h&1)===0;for(let k=0;k<d;k++){const P=M?k:d-1-k,z=(h*d+P)*3,L=g[z]+x,S=g[z+1]+x,w=g[z+2]+x;b(L,S,w,v),m[z]=v[0],m[z+1]=v[1],m[z+2]=v[2];const C=(L-v[0])*l,T=(S-v[1])*l,R=(w-v[2])*l;for(let D=0;D<f.length;D++){const I=M?f[D][0]:-f[D][0],B=P+I,H=h+f[D][1];if(B<0||B>=d||H>=p)continue;const te=f[D][2],lt=(H*d+B)*3;g[lt]+=C*te,g[lt+1]+=T*te,g[lt+2]+=R*te}}}for(let h=0;h<n;h++){const M=h/r|0;let k=h*t*4;for(let P=0;P<t;P++,k+=4){const z=(M*d+(P/r|0))*3;e[k]=m[z],e[k+1]=m[z+1],e[k+2]=m[z+2]}}}const ts=e=>(e=Math.imul(e^e>>>16,73244475),e=Math.imul(e^e>>>16,73244475),((e^e>>>16)>>>0)/4294967296),ns=(e,t,n,a)=>{switch(a){case"red":return e/255;case"sat":{const i=Math.max(e,t,n),r=Math.min(e,t,n);return i===0?0:(i-r)/i}case"hue":{const i=Math.max(e,t,n),r=Math.min(e,t,n),s=i-r;if(s===0)return 0;let o;return i===e?o=((t-n)/s+6)%6:i===t?o=(n-e)/s+2:o=(e-t)/s+4,o/6}default:return(.299*e+.587*t+.114*n)/255}};function as(e,t,n,a){const{lo:i,hi:r,vertical:s,sortBy:o,reverse:l,intensity:c,seed:f}=a,d=new Uint32Array(e.buffer,e.byteOffset,t*n),p=s?t:n,g=s?n:t,b=s?t:1,m=new Float32Array(g),v=new Uint32Array(g),x=new Float64Array(g);for(let h=0;h<p;h++){if(ts(h*7919+f*104729)>c)continue;const M=s?h:h*t;for(let P=0;P<g;P++){const z=(M+P*b)*4;m[P]=(.299*e[z]+.587*e[z+1]+.114*e[z+2])/255}let k=0;for(;k<g;){for(;k<g&&(m[k]<i||m[k]>r);)k++;const P=k;for(;k<g&&m[k]>=i&&m[k]<=r;)k++;const z=k-P;if(z<2)continue;const L=x.subarray(0,z);for(let S=0;S<z;S++){const w=(M+(P+S)*b)*4;v[S]=d[M+(P+S)*b],L[S]=Math.floor(ns(e[w],e[w+1],e[w+2],o)*65535)*65536+S}L.sort();for(let S=0;S<z;S++){const w=L[l?z-1-S:S]%65536;d[M+(P+S)*b]=v[w]}}}}const Wn=Object.assign({}),is=Object.assign({});let kt=null;const Fe={backend:"js",label:"JS CPU engine (Rust WASM package not built)"};async function ss(){const e=Object.keys(Wn)[0];if(!e)return Fe;try{const t=await Wn[e](),n=await Object.values(is)[0]?.();await t.default(n?{module_or_path:n}:void 0),kt=t,Fe.backend="wasm",Fe.label="Rust WASM CPU engine"}catch(t){console.warn("Rust WASM engine failed to load, using JS mirror:",t),Fe.label="JS CPU engine (Rust WASM failed to load)"}return Fe}const os=e=>Float32Array.from(e.colors.flat());function Ca(e,t,n,a,i,r){const s=za(i),o=Math.max(1,Math.round(i.pixelSize*r)),l=!!i.mono,c=i.intensity;kt?kt.process_dither(new Uint8Array(t.buffer,t.byteOffset,t.length),n,a,e==="atkinson"?1:0,o,s.kind,s.n,os(s),i.threshold,c,l,!0):es(t,n,a,{algo:e,ps:o,pal:s,bias:i.threshold,strength:c,mono:l})}const rs=(e,t,n,a,i=1)=>Ca("floyd",e,t,n,a,i),ls=(e,t,n,a,i=1)=>Ca("atkinson",e,t,n,a,i);function cs(e,t,n,a){const i=a.direction==="v";kt?kt.pixel_sort(new Uint8Array(e.buffer,e.byteOffset,e.length),t,n,a.lo,a.hi,i,a.sortBy,!!a.reverse,a.intensity,a.seed|0):as(e,t,n,{lo:a.lo,hi:a.hi,vertical:i,sortBy:a.sortBy,reverse:!!a.reverse,intensity:a.intensity,seed:a.seed|0})}function Ta(e,t,n,a,i,r){if(e==="floyd")rs(t,n,a,i,r);else if(e==="atkinson")ls(t,n,a,i,r);else if(e==="pixelsort")cs(t,n,a,i);else throw new Error("Unknown CPU effect "+e)}const ds=["Arial","Arial Black","Impact","Helvetica","Verdana","Tahoma","Trebuchet MS","Georgia","Times New Roman","Courier New","Comic Sans MS","Palatino Linotype","Segoe UI","Consolas","Brush Script MT","Old English Text MT","sans-serif","serif","monospace","cursive"],yn=/\.(ttf|otf|woff2?)$/i,ue={uploaded:[],system:[],systemLoaded:!1,systemSupported:typeof window<"u"&&"queryLocalFonts"in window},fs=new Set(["sans-serif","serif","monospace","cursive","fantasy"]),Qt=e=>e?fs.has(e)?e:`"${String(e).replace(/"/g,"")}", Impact, "Arial Black", sans-serif`:"sans-serif",us="pixellab-fonts",ps=()=>new Promise((e,t)=>{const n=indexedDB.open(us,1);n.onupgradeneeded=()=>n.result.createObjectStore("fonts",{keyPath:"name"}),n.onsuccess=()=>e(n.result),n.onerror=()=>t(n.error)}),On=async(e,t)=>{try{const n=await ps();return await new Promise((a,i)=>{const r=n.transaction("fonts",e),s=t(r.objectStore("fonts"));r.oncomplete=()=>a(s?.result),r.onerror=()=>i(r.error)})}catch(n){console.warn("font storage unavailable",n);return}};async function Ea(e,t){const n=new FontFace(e,t);await n.load(),document.fonts.add(n),ue.uploaded.includes(e)||ue.uploaded.push(e)}async function La(e){if(!yn.test(e.name))throw new Error(`${e.name}: unsupported font format (use TTF, OTF, WOFF or WOFF2)`);const t=await e.arrayBuffer();let n=e.name.replace(yn,"").replace(/[-_]+/g," ").trim()||"Custom font";try{await Ea(n,t.slice(0))}catch{throw new Error(`${e.name} could not be read as a font`)}return await On("readwrite",a=>a.put({name:n,buffer:t})),G("fonts"),n}async function hs(){const e=await On("readonly",t=>t.getAll());for(const t of e||[])try{await Ea(t.name,t.buffer.slice(0))}catch(n){console.warn("font restore failed",t.name,n)}ue.uploaded.length&&G("fonts")}async function ms(e){ue.uploaded=ue.uploaded.filter(t=>t!==e);for(const t of[...document.fonts])t.family.replace(/"/g,"")===e&&document.fonts.delete(t);await On("readwrite",t=>t.delete(e)),G("fonts")}async function gs(){if(!ue.systemSupported)throw new Error("This browser cannot list installed fonts (needs Chrome or Edge). You can still add font files.");const e=await window.queryLocalFonts();return ue.system=[...new Set(e.map(t=>t.family))].sort((t,n)=>t.localeCompare(n)),ue.systemLoaded=!0,G("fonts"),ue.system.length}function bs(e,t,n,a){const i=new OffscreenCanvas(t,n),r=e.uppercase?String(e.text??"").toUpperCase():String(e.text??""),s={canvas:i,bbox:[.3,.3,.7,.7]};if(!r.trim())return s;const o=i.getContext("2d"),l=r.split(`
`),c=Math.max(2,e.size*a);o.font=`${e.italic?"italic ":""}${e.weight} ${c}px ${Qt(e.font)}`,o.letterSpacing=`${e.spacing*a}px`,o.textBaseline="alphabetic",o.lineJoin="round";const f=l.map(S=>Math.max(0,o.measureText(S).width-e.spacing*a)),d=Math.max(...f,1),p=c*e.lineHeight,g=p*(l.length-1)+c,b=e.x*t,m=e.y*n,v=e.rotation*Math.PI/180;o.translate(b,m),o.rotate(v),o.fillStyle="#fff",o.strokeStyle="#fff",o.lineWidth=Math.max(0,e.thicken||0)*2*a,l.forEach((S,w)=>{const C=e.align==="left"?-d/2:e.align==="right"?d/2-f[w]:-f[w]/2,T=-g/2+c*.8+w*p;o.lineWidth>0&&o.strokeText(S,C,T),o.fillText(S,C,T)});const x=d/2,h=-g/2+c*.1,M=g/2-c*.02;let k=1e9,P=-1e9,z=1e9,L=-1e9;for(const[S,w]of[[-x,h],[x,h],[x,M],[-x,M]]){const C=b+S*Math.cos(v)-w*Math.sin(v),T=m+S*Math.sin(v)+w*Math.cos(v);k=Math.min(k,C),P=Math.max(P,C),z=Math.min(z,T),L=Math.max(L,T)}return s.bbox=[z/n,L/n,k/t,P/t],s}const ys=/^image\/(png|jpe?g|webp|gif|bmp|avif)$/i;async function Dn(e){if(!e)throw new Error("No file");if(!ys.test(e.type)&&!/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(e.name))throw new Error(`Unsupported file type: ${e.type||e.name}. Use JPG, PNG or WebP.`);const t=await createImageBitmap(e,{premultiplyAlpha:"none",colorSpaceConversion:"default"});return{bitmap:t,name:e.name.replace(/\.[^.]+$/,""),w:t.width,h:t.height,type:e.type}}async function qt(e,t){const n=Math.max(e.width,e.height);if(n<=t)return e;const a=t/n;return createImageBitmap(e,{resizeWidth:Math.max(1,Math.round(e.width*a)),resizeHeight:Math.max(1,Math.round(e.height*a)),resizeQuality:"high",premultiplyAlpha:"none"})}async function Kn(){const n=new OffscreenCanvas(1600,1100),a=n.getContext("2d"),i=a.createLinearGradient(0,0,0,1100);i.addColorStop(0,"#15123b"),i.addColorStop(.45,"#c2417a"),i.addColorStop(.72,"#ffb36b"),i.addColorStop(1,"#ffe7b3"),a.fillStyle=i,a.fillRect(0,0,1600,1100);const r=a.createRadialGradient(1600*.62,1100*.55,10,1600*.62,1100*.55,260);r.addColorStop(0,"#fffbe8"),r.addColorStop(.55,"#ffe08a"),r.addColorStop(1,"rgba(255,200,120,0)"),a.fillStyle=r,a.beginPath(),a.arc(1600*.62,1100*.55,260,0,7),a.fill(),a.fillStyle="#fff6d6",a.beginPath(),a.arc(1600*.62,1100*.55,150,0,7),a.fill(),[["#5a2a63",.68,90,1.3],["#3a1c52",.76,110,.9],["#1d1238",.85,80,1.6],["#0d0a22",.94,60,.7]].forEach(([d,p,g,b],m)=>{a.fillStyle=d,a.beginPath(),a.moveTo(0,1100);for(let v=0;v<=1600;v+=8)a.lineTo(v,1100*p+Math.sin(v/140*b+m*2)*g*.5+Math.sin(v/47*b+m)*g*.25);a.lineTo(1600,1100),a.closePath(),a.fill()}),a.fillStyle="rgba(255,255,255,0.85)";for(let d=0;d<90;d++){const p=(d*9301+49297)%1600,g=(d*233280+12345)%600;a.fillRect(p,g*.7,2+d%3,2+d%3)}const o=1600*.22,l=1100*.52,c=a.createRadialGradient(o-20,l-30,10,o,l,130);c.addColorStop(0,"#f6c9a8"),c.addColorStop(1,"#a8644c"),a.fillStyle="#1a1030",a.beginPath(),a.ellipse(o,l+260,230,190,0,Math.PI,0),a.fill(),a.fillStyle=c,a.beginPath(),a.ellipse(o,l,105,135,0,0,7),a.fill(),a.fillStyle="#251538",a.beginPath(),a.ellipse(o,l-70,112,82,0,Math.PI,0),a.fill(),a.strokeStyle="rgba(255,255,255,0.9)",a.lineWidth=6;for(let d=0;d<5;d++)a.beginPath(),a.moveTo(80,90+d*22),a.lineTo(380-d*40,90+d*22),a.stroke();return a.globalCompositeOperation="destination-out",a.beginPath(),a.arc(1600,1100,150,0,7),a.fill(),{bitmap:await createImageBitmap(n,{premultiplyAlpha:"none"}),name:"sample-poster",w:1600,h:1100,type:"image/png"}}async function xs(e=1600,t=1e3,n="transparent"){const a=new OffscreenCanvas(e,t),i=a.getContext("2d");if((n==="white"||n==="black")&&(i.fillStyle=n==="white"?"#fff":"#0b0b0c",i.fillRect(0,0,e,t)),n==="grain"){i.fillStyle="#d9d9dd",i.fillRect(0,0,e,t);const s=(c,f,d,p)=>{const g=i.createRadialGradient(c*e,f*t,0,c*e,f*t,d*Math.max(e,t));g.addColorStop(0,p),g.addColorStop(1,p.replace(/[\d.]+\)$/,"0)")),i.fillStyle=g,i.fillRect(0,0,e,t)};s(.02,.02,.55,"rgba(10,40,255,1)"),s(.98,.08,.45,"rgba(235,190,235,0.9)"),s(0,.6,.45,"rgba(255,120,170,0.95)"),s(.98,.55,.42,"rgba(0,215,215,1)"),s(.1,.98,.5,"rgba(0,130,255,1)"),s(.9,.98,.35,"rgba(120,200,255,0.8)");const o=i.getImageData(0,0,e,t),l=o.data;for(let c=0;c<l.length;c+=4){const f=(Math.random()-.5)*38;l[c]+=f,l[c+1]+=f,l[c+2]+=f}i.putImageData(o,0,0)}return{bitmap:await createImageBitmap(a,{premultiplyAlpha:"none"}),name:"text-canvas",w:e,h:t,type:"image/png"}}const Ht=new Map;let vs=0;async function Rn({bitmap:e,name:t}){const n=await qt(e,1600),a=new OffscreenCanvas(72,72),i=a.getContext("2d"),r=Math.max(72/e.width,72/e.height);i.imageSmoothingQuality="high",i.drawImage(n,(72-e.width*r)/2,(72-e.height*r)/2,e.width*r,e.height*r);const s=URL.createObjectURL(await a.convertToBlob()),o={id:"img"+ ++vs,name:t||"Image",w:e.width,h:e.height,full:e,small:n,thumb:s};return Ht.set(o.id,o),o}const Te=e=>Ht.get(e)||null;function ws(e){const t=new Set(e.map(n=>n.params?.asset));for(const[n,a]of Ht)t.has(n)||(a.full.close(),a.small.close(),URL.revokeObjectURL(a.thumb),Ht.delete(n))}const ks={id:"image",name:"Image",category:"layer",image:!0,params:[{key:"asset",label:"Picture",type:"asset",def:null},u("size","Size",1,400,50,.1,{unit:"%"}),u("rotation","Rotation",-180,180,0,.5,{unit:"°"}),u("corner","Rounded corners",0,50,0,.5,{unit:"%"}),ee("flipX","Flip left to right",!1),ee("flipY","Flip upside down",!1),u("x","Position X",-.5,1.5,.5,.001),u("y","Position Y",-.5,1.5,.5,.001),{key:"frame",label:"",type:"hidden",def:0},{key:"cl",label:"",type:"hidden",def:0},{key:"ct",label:"",type:"hidden",def:0},{key:"cr",label:"",type:"hidden",def:0},{key:"cb",label:"",type:"hidden",def:0}]},vt=(e,t)=>t.image&&Te(e.params.asset)?.name||t.name;function $e(e,t){const n=t.cl||0,a=t.ct||0,i=t.cr||0,r=t.cb||0;return{sx:e.w*n,sy:e.h*a,sw:Math.max(1,e.w*(1-n-i)),sh:Math.max(1,e.h*(1-a-r))}}const on=e=>!!(e.cl||e.ct||e.cr||e.cb);function ot(e,t,n){const a=Te(e.asset);if(!a)return null;const i=$e(a,e),r=e.size/100*t;return{cx:e.x*t,cy:e.y*n,w:r,h:e.frame>0?r*e.frame:r*i.sh/i.sw,a:e.rotation*Math.PI/180}}function Ss(e,t,n,a,i){const r=ot(e,t,n);if(!r)return!1;const s=Math.cos(r.a),o=Math.sin(r.a),l=a-r.cx,c=i-r.cy;return Math.abs(l*s+c*o)<=r.w/2&&Math.abs(c*s-l*o)<=r.h/2}function Zn(e,t,n,a=1,i=!1){const r=Math[i?"max":"min"](t*a/e.w,n*a/e.h);return Math.min(400,Math.max(1,e.w*r*100/t))}function Ps(e,t,n,a=[]){const i=Math.ceil(Math.sqrt(e.length*t/n))||1,r=e.length>1?Math.min(i,e.length):1,s=Math.ceil(e.length/r);return e.map((o,l)=>{const c=Math.floor(l/r),f=c===s-1?e.length-c*r:r;let d=(l%r+.5)/f,p=(c+.5)/s;if(e.length===1)for(;a.some(b=>Math.abs(b.x-d)<.005&&Math.abs(b.y-p)<.005)&&d<.9;)d+=.03,p+=.03;const g=e.length===1?Math.min(1,t*.6/o.w,n*.6/o.h):Math.min(t*.86/r/o.w,n*.86/s/o.h);return{asset:o.id,x:d,y:p,size:Math.min(400,Math.max(1,o.w*g*100/t))}})}let je=null;function Ia(e,t,n){const a=Te(e.asset);(!je||je.width!==t||je.height!==n)&&(je=new OffscreenCanvas(t,n));const i=je.getContext("2d");i.setTransform(1,0,0,1,0,0),i.clearRect(0,0,t,n);const r=ot(e,t,n);i.translate(r.cx,r.cy),i.rotate(r.a),i.scale(e.flipX?-1:1,e.flipY?-1:1),i.imageSmoothingQuality="high",i.save(),(e.corner>0||e.frame>0)&&(i.beginPath(),i.roundRect(-r.w/2,-r.h/2,r.w,r.h,Math.min(r.w,r.h)*(e.corner||0)/100),i.clip());const s=$e(a,e),o=e.frame>0?Math.max(r.w/s.sw,r.h/s.sh):r.w/s.sw,l=s.sw*o,c=s.sh*o,f=l<=s.sw*a.small.width/a.w?a.small:a.full,d=f.width/a.w;return i.drawImage(f,s.sx*d,s.sy*d,s.sw*d,s.sh*d,-l/2,-c/2,l,c),i.restore(),je}const Jn=104;class Gn{constructor(t){this.kind="webgpu",this.dev=t,this.device=t.device,this.tm=new vi(this.device),this.pipes=new Vi(this.device),this.ubuf=this.device.createBuffer({size:Jn*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),this.uarr=new Float32Array(Jn),this.sampler=this.device.createSampler({magFilter:"linear",minFilter:"linear",addressModeU:"clamp-to-edge",addressModeV:"clamp-to-edge"}),this.ctxs=new WeakMap,this.auxCache=new Map,this.canvasFormat=navigator.gpu.getPreferredCanvasFormat(),this.lastError=null,this.maxTextureSize=t.maxTextureSize,this.description=`WebGPU · ${t.name}${t.software?" (software adapter)":""}`}static async create(){const t=await xi();if(!t.ok)return{ok:!1,reason:t.reason};const n=new Gn(t),a=await n.pipes.validate();return a.length&&(console.error(`WGSL compilation problems:
`+a.join(`
`)),n.shaderProblems=a),t.device.addEventListener?.("uncapturederror",i=>{n.lastError=i.error?.message,console.error("WebGPU error:",i.error?.message)}),{ok:!0,engine:n}}makeSource(t){const n=t.width,a=t.height,i=this.tm.create(n,a);return this.device.queue.copyExternalImageToTexture({source:t,flipY:!1},{texture:i,premultipliedAlpha:!1},[n,a]),{w:n,h:a,tex:i}}releaseSource(t){t?.tex?.destroy()}_writeUniforms(t,n,a,i,r,s,o){const l=this.uarr;l.fill(0),l[0]=t,l[1]=n,l[2]=a,l[3]=i,l[4]=r,l[5]=s;const c=o.p||[];for(let d=0;d<Math.min(32,c.length);d++)l[8+d]=+c[d]||0;const f=o.c||[];for(let d=0;d<Math.min(16,f.length);d++){const p=typeof f[d]=="string"?[...fe(f[d]),0]:f[d];l[40+d*4]=p[0],l[41+d*4]=p[1],l[42+d*4]=p[2],l[43+d*4]=p[3]??0}this.device.queue.writeBuffer(this.ubuf,0,l)}_draw(t,n,a,i,r=a){const s=this.device.createBindGroup({layout:this.pipes.bgl,entries:[{binding:0,resource:{buffer:this.ubuf}},{binding:1,resource:this.tm.view(n)},{binding:2,resource:this.tm.view(a)},{binding:3,resource:this.sampler},{binding:4,resource:this.tm.view(r)}]}),o=this.device.createCommandEncoder(),l=o.beginRenderPass({colorAttachments:[{view:this.tm.view(i),loadOp:"clear",storeOp:"store",clearValue:{r:0,g:0,b:0,a:0}}]});l.setPipeline(t),l.setBindGroup(0,s),l.draw(3),l.end(),this.device.queue.submit([o.finish()])}_auxTexture({key:t,make:n}){let a=this.auxCache.get(t);if(a)this.auxCache.delete(t);else{const i=n();a=this.tm.create(i.width,i.height),this.device.queue.copyExternalImageToTexture({source:i},{texture:a},[i.width,i.height])}for(this.auxCache.set(t,a);this.auxCache.size>16;){const[i,r]=this.auxCache.entries().next().value;this.auxCache.delete(i),r.destroy()}return a}_runGpuEffect(t,n,a,i,r){const{def:s,v:o}=t,l=this.pipes.get(s.shader),c=s.u(o,r),f=s.passes||1,d=s.aux?this._auxTexture(s.aux(o,r)):n;let p=n,g=null;for(let b=0;b<f;b++)g=this.tm.acquire(a,i),this._writeUniforms(a,i,o.seed??0,s.mode??0,b,f,c),this._draw(l,p,d,g),p!==n&&this.tm.release(p),p=g;return g}async _runCpuEffect(t,n,a,i,r){const s=await this.readback(n,a,i);Ta(t.def.cpu,s,a,i,t.v,r);const o=this.tm.acquire(a,i);return this.device.queue.writeTexture({texture:o},s,{bytesPerRow:a*4},{width:a,height:i}),o}_runText(t,n,a,i,r,s){const{v:o,def:l}=t,{canvas:c,bbox:f}=bs(o,a,i,r),d=this.tm.acquire(a,i);this.device.queue.copyExternalImageToTexture({source:c},{texture:d},[a,i]);const p=l.u(o,r);p.p[12]=f[0],p.p[13]=f[1],p.p[14]=f[2],p.p[15]=f[3];const g=this.pipes.get("textfx"),b=(k,P,z)=>{const L=this.tm.acquire(a,i);return this._writeUniforms(a,i,o.seed??0,l.mode,k,4,p),this._draw(g,P,z,L),L},m=b(0,d,d);this.tm.release(d);const v=b(1,m,m),x=b(2,v,v);this.tm.release(v);const h=b(3,x,m);this.tm.release(x),this.tm.release(m);const M=this.tm.acquire(a,i);return this._writeUniforms(a,i,0,t.blend,0,1,{p:[t.opacity]}),this._draw(this.pipes.get("textlayer"),n,h,M),s?s(h):this.tm.release(h),M}async _runImage(t,n,a,i,r,s,o=[]){let l=this.tm.acquire(a,i);this.device.queue.copyExternalImageToTexture({source:Ia(t.v,a,i)},{texture:l},[a,i]);for(const f of o){const d=f.def.cpu?await this._runCpuEffect(f,l,a,i,r):this._runGpuEffect(f,l,a,i,r);let p=d;(f.opacity<.999||f.blend!==0)&&(p=this.tm.acquire(a,i),this._writeUniforms(a,i,0,f.blend,0,1,{p:[f.opacity]}),this._draw(this.pipes.get("composite"),l,d,p),this.tm.release(d)),this.tm.release(l),l=p}const c=this.tm.acquire(a,i);return this._writeUniforms(a,i,0,t.blend,0,1,{p:[t.opacity]}),this._draw(this.pipes.get("textlayer"),n,l,c),s?s(l):this.tm.release(l),c}_elementMask(t,n,a,i,r){const{def:s,v:o}=t,l=this.tm.acquire(a,i),c=s.aux?this._auxTexture(s.aux(o,r)):n;return this._writeUniforms(a,i,o.seed??0,s.maskMode,0,1,s.u(o,r)),this._draw(this.pipes.get(s.shader),n,c,l),l}async render(t,n,a={}){const{w:i,h:r}=t,s=Math.max(i,r)/(a.ref||1200);this.device.pushErrorScope("validation");let o=t.tex,l=!1;const c=new Set(n.map(m=>m.clip).filter(Boolean)),f=new Map,d=new Set(n.map(m=>m.id)),p=new Map;for(const m of n){const v=m.clip&&n.find(x=>x.id===m.clip);v?.def.image&&!m.def.text&&!m.def.image&&!c.has(m.id)&&d.has(v.id)&&(p.has(v.id)||p.set(v.id,[]),p.get(v.id).push(m))}const g=new Set([...p.values()].flat());for(const m of n){if(g.has(m)||m.clip&&!f.has(m.clip)||m.def.image&&!Te(m.v.asset))continue;const v=c.has(m.id),x=v?M=>f.set(m.id,M):null;let h;if(m.def.text)h=this._runText(m,o,i,r,s,x);else if(m.def.image)h=await this._runImage(m,o,i,r,s,x,p.get(m.id));else{v&&m.def.maskMode!=null&&f.set(m.id,this._elementMask(m,o,i,r,s));const M=m.def.cpu?await this._runCpuEffect(m,o,i,r,s):this._runGpuEffect(m,o,i,r,s);h=M,(m.opacity<.999||m.blend!==0)&&(h=this.tm.acquire(i,r),this._writeUniforms(i,r,0,m.blend,0,1,{p:[m.opacity]}),this._draw(this.pipes.get("composite"),o,M,h),this.tm.release(M))}if(m.clip){const M=this.tm.acquire(i,r);this._writeUniforms(i,r,0,0,0,1,{}),this._draw(this.pipes.get("clip"),o,h,M,f.get(m.clip)),this.tm.release(h),h=M}l&&this.tm.release(o),o=h,l=!0}f.forEach(m=>this.tm.release(m));const b=await this.device.popErrorScope();return b&&(this.lastError=b.message,console.error("WebGPU validation error:",b.message)),{tex:o,w:i,h:r,owned:l}}keepSizes(t){this.tm.trim(t)}releaseResult(t){t?.owned&&this.tm.release(t.tex)}present(t,n){n.width!==t.w&&(n.width=t.w),n.height!==t.h&&(n.height=t.h);let a=this.ctxs.get(n);a||(a=n.getContext("webgpu"),a.configure({device:this.device,format:this.canvasFormat,alphaMode:"premultiplied"}),this.ctxs.set(n,a)),this._writeUniforms(t.w,t.h,0,0,0,1,{}),this._draw(this.pipes.get("blit",this.canvasFormat),t.tex,t.tex,a.getCurrentTexture())}async readback(t,n,a){const i=Math.ceil(n*4/256)*256,r=this.device.createBuffer({size:i*a,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}),s=this.device.createCommandEncoder();s.copyTextureToBuffer({texture:t},{buffer:r,bytesPerRow:i,rowsPerImage:a},[n,a]),this.device.queue.submit([s.finish()]),await r.mapAsync(GPUMapMode.READ);const o=new Uint8Array(r.getMappedRange()),l=new Uint8ClampedArray(n*a*4);for(let c=0;c<a;c++)l.set(o.subarray(c*i,c*i+n*4),c*n*4);return r.unmap(),r.destroy(),l}async toImageData(t){return new ImageData(await this.readback(t.tex,t.w,t.h),t.w,t.h)}dispose(){this.auxCache.forEach(t=>t.destroy()),this.auxCache.clear(),this.tm.dispose(),this.ubuf.destroy()}}const Ms=e=>e<0?0:e>255?255:e,xn=(e,t,n)=>.299*e+.587*t+.114*n,Ct=(e,t,n)=>{let a=Math.imul(e*374761393+t*668265263+n*2147483647,1274126177);return a=Math.imul(a^a>>>13,1274126177),((a^a>>>16)>>>0)/4294967296},zs=(e,t,n)=>{const a=[...e].sort((i,r)=>i.pos-r.pos).map(i=>({pos:i.pos,c:fe(i.color)}));if(t<=a[0].pos)return a[0].c;for(let i=0;i<a.length-1;i++)if(t<=a[i+1].pos){let r=Math.min(1,Math.max(0,(t-a[i].pos)/Math.max(1e-5,a[i+1].pos-a[i].pos)));return+n==1&&(r=r*r*(3-2*r)),+n==2&&(r=0),a[i].c.map((s,o)=>s+(a[i+1].c[o]-s)*r)}return a[a.length-1].c},He=e=>(t,n,a,i)=>{const r=e==="duo"?[{pos:0,color:i.shadow},{pos:1,color:i.highlight}]:e==="tri"?[{pos:0,color:i.shadow},{pos:i.midPos,color:i.mid},{pos:1,color:i.highlight}]:i.stops,s=new Uint8ClampedArray(256*3);for(let o=0;o<256;o++){let l=Math.min(1,Math.max(0,(o/255-.5)*i.contrast+.5+i.brightness));l=l+(l*l*(3-2*l)-l)*(i.curve??0),(i.posterize??0)>1.5&&(l=Math.floor(l*i.posterize-1e-4)/(i.posterize-1)),i.reverse&&(l=1-l);const c=zs(r,Math.min(1,Math.max(0,l)),i.interp);s.set([c[0]*255,c[1]*255,c[2]*255],o*3)}for(let o=0;o<t.length;o+=4){const l=Math.round(xn(t[o],t[o+1],t[o+2]))*3;t[o]=s[l],t[o+1]=s[l+1],t[o+2]=s[l+2]}},ct=(e,t,n,a,i,r)=>{const s=new Uint8ClampedArray(e);for(let o=0;o<n;o++)for(let l=0;l<t;l++){const c=Math.min(t-1,Math.max(0,Math.round(l-a))),f=Math.min(n-1,Math.max(0,Math.round(o-i)));e[(o*t+l)*4+r]=s[(f*t+c)*4+r]}},Cs=(e,t,n,a)=>{if(a=Math.max(0,Math.round(a)),!a)return;const i=new Float32Array(t*n*4);for(let r=0;r<3;r++){for(let s=0;s<n;s++)for(let o=0;o<4;o++){let l=0,c=0;for(let f=-a;f<=a;f++){const d=Math.min(t-1,Math.max(0,f));l+=e[(s*t+d)*4+o],c++}for(let f=0;f<t;f++){i[(s*t+f)*4+o]=l/c;const d=Math.min(t-1,f+a+1),p=Math.max(0,f-a);l+=e[(s*t+d)*4+o]-e[(s*t+p)*4+o]}}for(let s=0;s<t;s++)for(let o=0;o<4;o++){let l=0,c=0;for(let f=-a;f<=a;f++){const d=Math.min(n-1,Math.max(0,f));l+=i[(d*t+s)*4+o],c++}for(let f=0;f<n;f++){e[(f*t+s)*4+o]=l/c;const d=Math.min(n-1,f+a+1),p=Math.max(0,f-a);l+=i[(d*t+s)*4+o]-i[(p*t+s)*4+o]}}}},Ts=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],Bt={"grad-duo":He("duo"),"grad-tri":He("tri"),"grad-multi":He("multi"),"grad-reverse":He("multi"),"grad-poster":He("multi"),"grad-contrast":He("multi"),"glitch-rgb":(e,t,n,a,i)=>{const r=a.direction*Math.PI/180,s=Math.cos(r)*i,o=Math.sin(r)*i;ct(e,t,n,s*a.rOff,o*a.rOff,0),ct(e,t,n,s*a.gOff,o*a.gOff,1),ct(e,t,n,s*a.bOff,o*a.bOff,2)},"glitch-chroma":(e,t,n,a,i)=>{ct(e,t,n,a.rOff*i,0,0),ct(e,t,n,a.bOff*i,0,2)},"glitch-hdisp":(e,t,n,a,i)=>{const r=new Uint8ClampedArray(e);for(let s=0;s<n;s++){const o=Math.floor(s/n*a.slices);if(Ct(o,1,a.seed)>a.intensity)continue;const l=Math.round((Ct(o,2,a.seed)-.5)*2*a.strength*i);for(let c=0;c<t;c++){const f=Math.min(t-1,Math.max(0,c-l));for(let d=0;d<3;d++)e[(s*t+c)*4+d]=r[(s*t+f)*4+d]}}},"glitch-scan":(e,t,n,a,i)=>{const r=Math.max(1.5,a.scanFreq*i);for(let s=0;s<n;s++){const o=1-a.intensity*(1-(.5+.5*Math.sin(s/r*Math.PI*2)));for(let l=0;l<t;l++){const c=(s*t+l)*4;e[c]*=o,e[c+1]*=o,e[c+2]*=o}}},"glitch-noise":(e,t,n,a,i)=>{const r=Math.max(1,Math.round(a.strength*i));for(let s=0;s<n;s++)for(let o=0;o<t;o++){const l=(Ct(o/r|0,s/r|0,a.seed)-.5)*a.noise*255,c=(s*t+o)*4;e[c]+=l,e[c+1]+=l,e[c+2]+=l}},"dither-bayer":(e,t,n,a,i)=>{const r=Math.max(1,Math.round(a.pixelSize*i)),s=Math.max(2,Math.round(a.numColors));for(let o=0;o<n;o++)for(let l=0;l<t;l++){const c=(Ts[((o/r|0)&3)*4+((l/r|0)&3)]+.5)/16-.5,f=(o*t+l)*4,d=xn(e[f],e[f+1],e[f+2])/255+c*a.intensity*(a.palette==="gray"?1/(s-1):1)+a.threshold,p=a.palette==="gray"?Math.round(Math.min(1,Math.max(0,d))*(s-1))/(s-1):d>.5?1:0,g=fe(a.ink),b=fe(a.paper);for(let m=0;m<3;m++)e[f+m]=(a.palette==="gray"?p:g[m]+(b[m]-g[m])*p)*255}},"halftone-classic":(e,t,n,a,i)=>{const r=Math.max(2,a.spacing*i*a.patternScale),s=a.angle*Math.PI/180,o=Math.cos(s),l=Math.sin(s),c=fe(a.ink).map(p=>p*255),f=fe(a.paper).map(p=>p*255),d=new Uint8ClampedArray(e);for(let p=0;p<n;p++)for(let g=0;g<t;g++){const b=o*g+l*p,m=-l*g+o*p,v=(Math.floor(b/r)+.5)*r,x=(Math.floor(m/r)+.5)*r,h=Math.min(t-1,Math.max(0,Math.round(o*v-l*x))),k=(Math.min(n-1,Math.max(0,Math.round(l*v+o*x)))*t+h)*4;let P=Math.min(1,Math.max(0,(xn(d[k],d[k+1],d[k+2])/255-.5)*a.contrast+.5+a.brightness));P=a.invert?P:1-P;const z=.5*a.size*i*a.patternScale*Math.sqrt(P)*a.density,L=Math.min(1,Math.max(0,z-Math.hypot(b-v,m-x)+.5)),S=(p*t+g)*4;for(let w=0;w<3;w++)e[S+w]=f[w]+(c[w]-f[w])*L}},"blur-gauss":(e,t,n,a,i)=>Cs(e,t,n,a.radius*i/2.4),"dist-pixelate":(e,t,n,a,i)=>{const r=Math.max(1,Math.round(a.size*i)),s=new Uint8ClampedArray(e);for(let o=0;o<n;o++)for(let l=0;l<t;l++){const c=Math.min(t-1,Math.floor(l/r)*r+(r>>1)),d=(Math.min(n-1,Math.floor(o/r)*r+(r>>1))*t+c)*4,p=(o*t+l)*4;e[p]=s[d],e[p+1]=s[d+1],e[p+2]=s[d+2]}},posterize:(e,t,n,a)=>{const i=a.levels;for(let r=0;r<e.length;r+=4)for(let s=0;s<3;s++)e[r+s]=Math.floor(e[r+s]/255*i-1e-4)/(i-1)*255},solarize:(e,t,n,a)=>{const i=a.threshold*255;for(let r=0;r<e.length;r+=4)for(let s=0;s<3;s++)e[r+s]>i&&(e[r+s]=e[r+s]+(255-2*e[r+s])*a.amount)},invert:(e,t,n,a)=>{for(let i=0;i<e.length;i+=4)for(let r=0;r<3;r++)e[i+r]=e[i+r]+(255-2*e[i+r])*a.amount},vignette:(e,t,n,a)=>{const i=fe(a.color).map(r=>r*255);for(let r=0;r<n;r++)for(let s=0;s<t;s++){const o=(s/t-.5)*2*(1+(t/n-1)*a.roundness),l=(r/n-.5)*2,c=Math.hypot(o,l)/a.size,f=Math.min(1,Math.max(0,(c-(1-a.softness))/(a.softness*1.5)))*a.amount,d=(r*t+s)*4;for(let p=0;p<3;p++)e[d+p]+=(i[p]-e[d+p])*f}},"tex-film":(e,t,n,a,i)=>{const r=Math.max(1,Math.round(a.grain*i));for(let s=0;s<n;s++)for(let o=0;o<t;o++){const l=(Ct(o/r|0,s/r|0,a.seed)-.5)*a.intensity*120,c=(s*t+o)*4;e[c]+=l,e[c+1]+=l,e[c+2]+=l}},"tex-noise":(e,t,n,a,i)=>Bt["tex-film"](e,t,n,{...a,intensity:a.intensity},i)},Qn=(e,t,n)=>{t/=255,n/=255;let a;switch(e){case 1:a=t*n;break;case 2:a=1-(1-t)*(1-n);break;case 3:a=t<.5?2*t*n:1-2*(1-t)*(1-n);break;case 4:{const i=t<=.25?((16*t-12)*t+4)*t:Math.sqrt(t);a=n<=.5?t-(1-2*n)*t*(1-t):t+(2*n-1)*(i-t);break}case 5:a=n<.5?2*t*n:1-2*(1-t)*(1-n);break;case 6:a=Math.abs(t-n);break;default:a=n}return a*255};class Es{constructor(){this.kind="canvas2d",this.description="Canvas 2D fallback (WebGPU unavailable) - reduced effect set",this.maxTextureSize=8192,this.ctxs=new WeakMap}supports(t,n){return!!Bt[t]||!!n?.cpu||!!n?.image}makeSource(t){const a=new OffscreenCanvas(t.width,t.height).getContext("2d",{willReadFrequently:!0});a.drawImage(t,0,0);const i=a.getImageData(0,0,t.width,t.height);return{w:i.width,h:i.height,data:i.data}}releaseSource(){}async render(t,n,a={}){const{w:i,h:r}=t,s=Math.max(i,r)/(a.ref||1200);n=n.filter(l=>!l.clip);let o=new Uint8ClampedArray(t.data);for(const l of n){const c=new Uint8ClampedArray(o);if(l.def.image){if(!Te(l.v.asset))continue;const f=Ia(l.v,i,r).getContext("2d").getImageData(0,0,i,r).data;for(let d=0;d<f.length;d+=4){const p=f[d+3]/255*l.opacity,g=o[d+3]/255,b=p+g*(1-p);if(p){for(let m=0;m<3;m++){const v=f[d+m]+(Qn(l.blend,o[d+m],f[d+m])-f[d+m])*g;c[d+m]=(v*p+o[d+m]*g*(1-p))/b}c[d+3]=b*255}}o=c;continue}if(l.def.cpu)Ta(l.def.cpu,c,i,r,l.v,s);else if(Bt[l.def.id])Bt[l.def.id](c,i,r,l.v,s);else continue;if(l.opacity<.999||l.blend!==0)for(let f=0;f<c.length;f+=4)for(let d=0;d<3;d++){const p=Qn(l.blend,o[f+d],Ms(c[f+d]));c[f+d]=o[f+d]+(p-o[f+d])*l.opacity}o=c,await new Promise(f=>setTimeout(f,0))}return{data:o,w:i,h:r,owned:!1}}releaseResult(){}present(t,n){n.width=t.w,n.height=t.h;let a=this.ctxs.get(n);a||(a=n.getContext("2d"),this.ctxs.set(n,a)),a.putImageData(new ImageData(t.data,t.w,t.h),0,0)}async toImageData(t){return new ImageData(new Uint8ClampedArray(t.data),t.w,t.h)}dispose(){}}const Ls=(e={})=>[u("size","Dot size",2,40,e.size??9,.5,{unit:"px"}),u("spacing","Dot spacing",3,60,e.spacing??10,.5,{unit:"px"}),u("angle","Angle",0,180,e.angle??45,1,{unit:"°"}),u("contrast","Contrast",.2,3,1.2,.05),u("brightness","Brightness",-.5,.5,0,.01),u("density","Density",.2,1.6,1,.01),u("patternScale",e.scaleLabel??"Pattern scale",.3,3,1,.05),ee("invert","Invert",!1),X("colorMode","Color mode",[[0,"Ink on paper"],[1,"Original colours"],[2,"Ink over image"]],e.colorMode??0),O("ink","Ink",e.ink??"#141414"),O("paper","Paper",e.paper??"#f1ebdc")],Is=(e,t)=>F([e.size*t,e.spacing*t,e.angle,e.contrast,e.brightness,e.density,e.patternScale,e.invert?1:0,+e.colorMode,e.waveAmp??.5],[e.ink,e.paper]),dt=(e,t,n,a={},i=[])=>({id:e,name:t,category:"halftone",shader:"halftone",mode:n,passes:1,params:[...Ls(a),...i],u:Is}),As=(e,t)=>F([e.size*t,e.spacing*t,e.angC,e.angM,e.angY,e.angK,e.contrast,e.brightness,e.density],[e.inkC,e.inkM,e.inkY,e.inkK,e.paper]),Os=[dt("halftone-classic","Classic Halftone",0),{id:"halftone-cmyk",name:"CMYK Halftone",category:"halftone",shader:"cmyk",mode:0,passes:1,params:[u("size","Dot size",2,40,9,.5,{unit:"px"}),u("spacing","Dot spacing",3,60,9,.5,{unit:"px"}),u("angC","Cyan angle",0,180,15,1,{unit:"°"}),u("angM","Magenta angle",0,180,75,1,{unit:"°"}),u("angY","Yellow angle",0,180,0,1,{unit:"°"}),u("angK","Black angle",0,180,45,1,{unit:"°"}),u("contrast","Contrast",.2,3,1.1,.05),u("brightness","Brightness",-.5,.5,0,.01),u("density","Density",.2,1.6,1,.01),O("inkC","Cyan ink","#00aeef"),O("inkM","Magenta ink","#ec008c"),O("inkY","Yellow ink","#fff200"),O("inkK","Black ink","#1a1a1a"),O("paper","Paper","#f7f3e8")],u:As},dt("halftone-circular","Circular Halftone",1,{spacing:12,size:11}),dt("halftone-line","Line Halftone",2,{spacing:9,size:9,angle:30}),dt("halftone-news","Newspaper Print",3,{ink:"#1b1a17",paper:"#e9e1cd",spacing:7,size:7}),dt("halftone-wave","Wave Halftone",4,{spacing:10,size:9,angle:0,scaleLabel:"Wavelength scale"},[u("waveAmp","Wave amount",0,2,.6,.01)])],Aa=(e={})=>[u("threshold","Threshold",-.5,.5,0,.01),...e.matrix?[X("matrix","Matrix size",[[2,"2 × 2"],[4,"4 × 4"],[8,"8 × 8"]],4)]:[],u("intensity","Intensity",0,1.5,1,.01),u("pixelSize","Pixel size",1,32,e.pixelSize??1,1,{unit:"px"}),X("palette","Colour palette",Ki,e.palette??"twotone"),u("numColors","Number of colours",2,16,4,1),ee("mono","Monochrome",e.mono??!1),O("ink","Ink (two-tone)","#0e0e10"),O("paper","Paper (two-tone)","#f3eee2"),...e.seed?[re()]:[]],Ds=(e,t)=>{const n=za(e),a=Math.max(1,Math.round(e.pixelSize*t));return F([e.threshold,e.matrix??4,e.intensity,a,n.n,e.mono?1:0,n.kind,n.colors.length,n.spread],n.colors.map(i=>[i[0],i[1],i[2],0]))},Tt=(e,t,n,a={})=>({id:e,name:t,category:"dither",shader:"dither",mode:n,passes:1,params:Aa(a),u:Ds}),ea=(e,t,n,a={})=>({id:e,name:t,category:"dither",cpu:n,params:Aa({...a,matrix:!1}),u:()=>F()}),Rs=[ea("dither-fs","Floyd-Steinberg","floyd",{mono:!0}),Tt("dither-bayer","Bayer Ordered",0,{matrix:!0,mono:!0}),ea("dither-atkinson","Atkinson","atkinson",{mono:!0}),Tt("dither-random","Random Dither",1,{seed:!0,mono:!0}),Tt("dither-blue","Blue Noise Dither",2,{seed:!0,mono:!0}),Tt("dither-pixel","Pixel Dither",3,{matrix:!0,pixelSize:6,palette:"gameboy"})],Gs=(e,t)=>F([(e.rOff??e.split??0)*t,(e.gOff??0)*t,(e.bOff??-(e.split??0))*t,e.direction??0,e.slices??20,(e.strength??0)*t,(e.scanFreq??4)*t,e.noise??0,e.intensity??.5]),Oe=(e,t,n,a)=>({id:e,name:t,category:"glitch",shader:"glitch",mode:n,passes:1,params:a,u:Gs}),ta=(e,t,n)=>[u("rOff","Red offset",-80,80,e,.5,{unit:"px"}),u("gOff","Green offset",-80,80,t,.5,{unit:"px"}),u("bOff","Blue offset",-80,80,n,.5,{unit:"px"})],qs=[Oe("glitch-rgb","RGB Split",0,[...ta(10,0,-10),u("direction","Direction",0,360,0,1,{unit:"°"})]),Oe("glitch-chroma","Chromatic Aberration",1,ta(8,0,-8)),Oe("glitch-hdisp","Horizontal Displacement",2,[u("slices","Slice count",2,200,28,1),u("strength","Displacement strength",0,300,50,1,{unit:"px"}),u("intensity","Glitch intensity",0,1,.45,.01),u("split","Colour split",0,30,4,.5,{unit:"px"}),re(3)]),Oe("glitch-vdisp","Vertical Displacement",3,[u("slices","Slice count",2,200,20,1),u("strength","Displacement strength",0,300,40,1,{unit:"px"}),u("intensity","Glitch intensity",0,1,.4,.01),u("split","Colour split",0,30,3,.5,{unit:"px"}),re(5)]),Oe("glitch-scan","Scanlines",4,[u("scanFreq","Scanline period",2,40,4,.5,{unit:"px"}),u("intensity","Glitch intensity",0,1,.55,.01)]),Oe("glitch-noise","Digital Noise",5,[u("noise","Noise amount",0,1,.35,.01),u("strength","Noise block size",1,24,2,1,{unit:"px"}),u("intensity","Glitch intensity",0,1,.3,.01),re(7)]),{id:"glitch-sort",name:"Pixel Sorting",category:"glitch",cpu:"pixelsort",u:()=>F(),params:[u("lo","Lower threshold",0,1,.22,.01),u("hi","Upper threshold",0,1,.85,.01),X("direction","Direction",[["h","Horizontal"],["v","Vertical"]],"h"),X("sortBy","Sort by",[["luma","Brightness"],["hue","Hue"],["red","Red"],["sat","Saturation"]],"luma"),ee("reverse","Reverse order",!1),u("intensity","Glitch intensity",0,1,.8,.01),re(11)]},Oe("glitch-vhs","VHS Distortion",6,[u("strength","Displacement strength",0,80,14,.5,{unit:"px"}),u("split","Colour bleed",0,20,4,.5,{unit:"px"}),u("scanFreq","Scanline period",2,20,3,.5,{unit:"px"}),u("noise","Noise amount",0,1,.22,.01),u("intensity","Glitch intensity",0,1,.65,.01),re(2)])],Bs=e=>{let t;return e._mode==="duo"?t=[{pos:0,color:e.shadow},{pos:1,color:e.highlight}]:e._mode==="tri"?t=[{pos:0,color:e.shadow},{pos:e.midPos,color:e.mid},{pos:1,color:e.highlight}]:e._mode==="preset"?t=vn[e.palette]||vn.sunset:t=e.stops,[...t].sort((n,a)=>n.pos-a.pos).slice(0,8)},Fs=e=>{const t=Bs(e);return F([t.length,e.brightness,e.contrast,e.reverse?1:0,+e.interp,e.posterize??0,e.curve??0],t.map(n=>[...fe(n.color),n.pos]))},ve=e=>e.map((t,n)=>({pos:n/(e.length-1),color:t})),vn={sunset:ve(["#0b0a2e","#7a1fa2","#ff4e50","#ffe29a"]),fire:ve(["#000000","#5a0a00","#e03c00","#ffd23f","#ffffff"]),ocean:ve(["#02111f","#0b4f6c","#1fa2c9","#a8f0e8"]),thermal:ve(["#000428","#2a00a8","#c8179a","#ff8a00","#ffff6a","#ffffff"]),neon:ve(["#0d0221","#541388","#f72585","#00f5d4"]),forest:ve(["#0b1d0e","#2d5a27","#8fb339","#f1f7c8"]),gold:ve(["#120a00","#6b4200","#d9a520","#fff3b0"]),mono:ve(["#000000","#ffffff"]),infrared:ve(["#00001a","#6a00f4","#ff006e","#ffbe0b","#fffbe6"]),vintage:ve(["#2b2118","#7a5c3e","#c9a97b","#f3e4c4"])},De=(e={})=>[u("brightness","Brightness",-.5,.5,0,.01),u("contrast","Contrast",.2,3,e.contrast??1,.01),X("interp","Interpolation",[[0,"Linear"],[1,"Smooth"],[2,"Stepped"]],0),ee("reverse","Reverse gradient",e.reverse??!1)],Re=(e,t,n,a)=>({id:e,name:t,category:"gradient",shader:"gradient-map",mode:0,passes:1,params:a,u:(i,r)=>Fs({...i,_mode:n})}),$s=[{pos:0,color:"#0b0a2e"},{pos:.35,color:"#7a1fa2"},{pos:.65,color:"#ff4e50"},{pos:1,color:"#ffe29a"}],Ns=[Re("grad-preset","Preset Gradient Map","preset",[X("palette","Palette",Object.keys(vn).map(e=>[e,e[0].toUpperCase()+e.slice(1)]),"thermal"),...De()]),Re("grad-duo","Duotone","duo",[O("shadow","Shadow colour","#1b1464"),O("highlight","Highlight colour","#ffd6a5"),...De()]),Re("grad-tri","Tritone","tri",[O("shadow","Shadow colour","#0d1b3d"),O("mid","Midtone colour","#c2185b"),O("highlight","Highlight colour","#ffe9b0"),u("midPos","Midtone position",.05,.95,.5,.01),...De()]),Re("grad-multi","Multi-stop Gradient","multi",[zt("stops","Gradient stops",$s),...De()]),Re("grad-reverse","Reverse Gradient","multi",[zt("stops","Gradient stops",[{pos:0,color:"#04193a"},{pos:.5,color:"#1fa2c9"},{pos:1,color:"#f6f1d1"}]),...De({reverse:!0})]),Re("grad-poster","Posterize Map","multi",[zt("stops","Gradient stops",[{pos:0,color:"#10002b"},{pos:.3,color:"#5a189a"},{pos:.55,color:"#ff6d00"},{pos:.8,color:"#ffd60a"},{pos:1,color:"#fffbe6"}]),u("posterize","Posterize levels",2,12,5,1),...De()]),Re("grad-contrast","Contrast Gradient","multi",[zt("stops","Gradient stops",[{pos:0,color:"#000000"},{pos:.5,color:"#e63946"},{pos:1,color:"#ffffff"}]),u("curve","Contrast curve",0,1,1,.01),...De({contrast:1.5})])],_s=(e,t)=>F([e.depth*t,e.angle,e.strength,e.contrast,e.colorMix??0,(e.frequency??8)*t,e.elevation??.45]),Ye=e=>u("depth","Depth",.5,10,e,.1,{unit:"px"}),Ve=(e="Light direction")=>u("angle",e,0,360,135,1,{unit:"°"}),ft=e=>u("strength","Strength",0,4,e,.05),ut=()=>u("contrast","Contrast",.3,3,1,.01),Xe=(e=0)=>u("colorMix","Keep colour",0,1,e,.01),We=(e,t,n,a)=>({id:e,name:t,category:"relief",shader:"emboss",mode:n,passes:1,params:a,u:_s}),Us=[We("emboss-classic","Classic Emboss",0,[Ye(1.2),Ve(),ft(1.4),ut(),Xe()]),We("emboss-dir","Directional Emboss",1,[Ye(1.8),Ve("Angle"),ft(1.6),ut(),Xe(.25)]),We("emboss-bevel","Bevel and Relief",2,[Ye(1.5),Ve(),ft(1.2),u("elevation","Light elevation",.05,.95,.45,.01),ut(),Xe(.2)]),We("emboss-edge","Edge Relief",3,[Ye(1.2),Ve(),ft(1.5),ut(),Xe(.1)]),We("emboss-engrave","Engraving",4,[Ye(1.2),Ve("Line angle"),ft(1),u("frequency","Line spacing",2,30,7,.5,{unit:"px"}),u("contrast","Contrast",.3,3,1.3,.01),Xe()]),We("emboss-contour","Contour Detection",5,[Ye(1.5),Ve(),u("strength","Line weight",.1,4,1,.05),u("frequency","Contour levels",2,40,12,1),ut(),Xe()])],we=(e,t,n,a,i)=>({id:e,name:t,category:"texture",shader:"texture",mode:n,passes:1,params:i,u:(r,s)=>F([r.grain*s,r.intensity,r.scale*s,r.density,r.contrast,r.blend??0],a.map(o=>r[o]))}),ke=(e,t="Grain size")=>u("grain",t,.5,20,e,.1,{unit:"px"}),Se=e=>u("intensity","Grain intensity",0,1.5,e,.01),Ge=e=>u("scale","Texture scale",.2,8,e,.05),qe=e=>u("density","Density",0,1,e,.01),ze=e=>u("contrast","Contrast",.3,3,e,.01),Et=e=>X("blend","Blend mode",Xi,e),js=[we("tex-film","Film Grain",0,[],[ke(1.6),Se(.6),qe(.6),ze(1),Et(3),re(4)]),we("tex-paper","Paper Grain",1,["tint"],[ke(1.5),Se(.7),Ge(1),ze(1),Et(1),O("tint","Paper tint","#efe3c8"),re(2)]),we("tex-riso","Risograph Texture",2,["ink","paper"],[ke(1.4),Se(.8),qe(.55),ze(1.3),O("ink","Ink colour","#e8467c"),O("paper","Paper colour","#f5efe0"),re(6)]),we("tex-xerox","Xerox / Photocopy",3,["ink","paper"],[ke(1.2),Se(.5),Ge(1),qe(.5),ze(1.4),O("ink","Toner colour","#101010"),O("paper","Paper colour","#f4f3ee"),re(8)]),we("tex-noise","Noise Overlay",4,[],[ke(1.5),Se(.5),Ge(1),ze(1),Et(3),re(9)]),we("tex-dust","Dust and Scratches",5,[],[ke(1.5,"Speck size"),Se(.85),Ge(1),qe(.55),re(13)]),we("tex-bleed","Ink Bleed",6,[],[ke(1.5,"Bleed radius"),Se(.75),Ge(1),ze(1.1),re(5)]),we("tex-screen","Screen Print",7,["ink1","ink2","paper"],[ke(1.6,"Misregistration"),Se(.5),qe(.5),ze(1.2),O("ink1","Ink 1","#1a3a8f"),O("ink2","Ink 2","#f2542d"),O("paper","Paper colour","#f3ead6"),re(3)]),we("tex-vintage","Vintage Print",8,["tint","black"],[ke(1.4),Se(.5),Ge(1),qe(.4),ze(1),O("tint","Tint","#ffe8c8"),O("black","Faded black","#2b1f17"),re(10)]),we("tex-grunge","Grunge Texture",9,[],[ke(1.5,"Speck size"),Se(.8),Ge(1),qe(.5),ze(1.2),Et(1),re(12)])],Hs=(e,t)=>F([(e.radius??0)*t,e.angle??0,e.cx??.5,e.cy??.5,e.amount??1,e.threshold??0,+(e.type??0)],[e.tint??"#ffffff"]),pt=(e,t,n,a,i)=>({id:e,name:t,category:"blur",shader:"blur",mode:n,passes:a,params:i,u:Hs}),ht=(e,t,n,a,i)=>({id:e,name:t,category:"distort",shader:"distortion",mode:n,passes:1,params:a,u:i}),Ke=(e,t,n,a,i)=>({id:e,name:t,category:"stylize",shader:"color",mode:n,passes:1,params:a,u:i}),Ys=[pt("blur-gauss","Gaussian Blur",0,2,[u("radius","Radius",0,80,8,.1,{unit:"px"})]),pt("blur-motion","Motion Blur",1,1,[u("radius","Length",1,200,30,1,{unit:"px"}),u("angle","Angle",0,360,0,1,{unit:"°"})]),pt("blur-radial","Radial Blur",2,1,[u("amount","Amount",0,2,.45,.01),X("type","Type",[[0,"Zoom"],[1,"Spin"]],0),u("cx","Centre X",0,1,.5,.01),u("cy","Centre Y",0,1,.5,.01)]),pt("blur-glow","Glow",3,3,[u("radius","Radius",1,80,16,.5,{unit:"px"}),u("amount","Intensity",0,3,1,.01),u("threshold","Threshold",0,1,.3,.01),O("tint","Glow colour","#ffffff")]),pt("blur-bloom","Bloom",3,3,[u("radius","Radius",1,120,30,.5,{unit:"px"}),u("amount","Intensity",0,3,1.4,.01),u("threshold","Threshold",0,1,.62,.01),O("tint","Bloom colour","#fff2dc")]),ht("dist-wave","Wave Distortion",0,[u("amp","Amplitude",0,120,18,.5,{unit:"px"}),u("wl","Wavelength",4,600,120,1,{unit:"px"}),u("angle","Direction",0,360,0,1,{unit:"°"}),u("phase","Phase",0,360,0,1,{unit:"°"}),ee("both","Both axes",!1)],(e,t)=>F([e.amp*t,e.wl*t,e.angle,e.phase,e.both?1:0])),ht("dist-ripple","Ripple",1,[u("amp","Amplitude",0,80,12,.5,{unit:"px"}),u("wl","Wavelength",4,300,48,1,{unit:"px"}),u("decay","Falloff",0,5,.8,.05),u("phase","Phase",0,360,0,1,{unit:"°"}),u("cx","Centre X",0,1,.5,.01),u("cy","Centre Y",0,1,.5,.01)],(e,t)=>F([e.amp*t,e.wl*t,e.cx,e.cy,e.decay,e.phase])),ht("dist-swirl","Swirl",2,[u("radius","Radius",.05,1.2,.6,.01),u("angle","Angle",-1080,1080,360,1,{unit:"°"}),u("cx","Centre X",0,1,.5,.01),u("cy","Centre Y",0,1,.5,.01)],e=>F([e.radius,e.angle,e.cx,e.cy])),ht("dist-pixelate","Pixelate",3,[u("size","Pixel size",2,100,14,1,{unit:"px"})],(e,t)=>F([Math.max(1,e.size*t)])),ht("dist-mosaic","Mosaic",4,[u("size","Tile size",6,100,24,1,{unit:"px"}),u("grout","Grout width",0,8,1.6,.1,{unit:"px"}),u("variation","Tile variation",0,1,.3,.01),O("groutColor","Grout colour","#16130f"),re(1)],(e,t)=>F([e.size*t,e.grout*t,e.variation],[e.groutColor])),Ke("sobel","Sobel Edge Detection",0,[u("strength","Strength",.1,6,1.6,.05),u("threshold","Threshold",0,1,.12,.01),u("width","Edge width",.5,6,1,.1,{unit:"px"}),ee("invert","Invert",!1),O("edge","Edge colour","#ffffff"),O("bg","Background","#000000")],(e,t)=>F([e.strength,e.threshold,e.invert?1:0,e.width*t],[e.edge,e.bg])),Ke("outline","Outline",1,[u("width","Line width",.5,8,1.6,.1,{unit:"px"}),u("strength","Strength",.2,8,3,.05),u("threshold","Threshold",0,1,.2,.01),O("color","Line colour","#0a0a0a")],(e,t)=>F([e.width*t,e.strength,e.threshold],[e.color])),Ke("threshold","Threshold",6,[u("level","Threshold",0,1,.5,.005),u("softness","Edge softness",0,.3,.01,.005),X("type","Mode",[[0,"Brightness"],[1,"Per channel (RGB)"],[2,"Adaptive (local)"]],0),u("radius","Adaptive radius",2,80,16,1,{unit:"px"}),ee("invert","Invert",!1),O("dark","Dark colour","#0b0b0c"),O("light","Light colour","#f4f1e8")],(e,t)=>F([e.level,e.softness,e.invert?1:0,+e.type,e.radius*t],[e.dark,e.light])),Ke("posterize","Posterize",2,[u("levels","Levels",2,16,4,1)],e=>F([e.levels])),Ke("solarize","Solarize",3,[u("threshold","Threshold",0,1,.5,.01),u("amount","Amount",0,1,1,.01)],e=>F([e.threshold,e.amount])),Ke("vignette","Vignette",5,[u("amount","Amount",0,1,.85,.01),u("size","Size",.2,1.6,1,.01),u("softness","Softness",.02,1,.55,.01),u("roundness","Roundness",0,1,.6,.01),O("color","Colour","#000000")],e=>F([e.amount,e.size,e.softness,e.roundness],[e.color]))],Lt={silver:["#ffffff","#d3dbe6","#8091a8","#1c2430","#080b10","#8f99a7","#e9eef4","#ffffff"],chromeblue:["#f4fbff","#a9d6ff","#3b82c4","#0b1f3a","#050b14","#5d7a99","#c9dbec","#ffffff"],gold:["#fff7cf","#f5d36b","#c9921c","#5a3504","#241200","#a56a12","#f0c85a","#fff3b8"],rosegold:["#fff1ee","#f4c3b8","#c98376","#5e2d2a","#2b1211","#b76e63","#f1c1b6","#fff4f1"],copper:["#ffe6d0","#e89a62","#a8501e","#451c08","#1f0a02","#9a4a1c","#e8a06a","#ffe9d6"],holo:["#ffffff","#9ae8ff","#b79bff","#ff7ad9","#ffe08a","#7dffb5","#8ec9ff","#ffffff"],steel:["#c9ced6","#8b93a0","#4a5260","#14181f","#07090c","#3c4552","#8b93a0","#d6dae0"]},na=[["silver","Silver chrome"],["chromeblue","Blue sky chrome"],["gold","Gold"],["rosegold","Rose gold"],["copper","Copper"],["holo","Holographic"],["steel","Dark steel"]],Vs={text:"Chrome",font:"Impact",size:230,weight:400,italic:!1,uppercase:!1,spacing:2,lineHeight:.95,align:"center",x:.5,y:.5,rotation:0,thicken:0},Xs=e=>[{key:"text",label:"Text",type:"text",def:e.text},{key:"font",label:"Font",type:"font",def:e.font},u("size","Size",20,900,e.size,1,{unit:"px"}),X("weight","Weight",[[300,"Light"],[400,"Regular"],[600,"Semi-bold"],[700,"Bold"],[900,"Black"]],e.weight),ee("italic","Italic",e.italic),ee("uppercase","UPPERCASE",e.uppercase),u("thicken","Thicken",0,40,e.thicken,.5,{unit:"px"}),u("spacing","Letter spacing",-30,120,e.spacing,.5,{unit:"px"}),u("lineHeight","Line height",.5,2.5,e.lineHeight,.01),X("align","Alignment",[["left","Left"],["center","Centre"],["right","Right"]],e.align),u("x","Position X",0,1,e.x,.005),u("y","Position Y",0,1,e.y,.005),u("rotation","Rotation",-180,180,e.rotation,.5,{unit:"°"})],Ws=(e=0,t=70,n=0)=>[u("warp","Liquify warp",0,120,e,.5,{unit:"px"}),u("warpScale","Liquify scale",10,300,t,1,{unit:"px"}),u("drip","Drips / melt",0,400,n,1,{unit:"px"}),re(3)],Ks={metal:(e={})=>[X("palette","Metal",na,e.palette||"silver"),u("blur","Bevel size",2,70,e.blur??20,.5,{unit:"px"}),u("depth","Bevel depth",.2,6,e.depth??2.6,.05),u("amount","Reflection",.2,2.5,e.amount??1.2,.01),u("amount2","Sky → ground shift",0,1.5,e.amount2??.5,.01),u("grain","Surface grain",0,1,e.grain??.15,.01)],liquid:(e={})=>[X("palette","Metal",na,e.palette||"silver"),u("blur","Bevel size",2,70,e.blur??22,.5,{unit:"px"}),u("depth","Bevel depth",.2,6,e.depth??2.4,.05),u("amount","Reflection",.2,2.5,e.amount??1.4,.01),u("amount2","Sky → ground shift",0,1.5,e.amount2??.4,.01),u("amount3","Ripple",0,1.5,e.amount3??.22,.01),u("cell","Ripple size",20,250,e.cell??150,1,{unit:"px"}),u("soft","Reflection bands",.5,5,e.soft??1,.05),u("grain","Surface grain",0,1,e.grain??.1,.01)],ink:(e={})=>[O("ink","Ink colour",e.ink||"#14141a"),O("rim","Edge pooling colour",e.rim||"#000000"),u("blur","Bleed spread",2,60,e.blur??12,.5,{unit:"px"}),u("amount","Feathering",0,40,e.amount??6,.5,{unit:"px"}),u("amount2","Edge roughness",0,1,e.amount2??.3,.01),u("amount3","Ink threshold",.15,.75,e.amount3??.42,.01),u("grain","Splatter & fibres",0,1,e.grain??.6,.01),u("cell","Noise size",3,50,e.cell??10,.5,{unit:"px"})],bhalf:(e={})=>[O("ink","Dot colour",e.ink||"#111111"),O("ink2","Gradient colour",e.ink2||"#111111"),u("blur","Blur spread",2,90,e.blur??34,.5,{unit:"px"}),u("amount","Dot gain",.4,3.5,e.amount??1.7,.01),u("soft","Dot blur",0,1.2,e.soft??.75,.01),u("cell","Dot size",4,70,e.cell??20,.5,{unit:"px"}),u("angle","Dot angle",0,90,e.angle??45,1,{unit:"°"}),u("amount2","Colour gradient",0,1,e.amount2??0,.01),u("amount3","Solid core",0,1,e.amount3??0,.01)],hfade:(e={})=>[O("ink","Top colour",e.ink||"#111111"),O("ink2","Bottom colour",e.ink2||"#111111"),u("blur","Blur spread",2,60,e.blur??12,.5,{unit:"px"}),u("amount","Dot gain",.4,3.5,e.amount??1.9,.01),u("soft","Dot blur",0,1.2,e.soft??.12,.01),u("cell","Dot size",4,60,e.cell??11,.5,{unit:"px"}),u("angle","Dot angle",0,90,e.angle??45,1,{unit:"°"}),u("amount2","Fade start",0,1,e.amount2??.3,.01),u("amount3","Fade length",.1,1,e.amount3??.65,.01)],neon:(e={})=>[O("glow","Glow colour",e.glow||"#ff2bd6"),u("blur","Glow size",4,90,e.blur??26,.5,{unit:"px"}),u("amount","Glow strength",.3,3.5,e.amount??1.6,.01),u("amount2","Core whiteness",0,1,e.amount2??.9,.01)],gel:(e={})=>[O("top","Top colour",e.top||"#ff6ec7"),O("bottom","Bottom colour",e.bottom||"#7a5cff"),O("rim","Rim light",e.rim||"#ffd6f5"),u("blur","Puffiness",2,70,e.blur??16,.5,{unit:"px"}),u("depth","Depth",.2,6,e.depth??2.4,.05)],grain:(e={})=>[O("c1","Colour 1",e.c1||"#2b5bff"),O("c2","Colour 2",e.c2||"#ff5fa8"),O("c3","Colour 3",e.c3||"#ffd36b"),u("blur","Glow spread",10,140,e.blur??50,.5,{unit:"px"}),u("amount","Strength",.4,3.5,e.amount??1.7,.01),u("amount2","Solid core",0,1,e.amount2??.55,.01),u("grain","Grain",0,1,e.grain??.7,.01),u("angle","Gradient angle",0,360,e.angle??90,1,{unit:"°"})],riso:(e={})=>[O("c1","Ink A",e.c1||"#ff4f87"),O("c2","Ink B",e.c2||"#2d6bff"),u("amount","Misregistration",0,40,e.amount??8,.5,{unit:"px"}),u("angle","Offset angle",0,360,e.angle??35,1,{unit:"°"}),u("cell","Grain size",1,12,e.cell??3,.5,{unit:"px"}),u("soft","Grain softness",.05,.6,e.soft??.25,.01)],plain:(e={})=>[O("fill","Colour",e.fill||"#111111"),O("shadow","Shadow colour",e.shadow||"#000000"),u("amount","Shadow",0,1,e.amount??0,.01),u("blur","Shadow softness",2,60,e.blur??14,.5,{unit:"px"})],glass:(e={})=>[O("tint","Glass tint",e.tint||"#f4faff"),O("line","Edge line",e.line||"#5b6475"),O("shadow","Shadow colour",e.shadow||"#2a3350"),u("blur","Tube size",3,40,e.blur??10,.5,{unit:"px"}),u("depth","Roundness",.4,6,e.depth??2.6,.05),u("amount","Hollowness",0,1,e.amount??.8,.01),u("amount2","Glass body",0,.6,e.amount2??.1,.01),u("amount3","Soft shadow",0,1,e.amount3??.35,.01)]},Zs=(e,t)=>[(e.blur||0)*t,e.depth||0,e.amount||0,e.amount2||0,e.amount3||0,e.grain||0,(e.cell||0)*t,e.soft||0,(e.warp||0)*t,Math.max(4,(e.warpScale||60)*t),(e.drip||0)*t,(e.angle||0)*Math.PI/180,0,1,0,1],Js={metal:e=>Lt[e.palette]||Lt.silver,liquid:e=>Lt[e.palette]||Lt.silver,ink:e=>[e.ink,e.rim],bhalf:e=>[e.ink,e.ink2],hfade:e=>[e.ink,e.ink2],neon:e=>[e.glow],gel:e=>[e.top,e.bottom,e.rim],grain:e=>[e.c1,e.c2,e.c3],riso:e=>[e.c1,e.c2],plain:e=>[e.fill,e.shadow],glass:e=>[e.tint,e.line,e.shadow]},Qs={metal:0,liquid:1,ink:2,bhalf:3,hfade:4,neon:5,gel:6,grain:7,riso:8,glass:9,plain:10},oe=(e,t,n,a={},i={},r=[])=>({id:e,name:t,category:"text",text:!0,mode:Qs[n],params:[...Xs({...Vs,...a}),...Ks[n](i),...Ws(...r)],u:(s,o)=>F(Zs(s,o),Js[n](s))}),eo=[oe("tx-plain","Plain Text","plain",{text:"Headline",font:"Arial",weight:700,size:160,spacing:0,lineHeight:1.05}),oe("tx-chrome","Chrome","metal",{text:"CHROME",font:"Impact",size:250}),oe("tx-liquid-chrome","Liquid Chrome","liquid",{text:"LIQUID",font:"Impact",size:250},{},[10,120,0]),oe("tx-gold","Gold Foil","metal",{text:"GOLD",font:"Georgia",weight:700,size:260,thicken:1},{palette:"gold",amount:1.3}),oe("tx-holo","Holo Chrome","liquid",{text:"HOLO",font:"Arial Black",weight:900,size:240},{palette:"holo",amount3:.2,soft:1}),oe("tx-ink","Ink Bleed","ink",{text:"Ink Bleed",font:"Georgia",weight:700,size:230}),oe("tx-ink-wet","Wet Ink","ink",{text:"WET INK",font:"Impact",size:230},{blur:20,amount:11,amount2:.45,amount3:.38,grain:.9,cell:14}),oe("tx-halftone-blur","Blurry Halftone","bhalf",{text:"BLUR",font:"Impact",size:280}),oe("tx-halftone-color","Blurry Halftone Colour","bhalf",{text:"DOTS",font:"Arial Black",weight:900,size:260},{ink:"#ff3d7f",ink2:"#ff9a3d",amount2:1,blur:30,cell:14}),oe("tx-halftone-fade","Halftone Fade","hfade",{text:"FADE",font:"Impact",size:280}),oe("tx-liquify","Liquify Chrome","liquid",{text:"MELT",font:"Impact",size:270},{amount3:.3},[20,130,70]),oe("tx-liquify-gel","Liquify Gel","gel",{text:"FLOW",font:"Arial Black",weight:900,size:250},{},[30,120,80]),oe("tx-glass","Fluid Glass","glass",{text:`ON THE
GO`,font:"Georgia",weight:700,size:190,lineHeight:.9,spacing:2},{blur:15,amount:.62,depth:3.4,amount2:.16,amount3:.5}),oe("tx-glass-fill","Fluid Glass Filled","glass",{text:"FLUID",font:"Arial Black",weight:900,size:190},{amount:.1,amount2:.2,blur:14}),oe("tx-glass-liquify","Liquified Glass","glass",{text:`FLUID
TYPE`,font:"Georgia",weight:700,size:180,lineHeight:.9},{amount:.62,blur:14,depth:3.2,amount2:.16,amount3:.5},[16,100,60]),oe("tx-neon","Neon Tube","neon",{text:"NEON",font:"Arial",weight:700,size:230,spacing:10}),oe("tx-gel","Glossy Gel","gel",{text:"GEL",font:"Arial Black",weight:900,size:300}),oe("tx-grain","Grain Glow","grain",{text:"GLOW",font:"Arial Black",weight:900,size:260}),oe("tx-riso","Riso Misprint","riso",{text:"RISO",font:"Impact",size:290})],rn={classic:" .:-=+*#%@",detailed:" .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",blocks:" ░▒▓█",binary:" 01",dots:" .·•●",letters:" ABCDEFGHIJKLMNOPQRSTUVWXYZ",katakana:" ｦｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ",shapes:" ·∙∘○◌◍◎●◆■",braille:" ⣿"},to=new Set(["classic","detailed","blocks","binary","dots","braille"]),no=["|","/","-","\\"],Oa='"Cascadia Mono", Consolas, "Courier New", "MS Gothic", "Segoe UI Symbol", monospace',Da=(e,t)=>{const n=Math.max(3,e.cell*t);return[n*.6,n]},ao=e=>{if(e.ramp!=="custom")return[...rn[e.ramp]||rn.classic];const t=[...new Set([...String(e.chars||"").replace(/[\r\n]/g,"")])].slice(0,80);return t.length>1?t:[...rn.classic]},io=e=>{const n=new OffscreenCanvas(24,32).getContext("2d",{willReadFrequently:!0});n.font=`28px ${Oa}`,n.textAlign="center",n.textBaseline="middle",n.fillStyle="#fff";const a=i=>(n.clearRect(0,0,24,32),n.fillText(i,12,16),n.getImageData(0,0,24,32).data.reduce((r,s,o)=>o%4===3?r+s:r,0));return e.map(i=>[i,a(i)]).sort((i,r)=>i[1]-r[1]).map(i=>i[0])},Ra=e=>{const t=ao(e);return to.has(e.ramp)?t:io(t)};function so(e,t){const[,n]=Da(e,t),a=Ra(e),i=[...a,...no],r=Math.min(96,Math.max(6,Math.round(n))),s=Math.max(4,Math.round(r*.6));return{key:`ascii2|${s}x${r}|${e.bold?1:0}|${i.join("")}`,make:()=>{const l=new OffscreenCanvas(s*i.length,r+1),c=l.getContext("2d",{willReadFrequently:!0});c.fillStyle="#000",c.fillRect(0,0,l.width,l.height),c.fillStyle="#fff",c.textAlign="center",c.textBaseline="middle",c.font=`${e.bold?700:400} ${r}px ${Oa}`,i.forEach((x,h)=>{c.save(),c.beginPath(),c.rect(h*s,0,s,r),c.clip(),c.fillText(x,h*s+s/2,r/2+r*.04),c.restore()});const f=c.getImageData(0,0,l.width,r).data,d=i.map((x,h)=>{const M=[0,0,0,0];for(let k=0;k<r;k++)for(let P=0;P<s;P++)M[(k>=r/2?2:0)+(P>=s/2?1:0)]+=f[(k*l.width+h*s+P)*4];return M.map(k=>k/(255*(s/2)*(r/2)))}),p=d.map(x=>(x[0]+x[1]+x[2]+x[3])/4),g=Math.max(.001,...d.slice(0,a.length).flat()),b=Math.max(.001,...p.slice(0,a.length)),m=c.createImageData(l.width,1),v=x=>Math.round(Math.min(1,Math.max(0,x))*255);return d.forEach((x,h)=>{const M=h*s*4,k=(h*s+1)*4;m.data.set([v(x[0]/g),v(x[1]/g),v(x[2]/g),255],M),m.data.set([v(x[3]/g),v(p[h]/b),0,255],k)}),c.putImageData(m,0,r),l}}}const oo=[{id:"ascii",name:"ASCII Art",category:"ascii",shader:"ascii",mode:0,passes:1,thumb:{cell:20},params:[u("cell","Character size",4,60,11,1,{unit:"px"}),X("ramp","Character set",[["classic","Classic"],["detailed","Detailed"],["braille","Braille dots (finest)"],["blocks","Blocks"],["letters","Letters"],["katakana","Katakana (matrix)"],["shapes","Shapes"],["binary","Binary 0 1"],["dots","Dots"],["custom","Custom"]],"detailed"),{key:"chars",label:"Custom characters",type:"text",def:"PIXELAB"},X("colorMode","Colour",[[0,"Image colours"],[1,"Two colours (terminal)"],[3,"Gradient ink"],[4,"Matrix rain"],[2,"Cut out of colour"]],0),O("ink","Ink colour","#39ff88"),O("ink2","Dark ink colour","#1b2cff"),O("bg","Background","#060807"),ee("match","Match shapes (sharper detail)",!0),ee("dither","Smooth tones",!0),u("edges","Edge lines",0,1,.5,.01),u("contrast","Contrast",.3,3,1.3,.01),u("brightness","Brightness",-.5,.5,.04,.01),u("saturation","Colour boost",0,2.5,1.5,.01),u("glow","Glow",0,1,.45,.01),u("crt","CRT screen",0,1,0,.01),u("wash","Colour wash behind",0,1,.22,.01),u("behind","Show photo behind",0,1,0,.01),ee("transparent","Transparent background",!1),ee("bold","Bold",!0),ee("invert","Invert",!1)],main:["cell","ramp","chars","colorMode","ink","ink2","bg","match","edges","contrast","glow","crt"],when:{chars:e=>e.ramp==="custom",ink:e=>[1,3].includes(+e.colorMode),ink2:e=>+e.colorMode==3,match:e=>e.ramp!=="braille",edges:e=>e.ramp!=="braille"},aux:so,u:(e,t)=>F([...Da(e,t),Ra(e).length,+e.colorMode,e.contrast,e.brightness,e.invert?1:0,e.behind,e.edges,e.saturation,e.glow,e.wash,e.match?1:0,e.dither?1:0,e.crt,e.transparent?1:0,e.ramp==="braille"?1:0],[e.ink,e.bg,e.ink2])}],Q=1024,Ga=e=>()=>(e=e*1664525+1013904223>>>0,e/4294967296);function le(e,t,n=e){const a=Ga(t),i=Float32Array.from({length:e*n},a);return(r,s)=>{const o=r*e,l=s*n,c=Math.floor(o),f=Math.floor(l),d=o-c,p=l-f,g=d*d*(3-2*d),b=p*p*(3-2*p),m=(k,P)=>i[(P%n+n)%n*e+(k%e+e)%e],v=m(c,f),x=m(c+1,f),h=m(c,f+1),M=m(c+1,f+1);return v+(x-v)*g+(h-v)*b+(v-x-h+M)*g*b}}function mt(e,t){const n=Ga(t),a=Array.from({length:e*e},()=>[n(),n()]);return(i,r)=>{const s=i*e,o=r*e,l=Math.floor(s),c=Math.floor(o);let f=9,d=9;for(let p=-1;p<=1;p++)for(let g=-1;g<=1;g++){const b=a[(c+p+e)%e*e+(l+g+e)%e],m=Math.hypot(l+g+b[0]-s,c+p+b[1]-o);m<f?(d=f,f=m):m<d&&(d=m)}return d-f}}function ro(e){const t=new OffscreenCanvas(Q,Q),n=t.getContext("2d"),a=n.createImageData(Q,Q);for(let i=0;i<Q;i++)for(let r=0;r<Q;r++){const s=(i*Q+r)*4;a.data[s]=a.data[s+1]=a.data[s+2]=e(r/Q,i/Q)*255,a.data[s+3]=255}return n.putImageData(a,0,0),t}const St={paper:["Paper",()=>{const e=le(256,1),t=le(512,2),n=le(32,3);return(a,i)=>.5+(e(a,i)-.5)*.35+(t(a,i)-.5)*.25+(n(a,i)-.5)*.2}],canvas:["Canvas weave",()=>{const e=le(256,4);return(t,n)=>{const a=Math.sin(t*Math.PI*2*90),i=Math.sin(n*Math.PI*2*90);return .5+(a*i>0?Math.abs(a):Math.abs(i))*.45-.22+(e(t,n)-.5)*.25}}],concrete:["Concrete",()=>{const e=le(12,5),t=le(48,6),n=le(192,7),a=le(512,8);return(i,r)=>{const s=e(i,r)*.4+t(i,r)*.3+n(i,r)*.2+a(i,r)*.1;return a(r,i)>.83&&n(r,i)>.6?s-.3:s}}],brushed:["Brushed metal",()=>{const e=le(8,9,512),t=le(32,10,256);return(n,a)=>.5+(e(n,a)-.5)*.6+(t(n,a)-.5)*.25}],cracked:["Cracked paint",()=>{const e=mt(9,11),t=mt(28,12),n=le(64,13);return(a,i)=>{const r=a+(n(a,i)-.5)*.03,s=i+(n(i,a)-.5)*.03,o=Math.min(1,e((r+1)%1,(s+1)%1)*14),l=Math.min(1,t((r+1)%1,(s+1)%1)*6);return .12+o*.55+l*.12+(n(a,i)-.5)*.15}}],crumpled:["Crumpled paper",()=>{const e=mt(5,14),t=mt(11,15),n=le(256,16);return(a,i)=>.25+e(a,i)*.45+t(a,i)*.25+(n(a,i)-.5)*.08}],leather:["Leather",()=>{const e=mt(34,17),t=le(48,18);return(n,a)=>Math.min(1,Math.sqrt(e(n,a))*.7+t(n,a)*.3)}],grunge:["Grunge wear",()=>{const e=le(6,19),t=le(24,20),n=le(96,21),a=le(384,22);return(i,r)=>Math.max(0,Math.min(1,(e(i,r)*.4+t(i,r)*.3+n(i,r)*.2+a(i,r)*.1-.5)*2.2+.5))}]};function lo(){const e=new OffscreenCanvas(Q,Q),t=e.getContext("2d");t.fillStyle="#000",t.fillRect(0,0,Q,Q),t.strokeStyle=t.fillStyle="#fff",t.lineCap="round";const n=Q/2,a=(s,o,l,c)=>{t.lineWidth=c,t.beginPath(),t.arc(s,o,l,0,Math.PI*2),t.stroke()},i=(s,o,l)=>{t.beginPath(),t.arc(s,o,l,0,Math.PI*2),t.fill()};t.lineWidth=4;for(let s=-Q;s<=Q*2;s+=64)t.beginPath(),t.moveTo(s,0),t.lineTo(s+Q,Q),t.stroke(),t.beginPath(),t.moveTo(s,0),t.lineTo(s-Q,Q),t.stroke();const r=(s,o,l)=>{t.fillStyle="#000",i(s,o,l*1.02),t.fillStyle="#fff";for(let c=0;c<16;c++){const f=c/16*Math.PI*2;i(s+Math.cos(f)*l,o+Math.sin(f)*l,l*.09)}a(s,o,l*.82,10);for(let c=0;c<8;c++){const f=c/8*Math.PI*2;t.save(),t.translate(s,o),t.rotate(f),t.lineWidth=12,t.beginPath(),t.ellipse(l*.46,0,l*.28,l*.15,0,0,Math.PI*2),t.stroke(),i(l*.46,0,l*.05),t.restore()}a(s,o,l*.17,11),i(s,o,l*.07)};for(let s=0;s<=2;s++)for(let o=0;o<=2;o++)r(o*n,s*n,n*.4);for(let s=0;s<2;s++)for(let o=0;o<2;o++)r((o+.5)*n,(s+.5)*n,n*.24);return e}St.lace=["Lace",null];const ln=new Map,co=e=>(ln.has(e)||ln.set(e,e==="lace"?lo():ro(St[e][1]())),ln.get(e)),rt=new Map,fo="builtin:paper",uo=()=>[...[...rt.values()].map(e=>({id:e.id,name:e.name,user:!0,auto:e.auto})),...Object.keys(St).map(e=>({id:"builtin:"+e,name:St[e][0],user:!1}))];function en(e){const t=rt.get(e);if(t)return{key:t.id,canvas:t.canvas};const n=String(e).startsWith("builtin:")&&St[String(e).slice(8)]?String(e).slice(8):"paper";return{key:"builtin:"+n,canvas:co(n)}}const Ft=new Map;function po(e){const t=en(e);if(!Ft.has(t.key)){const n=document.createElement("canvas");n.width=n.height=96;const a=t.key==="builtin:lace"||t.key.startsWith("user:")?t.canvas.width:512;n.getContext("2d").drawImage(t.canvas,0,0,a,a,0,0,96,96),Ft.set(t.key,n.toDataURL())}return Ft.get(t.key)}const ho="pixellab-textures",mo=()=>new Promise((e,t)=>{const n=indexedDB.open(ho,1);n.onupgradeneeded=()=>n.result.createObjectStore("textures",{keyPath:"id"}),n.onsuccess=()=>e(n.result),n.onerror=()=>t(n.error)}),qn=async(e,t)=>{const n=await mo();try{return await new Promise((a,i)=>{const r=n.transaction("textures",e),s=t(r.objectStore("textures"));r.oncomplete=()=>a(s?.result),r.onerror=()=>i(r.error)})}finally{n.close()}};async function go(){try{for(const e of await qn("readonly",t=>t.getAll())||[]){const t=await createImageBitmap(e.blob),n=new OffscreenCanvas(t.width,t.height);n.getContext("2d").drawImage(t,0,0),t.close(),rt.set(e.id,{id:e.id,name:e.name,canvas:n,auto:e.auto})}}catch(e){console.warn("texture storage unavailable",e)}G("textures")}const bo=e=>rt.get(e)?.auto||null;async function qa(e,t,n=null){const a="user:"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),i={id:a,name:e.trim()||"My texture",canvas:t,auto:n};rt.set(a,i);let r=!0;try{const s=await t.convertToBlob({type:"image/png"});await qn("readwrite",o=>o.put({id:a,name:i.name,blob:s,auto:n}))}catch(s){console.warn("could not store texture",s),r=!1}return G("textures"),{id:a,persisted:r}}async function yo(e){rt.delete(e),Ft.delete(e);try{await qn("readwrite",t=>t.delete(e))}catch(t){console.warn(t)}G("textures")}function Ba(e,{x:t,y:n,size:a},{detail:i=24,gain:r=1,seamless:s=!0}={},o=Q){const l=new OffscreenCanvas(o,o),c=l.getContext("2d",{willReadFrequently:!0});c.drawImage(e,t,n,a,a,0,0,o,o);const f=c.getImageData(0,0,o,o),d=o*o,p=new Float32Array(d);for(let P=0;P<d;P++)p[P]=(.299*f.data[P*4]+.587*f.data[P*4+1]+.114*f.data[P*4+2])/255;const g=Math.max(1,Math.round(i*o/Q)),b=Float32Array.from(p),m=new Float32Array(d),v=(P,z,L,S)=>{for(let w=0;w<o;w++){const C=w*S,T=D=>P[C+Math.min(o-1,Math.max(0,D))*L];let R=0;for(let D=-g;D<=g;D++)R+=T(D);for(let D=0;D<o;D++)z[C+D*L]=R/(2*g+1),R+=T(D+g+1)-T(D-g)}};for(let P=0;P<2;P++)v(b,m,1,o),v(m,b,o,1);const x=new Float32Array(d);let h=0;for(let P=0;P<d;P++)x[P]=p[P]-b[P],h+=x[P]*x[P];const M=.18/Math.max(.01,Math.sqrt(h/d))*r,k=o>>1;for(let P=0;P<o;P++)for(let z=0;z<o;z++){let L=x[P*o+z];if(s){const w=Math.min(1,Math.min(z,o-1-z)/(o*.18)),C=Math.min(1,Math.min(P,o-1-P)/(o*.18)),T=w*C;if(T<1){const R=x[(P+k)%o*o+(z+k)%o];L=(L*T+R*(1-T))/Math.hypot(T,1-T)}}const S=(P*o+z)*4;f.data[S]=f.data[S+1]=f.data[S+2]=127.5+L*M*255,f.data[S+3]=255}return c.putImageData(f,0,0),l}function Fa(e,{x:t,y:n,size:a},{colors:i=[],fuzz:r=60,select:s=0,invert:o=!1,mirror:l=!0}={},c=Q){const f=l?c>>1:c,d=new OffscreenCanvas(f,f),p=d.getContext("2d",{willReadFrequently:!0});p.drawImage(e,t,n,a,a,0,0,f,f);const g=p.getImageData(0,0,f,f),b=g.data,m=i.map(k=>[1,3,5].map(P=>parseInt(k.slice(P,P+2),16))),v=(k,P,z)=>{const L=Math.min(1,Math.max(0,(z-k)/(P-k||1)));return L*L*(3-2*L)},x=Math.max(1,r);for(let k=0;k<b.length;k+=4){const P=b[k],z=b[k+1],L=b[k+2],S=.299*P+.587*z+.114*L;let w=0;if(s===1)w=v(190-x*.5,190+x*.25,S);else if(s===2)w=1-v(45,45+x,Math.abs(S-128));else if(s===3)w=1-v(65-x*.25,65+x*.5,S);else for(const C of m)w=Math.max(w,1-v(x*.4,x,Math.hypot((P-C[0])*.9,(z-C[1])*1.2,(L-C[2])*.8)/1.7));o&&(w=1-w),b[k]=b[k+1]=b[k+2]=w*b[k+3],b[k+3]=255}if(p.putImageData(g,0,0),!l)return d;const h=new OffscreenCanvas(c,c),M=h.getContext("2d");for(const[k,P]of[[1,1],[-1,1],[1,-1],[-1,-1]])M.setTransform(k,0,0,P,k<0?c:0,P<0?c:0),M.drawImage(d,0,0);return h}function $a(e,t,n){const a=en(e).canvas,i=Q,r=96,s=new OffscreenCanvas(i,i),o=s.getContext("2d");o.fillStyle="#000",o.fillRect(0,0,i,i);const l=new OffscreenCanvas(i+r*2,i+r*2),c=l.getContext("2d");for(let p=-1;p<=1;p++)for(let g=-1;g<=1;g++)c.drawImage(a,r+g*i,r+p*i,i,i);const f=new OffscreenCanvas(i,i),d=f.getContext("2d");for(const[p,g]of[[0,"#f00"],[t,"#0f0"],[n,"#00f"]])d.globalCompositeOperation="copy",d.filter=p?`blur(${p}px)`:"none",d.drawImage(l,-r,-r),d.filter="none",d.globalCompositeOperation="multiply",d.fillStyle=g,d.fillRect(0,0,i,i),o.globalCompositeOperation="lighter",o.drawImage(f,0,0);return s}const Yt=e=>e*Math.PI/180,It=(e,t=.5)=>[{key:"texture",label:"Texture",type:"texture",def:e},u("tile","Texture size",.08,2,t,.01),u("rotation","Rotation",-180,180,0,1,{unit:"°"}),u("ox","Offset X",0,1,0,.01),u("oy","Offset Y",0,1,0,.01),u("contrast","Texture contrast",.3,4,1,.01),ee("invert","Invert texture",!1)],xo=e=>[e.tile,Yt(e.rotation),e.ox,e.oy,e.contrast,e.invert?1:0],At=(e,t,n,a,i,r=[])=>({id:e,name:t,category:"texlab",shader:"texlab",mode:n,passes:1,params:a,aux:s=>{const o=en(s.texture);return n===0?{key:"emboss|"+o.key,make:()=>$a(s.texture,2,12)}:{key:o.key,make:()=>o.canvas}},u:(s,o)=>F([...xo(s),...i(s,o)],r.map(l=>s[l]))}),vo={id:"lab-bevel",name:"Lace Bevel & Emboss",category:"texlab",shader:"bevel",mode:0,maskMode:1,passes:1,params:[{key:"texture",label:"Design",type:"texture",def:"builtin:lace",extract:"color"},u("tile","Design size",.08,2,.6,.01),u("rotation","Rotation",-180,180,0,1,{unit:"°"}),u("ox","Position X",-.5,.5,0,.01),u("oy","Position Y",-.5,.5,0,.01),ee("tiled","Repeat design",!0),ee("invert","Invert design",!1),X("style","Style",[[0,"Inner bevel"],[1,"Emboss"]],0),u("size","Bevel size",1,40,7,1),u("depth","Depth",0,10,3,.1),u("angle","Light angle",0,360,120,1,{unit:"°"}),u("elevation","Light height",.2,2.5,.8,.01),O("hi","Highlight","#ffffff"),u("hiOp","Highlight opacity",0,1,.8,.01),O("lo","Shadow","#1a0c10"),u("loOp","Shadow opacity",0,1,.65,.01),X("fill","Fill",[[0,"Colour"],[1,"Photo (emboss only)"]],0),O("color","Fill colour","#f4eee6"),u("fillOp","Fill opacity",0,1,1,.01),u("drop","Drop shadow",0,1,.5,.01),u("distance","Shadow distance",0,60,14,1),u("blur","Shadow blur",0,40,8,1),X("back","Background",[[0,"Your image"],[1,"Transparent"]],0)],aux:e=>({key:`bevel|${en(e.texture).key}|${e.size}|${e.blur}`,make:()=>$a(e.texture,e.size,e.blur)}),u:e=>F([e.tile,Yt(e.rotation),e.ox,e.oy,e.tiled?1:0,e.invert?1:0,+e.style,e.size,e.depth,Yt(e.angle),e.elevation,e.hiOp,e.loOp,+e.fill,e.fillOp,e.drop,e.distance,+e.back],[e.color,e.hi,e.lo])},wo=[vo,At("lab-emboss","Texture Emboss",0,[...It("builtin:crumpled",.7),u("depth","Depth",0,12,2.8,.1),u("angle","Light angle",0,360,135,1,{unit:"°"}),u("elevation","Light height",.2,2.5,.8,.01),u("strength","Shading",0,2,.85,.01),u("gloss","Gloss",0,1.5,.25,.01),u("tone","Texture tone",0,1,0,.01)],e=>[e.depth,Yt(e.angle),e.elevation,e.strength,e.gloss,e.tone]),At("lab-overlay","Texture Overlay",1,[...It(fo),u("amount","Amount",0,1,.85,.01),X("mix","Blend mode",[[3,"Overlay"],[4,"Soft light"],[5,"Hard light"],[1,"Multiply"],[2,"Screen"],[0,"Normal"]],3)],e=>[e.amount,+e.mix]),At("lab-displace","Texture Displace",2,[...It("builtin:leather",.6),u("distance","Distance",0,80,18,1,{unit:"px"})],(e,t)=>[e.distance*t]),At("lab-wear","Texture Wear",3,[...It("builtin:grunge",.9),u("coverage","Coverage",0,1,.38,.01),u("soft","Softness",0,.4,.08,.01),u("amount","Amount",0,1,.95,.01),O("paper","Worn colour","#efe6d2"),ee("cut","Cut to transparent",!1)],e=>[e.coverage,e.soft,e.amount,e.cut?1:0],["paper"])],wn=8,kn=4,tn=e=>Array.isArray(e.samples)&&(e.samples.length||e.subtract?.length||!e.color1)?e.samples:[e.color1,e.color2,e.color3].slice(0,+e.count||1).map(t=>({c:t,x:.5,y:.5})),ko=[{id:"color-range",name:"Color Range",category:"adjust",shader:"select",mode:0,maskMode:2,passes:1,params:[X("select","Select",[[0,"Sampled colours"],[1,"Reds"],[2,"Yellows"],[3,"Greens"],[4,"Cyans"],[5,"Blues"],[6,"Magentas"],[7,"Highlights"],[8,"Midtones"],[9,"Shadows"],[10,"Skin tones"]],0),{key:"samples",label:"Colours",type:"crsamples",def:[]},{key:"subtract",label:"",type:"hidden",def:[]},ee("localized","Localized colour clusters",!1),u("range","Range",1,100,40,1,{unit:"%"}),u("fuzz","Fuzziness",0,200,40,1),ee("invert","Invert",!1),X("preview","Preview",[[0,"None"],[1,"Grayscale"],[2,"Black matte"],[3,"White matte"],[4,"Quick mask"]],0),X("output","Result",[[0,"Selection only"],[1,"Delete the rest"],[2,"Fill with colour"],[3,"Keep colour, grey the rest"]],0),O("fill","Fill colour","#ffffff"),{key:"toTexture",label:"Texture (optional)",type:"maketexture"}],u:e=>{const t=tn(e).slice(0,wn),n=(e.subtract||[]).slice(0,kn),a=t.flatMap(s=>[s.x??.5,s.y??.5]),i=+e.output==4?0:+e.output,r=[...t.map(s=>s.c),...Array(8-t.length).fill("#000000"),...n.map(s=>s.c),...Array(4-n.length).fill("#000000"),e.fill];return F([+e.select,e.fuzz,e.invert?1:0,i,t.length,n.length,e.localized?1:0,e.range/100,...a],r)}},{id:"invert",name:"Invert",category:"adjust",shader:"select",mode:1,passes:1,params:[X("channel","Channels",[[0,"All (negative)"],[1,"Lightness only"],[2,"Red"],[3,"Green"],[4,"Blue"]],0),u("amount","Amount",0,1,1,.01)],u:e=>F([+e.channel,e.amount])}],$t=["Reds","Oranges","Yellows","Greens","Aquas","Blues","Purples","Magentas"],Ze=e=>$t.map((t,n)=>e+n),So=e=>.2126*e[0]+.7152*e[1]+.0722*e[2],Je=e=>{const t=fe(e),n=So(t);return t.map(a=>a-n)},Ot=(e,t,n=1)=>e.map((a,i)=>a+t[i]*n),Le=e=>[e,e,e],Dt=({lift:e=Le(0),gamma:t=Le(1),gain:n=Le(1),sat:a=1,contrast:i=1,pivot:r=.45,fade:s=0,amount:o=1,rolloff:l=0,shadowSat:c=1,keep:f=0})=>F([...e,...t,...n,a,i,r,s,o,l,c,f]),cn={teal:{name:"Teal & Orange",lift:[-.02,.015,.05],gamma:[1.03,1,.96],gain:[1.07,1,.88],sat:1.15,contrast:1.12,rolloff:.4},portra:{name:"Warm Portrait Film",lift:[.035,.02,0],gamma:[1.05,1.02,.96],gain:[1.03,1,.93],sat:.9,contrast:.95,fade:.22,rolloff:.7},coolfade:{name:"Cool Fade",lift:[0,.02,.05],gamma:[.98,1,1.04],gain:[.95,.98,1.02],sat:.8,contrast:.9,fade:.42,rolloff:.5},bleach:{name:"Bleach Bypass",sat:.45,contrast:1.35,rolloff:.3},cross:{name:"Cross Process",lift:[-.02,0,.09],gamma:[1,1.07,.9],gain:[1.05,1.08,.8],sat:1.25,contrast:1.2},matte:{name:"Cinematic Matte",lift:[.01,.015,.03],gamma:[1,1,1.02],gain:[1.02,1,.96],sat:.85,contrast:1.05,fade:.35,rolloff:.8},seventies:{name:"Vintage 70s",lift:[.05,.03,0],gamma:[1.04,1,.87],gain:[1,.97,.82],sat:.85,contrast:.92,fade:.3,rolloff:.6},golden:{name:"Golden Hour",lift:[.02,0,-.02],gamma:[1.08,1.02,.9],gain:[1.1,1.02,.85],sat:1.1,contrast:1.05,rolloff:.5},moody:{name:"Moody Green",lift:[-.01,.02,0],gamma:[.96,1.03,.97],gain:[.95,1,.92],sat:.72,contrast:1.15,fade:.1,shadowSat:.6},noir:{name:"Film Noir",gamma:Le(.95),sat:0,contrast:1.4,rolloff:.3},pastel:{name:"Pastel Dream",lift:[.06,.05,.07],gamma:[1.06,1.05,1.07],gain:[1,.98,1],sat:.75,contrast:.8,fade:.3},vivid:{name:"Vivid Pop",sat:1.4,contrast:1.15,rolloff:.3},arctic:{name:"Arctic Blue",lift:[0,.02,.06],gamma:[.96,1,1.06],gain:[.92,.98,1.06],sat:.9,contrast:1.05},neon:{name:"Cyberpunk Neon",lift:[.04,0,.08],gamma:[1.02,.94,1.1],gain:[1.08,.9,1.1],sat:1.3,contrast:1.15},desert:{name:"Desert Dust",lift:[.04,.025,.01],gamma:[1.05,1,.92],gain:[1.02,.96,.86],sat:.7,contrast:1.02,fade:.25},chrome:{name:"Classic Chrome",lift:[0,.01,.02],gamma:[.98,1,1],gain:[1,.98,.95],sat:.78,contrast:1.12,shadowSat:.7,rolloff:.5}},Po=[{id:"adj-basic",name:"Light & Colour",category:"adjust",shader:"photo",mode:0,passes:1,thumb:{contrast:.45,vibrance:.6,temp:.25},params:[u("exposure","Exposure",-3,3,0,.01,{unit:"EV"}),u("contrast","Contrast",-1,1,0,.01),u("highlights","Highlights",-1,1,0,.01),u("shadows","Shadows",-1,1,0,.01),u("whites","Whites",-1,1,0,.01),u("blacks","Blacks",-1,1,0,.01),u("temp","Temperature (cool ↔ warm)",-1,1,0,.01),u("tint","Tint (green ↔ magenta)",-1,1,0,.01),u("vibrance","Vibrance",-1,1,0,.01),u("saturation","Saturation",-1,1,0,.01)],main:["exposure","contrast","highlights","shadows","whites","blacks","temp","tint","vibrance","saturation"],u:e=>F([e.exposure,e.contrast,e.highlights,e.shadows,e.whites,e.blacks,e.temp,e.tint,e.vibrance,e.saturation])},{id:"adj-levels",name:"Levels",category:"adjust",shader:"photo",mode:1,passes:1,thumb:{inBlack:.12,inWhite:.85,gamma:1.2},params:[X("channel","Channel",[[0,"RGB"],[1,"Red"],[2,"Green"],[3,"Blue"]],0),u("inBlack","Black point",0,1,0,.005),u("gamma","Midtones",.1,4,1,.01),u("inWhite","White point",0,1,1,.005),u("outBlack","Output black",0,1,0,.005),u("outWhite","Output white",0,1,1,.005)],u:e=>F([e.inBlack,e.inWhite,e.gamma,e.outBlack,e.outWhite,+e.channel])},{id:"adj-hsl",name:"Colour Mixer (HSL)",category:"adjust",shader:"photo",mode:2,passes:1,thumb:{s0:.5,h3:-.6,s3:.4,s5:.7,l5:-.4},params:[X("band","Colour",$t.map((e,t)=>[t,e]),0),...$t.flatMap((e,t)=>[u("h"+t,`${e}: hue`,-1,1,0,.01),u("s"+t,`${e}: saturation`,-1,1,0,.01),u("l"+t,`${e}: brightness`,-1,1,0,.01)])],when:Object.fromEntries($t.flatMap((e,t)=>["h","s","l"].map(n=>[n+t,a=>+a.band===t]))),main:["band",...Ze("h"),...Ze("s"),...Ze("l")],u:e=>F([...Ze("h").map(t=>e[t]),...Ze("s").map(t=>e[t]),...Ze("l").map(t=>e[t])])},{id:"adj-detail",name:"Sharpen & Clarity",category:"adjust",shader:"photo",mode:3,passes:1,thumb:{sharpen:1.2,clarity:.6},params:[u("sharpen","Sharpen",0,3,.6,.01),u("radius","Sharpen radius",.5,4,1,.1,{unit:"px"}),u("texture","Texture (fine detail)",-1,1,0,.01),u("clarity","Clarity",-1,1,.25,.01),u("dehaze","Dehaze",-1,1,0,.01),u("cradius","Clarity radius",4,60,18,1,{unit:"px"})],u:(e,t)=>F([e.sharpen,e.radius*t,e.clarity,e.dehaze,e.cradius*t,e.texture])},{id:"adj-bw",name:"Black & White",category:"adjust",shader:"photo",mode:4,passes:1,params:[X("preset","Look",[["custom","Custom"],["default","Default"],["high","High contrast"],["infrared","Infrared"],["red","Red filter"],["blue","Blue filter"],["dark","Darker skies"]],"default"),u("red","Reds",-2,3,.4,.01),u("yellow","Yellows",-2,3,.6,.01),u("green","Greens",-2,3,.4,.01),u("cyan","Cyans",-2,3,.6,.01),u("blue","Blues",-2,3,.2,.01),u("magenta","Magentas",-2,3,.8,.01),O("tint","Tint colour","#c8a77a"),u("tintAmount","Tint",0,1,0,.01)],main:["preset","red","yellow","green","cyan","blue","magenta","tint","tintAmount"],when:Object.fromEntries(["red","yellow","green","cyan","blue","magenta"].map(e=>[e,t=>t.preset==="custom"])),u:e=>{const t={default:[.4,.6,.4,.6,.2,.8],high:[.4,.6,.4,.6,-.1,.4].map(n=>n*1.25),infrared:[-.4,2,1.4,-.6,-.6,1.1],red:[1.2,1.1,-.1,-.5,-.5,.9],blue:[0,0,.2,1.1,1.4,.4],dark:[.6,.8,.4,-.1,-.4,.4]}[e.preset]||[e.red,e.yellow,e.green,e.cyan,e.blue,e.magenta];return F([...t,e.tintAmount],[e.tint])}},{id:"grade-look",name:"Film Looks",category:"grade",shader:"grade",mode:0,passes:1,params:[X("look","Look",Object.entries(cn).map(([e,t])=>[e,t.name]),"teal"),u("amount","Strength",0,1,1,.01),u("fade","Extra fade",0,1,0,.01)],u:e=>{const t=cn[e.look]||cn.teal;return Dt({...t,fade:Math.min(1,(t.fade||0)+e.fade),amount:e.amount})}},{id:"grade-wheels",name:"Colour Wheels",category:"grade",shader:"grade",mode:0,passes:1,thumb:{shadowStr:.7,highStr:.6},params:[O("shadow","Shadows colour","#2f7f9e"),u("shadowStr","Shadows tint",0,1,.35,.01),u("shadowLum","Shadows brightness",-1,1,0,.01),O("mid","Midtones colour","#c9a27c"),u("midStr","Midtones tint",0,1,0,.01),u("midLum","Midtones brightness",-1,1,0,.01),O("high","Highlights colour","#ffb36b"),u("highStr","Highlights tint",0,1,.3,.01),u("highLum","Highlights brightness",-1,1,0,.01),u("sat","Saturation",0,2,1,.01),u("contrast","Contrast",.5,1.6,1,.01),ee("keep","Keep brightness",!1)],main:["shadow","shadowStr","shadowLum","mid","midStr","midLum","high","highStr","highLum","sat","contrast"],u:e=>Dt({lift:Ot(Le(e.shadowLum*.12),Je(e.shadow),e.shadowStr*.5),gamma:Ot(Le(1+e.midLum*.45),Je(e.mid),e.midStr*.8),gain:Ot(Le(1+e.highLum*.35),Je(e.high),e.highStr*.6),sat:e.sat,contrast:e.contrast,keep:e.keep?1:0})},{id:"grade-split",name:"Split Toning",category:"grade",shader:"grade",mode:0,passes:1,params:[O("shadow","Shadows colour","#1f5f8b"),O("high","Highlights colour","#ffb15e"),u("amount","Strength",0,1,.55,.01),u("balance","Balance (shadows ↔ highlights)",-1,1,0,.01),ee("keep","Keep brightness",!0)],u:e=>Dt({lift:Je(e.shadow).map(t=>t*e.amount*.45*(1-Math.max(0,e.balance))),gain:Ot(Le(1),Je(e.high),e.amount*.55*(1+Math.min(0,e.balance))),keep:e.keep?1:0})},{id:"grade-matte",name:"Matte & Fade",category:"grade",shader:"grade",mode:0,passes:1,params:[u("fade","Fade",0,1,.45,.01),u("rolloff","Soft highlights",0,1,.6,.01),u("sat","Saturation",0,2,.88,.01),u("contrast","Contrast",.5,1.6,.96,.01),O("tint","Shadow tint","#25324a"),u("tintStr","Shadow tint strength",0,1,.3,.01)],u:e=>Dt({lift:Je(e.tint).map(t=>t*e.tintStr*.3),fade:e.fade,rolloff:e.rolloff,sat:e.sat,contrast:e.contrast})}],gt=(e,t,n,a,i,r={})=>({id:e,name:t,category:"glass",shader:"glass",mode:n,passes:1,params:a,u:i,...r}),Mo=[gt("glass-fluted","Fluted Glass",0,[u("width","Rib width",4,200,34,1,{unit:"px"}),u("refraction","Refraction",-2,2,1,.01),u("angle","Angle",-90,90,0,1,{unit:"°"}),X("profile","Rib shape",[[0,"Round reeds"],[1,"Prism (sharp)"],[2,"Soft wave"]],0),u("frost","Frost along ribs",0,60,4,.5,{unit:"px"}),u("highlight","Highlight",0,1,.35,.01),u("shadow","Shadow",0,1,.45,.01),u("dispersion","Rainbow edges",0,.5,.06,.005),O("tint","Glass tint","#d8ecf0"),u("tintAmount","Tint",0,1,0,.01)],(e,t)=>F([e.width*t,e.refraction,e.angle,+e.profile,e.frost*t,e.highlight,e.shadow,e.dispersion,e.tintAmount],[e.tint]),{main:["width","refraction","angle","profile","frost","highlight","shadow","dispersion"]}),gt("glass-frosted","Frosted Glass",1,[u("frost","Frost",0,60,14,.5,{unit:"px"}),u("grain","Grain size",1,24,2,.5,{unit:"px"}),u("sheen","Sheen",0,1,.35,.01),O("tint","Glass tint","#eaf4ff"),u("tintAmount","Tint",0,1,.15,.01)],(e,t)=>F([e.frost*t,e.grain*t,e.sheen,e.tintAmount],[e.tint])),gt("glass-blocks","Glass Blocks",2,[u("size","Block size",8,300,70,1,{unit:"px"}),u("refraction","Refraction",-1.5,1.5,.8,.01),u("bevel","Bevel",0,1,.3,.01),u("frost","Frost",0,40,3,.5,{unit:"px"}),u("highlight","Highlight",0,1,.5,.01),u("shadow","Shadow",0,1,.5,.01),u("dispersion","Rainbow edges",0,.5,.04,.005),O("tint","Glass tint","#cfe8e4"),u("tintAmount","Tint",0,1,0,.01)],(e,t)=>F([e.size*t,e.refraction,e.bevel,e.frost*t,e.highlight,e.shadow,e.dispersion,e.tintAmount],[e.tint])),gt("glass-wavy","Wavy Glass",3,[u("scale","Wave size",8,400,90,1,{unit:"px"}),u("strength","Strength",0,120,24,.5,{unit:"px"}),u("stretch","Stretch (tall ↔ flat)",.2,6,2.5,.05),u("frost","Frost",0,40,1,.5,{unit:"px"}),u("highlight","Highlight",0,1,.4,.01),u("dispersion","Rainbow edges",0,.5,.08,.005),O("tint","Glass tint","#d9f0ff"),u("tintAmount","Tint",0,1,0,.01)],(e,t)=>F([e.scale*t,e.strength*t,e.frost*t,e.highlight,e.dispersion,e.stretch,e.tintAmount],[e.tint])),gt("glass-panel","Liquid Glass Panel",4,[u("cx","Centre X",0,1,.5,.005),u("cy","Centre Y",0,1,.5,.005),u("w","Width",.05,1.2,.62,.005),u("h","Height",.05,1.2,.4,.005),u("corner","Corner radius",0,300,60,1,{unit:"px"}),u("blur","Blur behind",0,60,14,.5,{unit:"px"}),u("refraction","Edge bend",0,120,36,.5,{unit:"px"}),u("edge","Edge thickness",2,120,34,1,{unit:"px"}),u("rim","Rim light",0,1,.55,.01),u("dispersion","Rainbow edges",0,.5,.12,.005),u("shadow","Shadow",0,1,.45,.01),O("tint","Glass tint","#ffffff"),u("tintAmount","Milkiness",0,1,.25,.01)],(e,t)=>F([e.cx,e.cy,e.w,e.h,e.corner*t,e.blur*t,e.refraction*t,e.rim,e.dispersion,e.tintAmount,e.edge*t,e.shadow],[e.tint]),{main:["cx","cy","w","h","corner","blur","refraction","rim"]})],Be=(e,t,n,a,i,r={})=>({id:e,name:t,category:"lighting",shader:"lighting",mode:n,passes:1,params:a,u:i,...r}),zo=[Be("light-leak","Light Leak",0,[u("intensity","Intensity",0,2,.9,.01),u("size","Size",.05,1.5,.55,.01),u("angle","Comes from",-180,180,0,1,{unit:"°"}),u("warp","Shape",0,1.5,.8,.01),u("core","Hot core",0,1,.35,.01),O("a","Colour 1","#ff7a2f"),O("b","Colour 2","#ff2d6f"),re(7)],e=>F([e.intensity,e.size,e.angle,e.warp,e.core],[e.a,e.b])),Be("light-flare","Lens Flare",1,[u("cx","Light X",-.2,1.2,.78,.005),u("cy","Light Y",-.2,1.2,.22,.005),u("intensity","Intensity",0,2,1,.01),u("size","Size",.2,3,1,.01),u("streaks","Star streaks",0,1,.5,.01),u("ghosts","Lens ghosts",0,1,.6,.01),u("anamorphic","Long streak",0,1,.3,.01),u("halo","Halo ring",0,1,.4,.01),O("tint","Tint","#fff1d6")],e=>F([e.cx,e.cy,e.intensity,e.size,e.streaks,e.ghosts,e.anamorphic,e.halo],[e.tint]),{main:["cx","cy","intensity","size","streaks","ghosts","anamorphic","halo","tint"]}),Be("light-rays","Light Rays",2,[u("cx","Light X",-.2,1.2,.5,.005),u("cy","Light Y",-.2,1.2,.15,.005),u("intensity","Intensity",0,2,.8,.01),u("length","Ray length",.05,1,.6,.01),u("threshold","Only bright parts",0,1,.55,.01),O("color","Colour","#fff0cf")],e=>F([e.cx,e.cy,e.intensity,e.length,e.threshold],[e.color])),Be("light-spot","Spotlight",3,[u("cx","Centre X",0,1,.5,.005),u("cy","Centre Y",0,1,.45,.005),u("size","Size",.05,1.5,.45,.005),u("softness","Softness",0,1,.7,.01),u("ambient","Darken the rest",0,1,.6,.01),u("boost","Brighten the light",0,1,.15,.01),u("stretch","Stretch",.2,4,1,.01),u("angle","Angle",-90,90,0,1,{unit:"°"}),O("color","Light colour","#ffe2b8")],e=>F([e.cx,e.cy,e.size,e.softness,e.ambient,e.boost,e.stretch,e.angle],[e.color]),{main:["cx","cy","size","softness","ambient","boost","color"]}),Be("light-window","Window Light",4,[u("angle","Angle",-90,90,25,1,{unit:"°"}),u("period","Blind spacing",8,400,90,1,{unit:"px"}),u("open","Light gap",.05,.95,.55,.01),u("softness","Softness",0,.5,.12,.005),u("darkness","Shadow darkness",0,1,.45,.01),u("perspective","Perspective",-1,1,.3,.01),u("boost","Brighten the light",0,1,.2,.01),O("light","Light colour","#ffd9a0"),O("shade","Shadow colour","#4b5a8a")],(e,t)=>F([e.angle,e.period*t,e.open,e.softness,e.darkness,e.perspective,e.boost],[e.light,e.shade])),Be("light-gels","Colour Gels",5,[O("a","Colour 1","#ff2bd6"),O("b","Colour 2","#20d5ff"),u("angle","Direction",-180,180,0,1,{unit:"°"}),u("strength","Strength",0,1,.7,.01),u("spread","Blend width",.02,2,.8,.01)],e=>F([e.angle,e.strength,e.spread],[e.a,e.b])),Be("light-haze","Sun Glow & Haze",6,[u("cx","Sun X",-.2,1.2,.85,.005),u("cy","Sun Y",-.2,1.2,.12,.005),u("intensity","Glow",0,2,.9,.01),u("size","Size",.05,1.5,.6,.01),u("haze","Haze",0,1,.35,.01),O("color","Colour","#ffc27a")],e=>F([e.cx,e.cy,e.intensity,e.size,e.haze],[e.color]))],Bn=[...ko,...Po,...zo,...Mo,...oo,...wo,...Os,...Rs,...qs,...Ns,...Us,...js,...Ys,...eo],Z=Object.fromEntries([...Bn,ks].map(e=>[e.id,e])),Ae=e=>{const t={};for(const n of e.params)n.type!=="maketexture"&&(t[n.key]=structuredClone(n.def));return t},Sn=(e,t)=>({...Ae(e),...t||{}}),Nt=1200,Co=176;class To{constructor(t,n){this.engine=t,this.canvas=n,this.original=null,this.preview=null,this.thumbSrc=null,this.dirty=!1,this.running=!1,this.timer=0,this.thumbGen=0,this.thumbs=new Map,W("structure",()=>this.request()),W("params",()=>this.request()),W("textures",()=>this.request()),W("view",a=>a?.render&&this.request())}get ref(){return this.original?Math.min(Nt,Math.max(this.original.width,this.original.height)):Nt}items(t=y.stack){return t.filter(n=>n.enabled&&Z[n.type]).map(n=>{const a=Z[n.type];return{id:n.id,clip:n.clip||null,def:a,v:Sn(a,n.params),opacity:n.opacity,blend:+n.blend}})}itemsUpTo(t,n=!1,a=null){const i=y.stack.findIndex(o=>o.id===t),r=this.items(y.stack.slice(0,n?i+1:i)),s=r[r.length-1];return n&&a&&s?.id===t&&(r[r.length-1]={...s,v:{...s.v,...a},opacity:1,blend:0}),r}async renderUpTo(t,n=!1,a=null){const i=await this.engine.render(this.preview,this.itemsUpTo(t,n,a),{ref:this.ref}),r=await this.engine.toImageData(i);return this.engine.releaseResult(i),r}async setImage(t){this.original?.close?.(),this.preview&&this.engine.releaseSource(this.preview),this.original=t.bitmap;const n=await qt(t.bitmap,Nt);this.preview=this.engine.makeSource(n),n!==t.bitmap&&n.close(),this.engine.keepSizes?.([[this.preview.w,this.preview.h],[this.thumbSrc?.w,this.thumbSrc?.h]].filter(a=>a[0])),y.image={name:t.name,w:t.w,h:t.h,type:t.type},G("image"),await this.setThumbSource(t.bitmap),this.request(!0)}async setThumbSource(t){const n=await qt(t,Co);this.thumbSrc&&this.engine.releaseSource(this.thumbSrc),this.thumbSrc=this.engine.makeSource(n),n!==t&&n.close(),this.renderThumbs()}request(t=!1){if(this.dirty=!0,y.render.pending=!0,this.running)return;const n=this.items().some(i=>i.def.cpu);clearTimeout(this.timer);const a=()=>{this.running||(this.running=!0,requestAnimationFrame(()=>this.loop()))};n&&!t?this.timer=setTimeout(a,130):a()}async loop(){for(;this.dirty;){this.dirty=!1;try{await this.renderOnce()}catch(t){console.error("Render failed",t),y.render.error=String(t?.message||t),G("status")}await new Promise(t=>requestAnimationFrame(t))}this.running=!1,y.render.pending=!1,G("status")}async renderOnce(){if(!this.preview)return;const t=performance.now();let n=y.before?[]:this.items();const a=y.stack.find(r=>r.id===y.selectedId);!y.before&&a?.type==="color-range"&&a.enabled&&+a.params.preview>0&&(n=this.itemsUpTo(a.id,!0,{output:10+ +a.params.preview}));const i=await this.engine.render(this.preview,n,{ref:this.ref});this.engine.present(i,this.canvas),this.engine.releaseResult(i),y.render.ms=performance.now()-t,y.render.count++,y.render.error=null,y.render.skipped=this.engine.supports?n.filter(r=>!this.engine.supports(r.def.id,r.def)).map(r=>r.def.name):[],G("status")}async exportImage({format:t="image/png",quality:n=.92,onProgress:a}={}){if(!this.original)throw new Error("No image loaded");const i=this.engine.maxTextureSize||8192,r=this.original.width,s=this.original.height;let o=this.original,l="";Math.max(r,s)>i&&(o=await qt(this.original,i),l=`Image exceeds this GPU's ${i}px texture limit; exported at ${o.width}×${o.height}.`),a?.("Uploading original…");const c=this.engine.makeSource(o);try{a?.(`Rendering ${c.w}×${c.h}…`);const f=await this.engine.render(c,this.items(),{ref:this.ref});a?.("Encoding…");const d=await this.engine.toImageData(f);this.engine.releaseResult(f);const p=new OffscreenCanvas(d.width,d.height);p.getContext("2d").putImageData(d,0,0);let g=p;if(t==="image/jpeg"){g=new OffscreenCanvas(d.width,d.height);const m=g.getContext("2d");m.fillStyle="#ffffff",m.fillRect(0,0,d.width,d.height),m.drawImage(p,0,0)}return{blob:await g.convertToBlob({type:t,quality:n}),w:d.width,h:d.height,note:l}}finally{this.engine.releaseSource(c),o!==this.original&&o.close()}}async renderThumbs(){const t=++this.thumbGen;for(const n of Bn){if(t!==this.thumbGen||!this.thumbSrc)return;if(this.engine.supports&&!this.engine.supports(n.id,n)){this.thumbs.set(n.id,null),G("thumb",n.id);continue}try{const a={def:n,v:{...Ae(n),...n.thumb},opacity:1,blend:0};let i=this.thumbSrc;n.text&&(i=this.textThumb||=this.engine.makeSource(await createImageBitmap(new ImageData(176,120))),a.v={...a.v,text:"Aa",size:200,y:.54,x:.5,uppercase:!1});const r=await this.engine.render(i,[a],{ref:440});let s=await this.engine.toImageData(r);if(this.engine.releaseResult(r),n.text){const o=new OffscreenCanvas(s.width,s.height),l=o.getContext("2d");l.fillStyle="#8d8f96",l.fillRect(0,0,s.width,s.height);const c=new OffscreenCanvas(s.width,s.height);c.getContext("2d").putImageData(s,0,0),l.drawImage(c,0,0),s=l.getImageData(0,0,s.width,s.height)}this.thumbs.set(n.id,s)}catch(a){console.warn("thumb failed",n.id,a),this.thumbs.set(n.id,null)}G("thumb",n.id),await new Promise(a=>setTimeout(a,0))}}}const _t=()=>JSON.stringify({stack:y.stack,selectedId:y.selectedId}),aa=(e,t)=>JSON.stringify(JSON.parse(e).stack)===JSON.stringify(JSON.parse(t).stack);let Ee=[],Qe=[],Pe=_t();const ia=e=>{const t=JSON.parse(e);y.stack=t.stack,y.selectedId=t.selectedId,Pa(y.stack),Pe=e,G("structure"),G("history")},V={commit(){const e=_t();if(e!==Pe){if(aa(e,Pe)){Pe=e;return}Ee.push(Pe),Ee.length>200&&Ee.shift(),Qe=[],Pe=e,G("history")}},undo(){this.commit(),Ee.length&&(Qe.push(Pe),ia(Ee.pop()))},redo(){Qe.length&&(Ee.push(Pe),ia(Qe.pop()))},canUndo:()=>Ee.length>0||!aa(_t(),Pe),canRedo:()=>Qe.length>0,clear(){Ee=[],Qe=[],Pe=_t(),G("history")}},Ue=e=>y.stack.find(t=>t.id===e);let Pn=null;const Na=e=>{Pn=e};function Ie(e,t={},n={}){const a=Z[e];if(!a)throw new Error("Unknown effect "+e);a.text&&!y.image&&Pn&&Pn();const i={id:Jt(),type:e,params:{...Ae(a),...structuredClone(t)},enabled:!0,opacity:1,blend:0,...n};return y.stack.push(i),y.selectedId=i.id,V.commit(),G("structure"),i}function Fn(e){for(const t of e)y.stack.push({id:Jt(),type:"image",params:{...Ae(Z.image),...t},enabled:!0,opacity:1,blend:0});y.selectedId=y.stack[y.stack.length-1]?.id??null,V.commit(),G("structure")}function nn(e){const t=y.stack.findIndex(n=>n.id===e);if(!(t<0)){y.stack.splice(t,1);for(const n of y.stack)n.clip===e&&(n.clip=null,n.enabled=!1);y.selectedId===e&&(y.selectedId=y.stack[Math.min(t,y.stack.length-1)]?.id??null),V.commit(),G("structure")}}const _a=e=>!!(Z[e]?.text||Z[e]?.image||Z[e]?.maskMode!=null);function Vt(e,t){const n=Ue(e);if(!n)return;n.clip=t||null;const a=Ue(t);if(a&&(Z[a.type].image||Z[a.type].text)){y.stack.splice(y.stack.indexOf(n),1);let i=y.stack.indexOf(a)+1;for(;y.stack[i]?.clip===a.id;)i++;y.stack.splice(i,0,n)}V.commit(),G("structure")}function $n(e){const t=y.stack.findIndex(a=>a.id===e);if(t<0)return;const n={...structuredClone(y.stack[t]),id:Jt()};y.stack.splice(t+1,0,n),y.selectedId=n.id,V.commit(),G("structure")}function Xt(e,t){const n=y.stack.findIndex(i=>i.id===e);if(n<0||(t=Math.max(0,Math.min(y.stack.length-1,t)),n===t))return;const[a]=y.stack.splice(n,1);y.stack.splice(t,0,a),V.commit(),G("structure")}function Pt(e){y.selectedId!==e&&(y.selectedId=e,G("structure"))}function Mt(e,t,n,a=!0){const i=Ue(e);i&&(i[t]=n,G("params",{id:e,field:t}),a&&V.commit())}function j(e,t,n,a=!0){const i=Ue(e);i&&(i.params[t]=n,G("params",{id:e,key:t}),a&&V.commit())}function Ua(e,t){const n=Ue(e);n&&(n.params[t]=structuredClone(Ae(Z[n.type])[t]),V.commit(),G("structure"))}function ja(e){const t=Ue(e);if(!t)return;const{asset:n}=t.params;t.params=Ae(Z[t.type]),n&&(t.params.asset=n),t.opacity=1,t.blend=0,V.commit(),G("structure")}const bt=(e,t)=>e+Math.random()*(t-e);function Ha(e){const t=Ue(e);if(!t)return;const n=Z[t.type];for(const a of n.params)if(!(a.type==="maketexture"||a.key==="preview")){if(a.type==="range"){const i=a.max-a.min,r=a.min+i*(.15+.7*Math.random());t.params[a.key]=a.key==="seed"?Math.floor(bt(0,999)):Math.round(r/a.step)*a.step}else if(a.type==="select")t.params[a.key]=a.options[Math.floor(Math.random()*a.options.length)][0];else if(a.type==="toggle")t.params[a.key]=Math.random()<.3?!a.def:a.def;else if(a.type==="color")t.params[a.key]=jt(...sa(Math.random(),bt(.45,.9),bt(.25,.65)));else if(a.type==="gradient"){const i=3+Math.floor(Math.random()*3),r=Math.random();t.params[a.key]=Array.from({length:i},(s,o)=>({pos:o/(i-1),color:jt(...sa((r+o*bt(.08,.25))%1,bt(.5,.95),.12+.76*o/(i-1)))}))}}V.commit(),G("structure")}function sa(e,t,n){const a=i=>{const r=(i+e*12)%12;return n-t*Math.min(n,1-n)*Math.max(-1,Math.min(r-3,Math.min(9-r,1)))};return[a(0),a(8),a(4)]}function Nn(e){const t=e.map(n=>({id:Jt(),type:n.type,params:{...Ae(Z[n.type]),...structuredClone(n.params||{})},enabled:n.enabled!==!1,opacity:n.opacity??1,blend:n.blend??0}));e.forEach((n,a)=>{Number.isInteger(n.clipTo)&&t[n.clipTo]&&(t[a].clip=t[n.clipTo].id)}),y.stack=t,Pa(y.stack),y.selectedId=y.stack[y.stack.length-1]?.id??null,V.commit(),G("structure")}function Ya(){Nn([])}const Eo=Ne,Lo=Object.freeze(Object.defineProperty({__proto__:null,addEffect:Ie,addImages:Fn,clearStack:Ya,currentEffect:Eo,duplicateEffect:$n,isElement:_a,moveEffect:Xt,randomizeEffect:Ha,removeEffect:nn,replaceStack:Nn,resetEffect:ja,resetParam:Ua,select:Pt,setCanvasHook:Na,setClip:Vt,setField:Mt,setParam:j},Symbol.toStringTag,{value:"Module"})),Va="pixellab.presets.v1",N=(e,t={},n=1,a=0)=>({type:e,params:t,opacity:n,blend:a}),Io=[{id:"b-ascii-neon",name:"ASCII Neon",builtin:!0,stack:[N("ascii",{cell:11,ramp:"detailed",glow:.85,wash:.12,saturation:2,contrast:1.4,edges:.65}),N("blur-bloom",{threshold:.6,amount:.7}),N("vignette",{amount:.45})]},{id:"b-ascii-term",name:"ASCII Terminal",builtin:!0,stack:[N("ascii",{cell:12,colorMode:1,glow:.8,wash:0,edges:.7,contrast:1.45}),N("glitch-scan",{intensity:.25}),N("vignette",{amount:.6})]},{id:"b-ascii-paper",name:"ASCII Typewriter",builtin:!0,stack:[N("ascii",{cell:10,colorMode:1,ink:"#1c1a17",bg:"#efe7d6",glow:0,wash:0,edges:.7,contrast:1.35}),N("tex-paper",{intensity:.55},1,1)]},{id:"b-riso",name:"Risograph Print",builtin:!0,stack:[N("tex-riso",{ink:"#e8467c",paper:"#f4eddc",intensity:.85}),N("tex-paper",{intensity:.6},1,1),N("glitch-rgb",{rOff:3,gOff:0,bOff:-2,direction:20},.5)]},{id:"b-cyber",name:"Cyber Glitch",builtin:!0,stack:[N("grad-tri",{shadow:"#07021f",mid:"#ff2bd6",highlight:"#00f0ff"}),N("glitch-hdisp",{strength:60,intensity:.5,seed:21}),N("glitch-rgb",{rOff:14,bOff:-14}),N("glitch-scan",{intensity:.5}),N("blur-bloom",{threshold:.7,amount:1})]},{id:"b-xerox",name:"Xerox Poster",builtin:!0,stack:[N("tex-xerox",{contrast:1.7,intensity:.6}),N("tex-dust",{intensity:.9,density:.6}),N("tex-bleed",{intensity:.5},.7)]},{id:"b-news",name:"Vintage Newspaper",builtin:!0,stack:[N("halftone-news",{spacing:6,size:6.5}),N("tex-paper",{tint:"#e6d9bb",intensity:.8},1,1),N("tex-vintage",{intensity:.3},.55),N("tex-dust",{intensity:.7})]},{id:"b-retro",name:"Retro Gaming",builtin:!0,stack:[N("dither-pixel",{pixelSize:5,palette:"gameboy"}),N("glitch-scan",{scanFreq:3,intensity:.35}),N("vignette",{amount:.5})]},{id:"b-duo",name:"Editorial Duotone",builtin:!0,stack:[N("grad-duo",{shadow:"#0b1d3a",highlight:"#ffcf8b",contrast:1.15}),N("tex-film",{intensity:.5}),N("vignette",{amount:.55,softness:.7})]},{id:"b-psy",name:"Psychedelic Distortion",builtin:!0,stack:[N("grad-multi",{stops:[{pos:0,color:"#12005e"},{pos:.25,color:"#ff00a8"},{pos:.5,color:"#ffd800"},{pos:.75,color:"#00e5a0"},{pos:1,color:"#3d5aff"}]}),N("dist-swirl",{angle:420,radius:.7}),N("dist-wave",{amp:14,wl:90,both:!0}),N("glitch-chroma",{rOff:10,bOff:-10})]},{id:"b-film",name:"Analog Film",builtin:!0,stack:[N("tex-vintage",{intensity:.45}),N("tex-film",{intensity:.8,grain:1.8}),N("blur-glow",{amount:.5,threshold:.55,radius:22,tint:"#ffd9a8"}),N("vignette",{amount:.6})]},{id:"b-cmyk",name:"Experimental CMYK",builtin:!0,stack:[N("halftone-cmyk",{size:8,spacing:9,angM:62}),N("glitch-rgb",{rOff:6,bOff:-6,direction:90},.8),N("tex-paper",{intensity:.5},1,1)]},{id:"b-engrave",name:"Monochrome Engraving",builtin:!0,stack:[N("emboss-engrave",{frequency:6,strength:.8}),N("tex-paper",{tint:"#f1e9d6",intensity:.55},1,1),N("vignette",{amount:.35})]}];function Ao(){try{return JSON.parse(localStorage.getItem(Va)||"[]")}catch{return[]}}const _n=()=>localStorage.setItem(Va,JSON.stringify(y.presets.filter(e=>!e.builtin)));function Oo(){y.presets=[...Io,...Ao()],G("presets")}const Xa=e=>e.map(t=>({clipTo:t.clip?e.findIndex(n=>n.id===t.clip):void 0,type:t.type,params:structuredClone(t.params),opacity:t.opacity,blend:t.blend,enabled:t.enabled})),Mn=e=>!!Z[e.type]?.image,Wa=()=>{const e=new Set(y.stack.filter(Mn).map(t=>t.id));return Xa(y.stack.filter(t=>!Mn(t)&&!e.has(t.clip)))};function Do(e){e=(e||"").trim()||"Untitled preset",y.presets.push({id:"c-"+Date.now().toString(36),name:e,builtin:!1,stack:Wa()}),_n(),G("presets")}function Ro(e){const t=y.presets.find(n=>n.id===e);t&&(y.presets.push({id:"c-"+Date.now().toString(36),name:t.name+" copy",builtin:!1,stack:structuredClone(t.stack)}),_n(),G("presets"))}function Go(e){const t=y.presets.find(n=>n.id===e);!t||t.builtin||(y.presets=y.presets.filter(n=>n.id!==e),_n(),G("presets"))}function qo(e){const t=y.presets.find(i=>i.id===e);if(!t)return;const n=Xa(y.stack.filter(Mn)).map(i=>i.clipTo===-1?{...i,clipTo:void 0}:i),a=t.stack.filter(i=>Z[i.type]).map(i=>({...i,clipTo:Number.isInteger(i.clipTo)?i.clipTo+n.length:void 0}));Nn([...n,...a])}function Bo(e,t){const n=p=>document.getElementById(p),a=n("file-input");let i=!0;const r=p=>{i=p,a.click()},s=()=>r(!0);n("btn-add").onclick=()=>r(!1),n("btn-paste").onclick=()=>t.paste(),n("btn-copy").onclick=()=>t.copy(),n("btn-upload").onclick=s,n("empty-upload").onclick=s,n("empty-sample").onclick=()=>t.sample(),n("empty-blank").onclick=()=>t.blank(1600,1e3,"transparent"),n("new-canvas").onchange=p=>{const[g,b]=p.target.value.split(":");if(p.target.value="",!b)return;const[m,v]=b.split("x").map(Number);t.blank(m,v,g)},a.onchange=()=>{t.files([...a.files],{replace:i}),a.value=""},n("btn-undo").onclick=()=>V.undo(),n("btn-redo").onclick=()=>V.redo(),n("btn-reset").onclick=()=>{y.stack.length&&Ya()};const o=n("btn-before"),l=p=>{y.before=p,o.classList.toggle("on",p),o.setAttribute("aria-pressed",String(p)),G("view",{render:!0})};o.onclick=()=>l(!y.before),n("z-out").onclick=()=>t.view.zoomBy(1/1.25),n("z-in").onclick=()=>t.view.zoomBy(1.25),n("z-fit").onclick=()=>t.view.fit(),n("z-100").onclick=()=>t.view.actual();for(const p of["pointerdown","dblclick"])n("zoom").addEventListener(p,g=>g.stopPropagation());n("btn-export").onclick=()=>t.export();const c=()=>{n("btn-undo").disabled=!V.canUndo(),n("btn-redo").disabled=!V.canRedo(),n("btn-reset").disabled=!y.stack.length,n("btn-copy").disabled=!y.image};W("history",c),W("image",c),W("params",c),W("structure",c),W("zoom",()=>{n("z-label").textContent=Math.round(y.zoom*100)+"%"});const f=n("engine-pill"),d=()=>{const p=y.engine;f.className="pill "+(p.kind==="webgpu"?"ok":p.kind==="canvas2d"?"warn":p.kind==="error"?"bad":"");const g=y.render.count?` · ${y.render.ms.toFixed(0)}ms`:"";f.querySelector("span").textContent=p.kind==="webgpu"?"GPU":p.kind==="canvas2d"?"Limited mode, no GPU":p.label,f.title=`${p.label}${g}
CPU: ${p.cpu}${p.problems?.length?`
Shader problems:
`+p.problems.join(`
`):""}${y.render.skipped?.length?`
Skipped (unsupported in fallback): `+y.render.skipped.join(", "):""}`};W("status",d),d(),c(),window.addEventListener("keydown",p=>{if(!document.getElementById("modal").hidden||document.querySelector("#viewport.cropping"))return;const g=p.target.tagName,b=g==="INPUT"&&p.target.type!=="range"||g==="SELECT"||g==="TEXTAREA",m=p.ctrlKey||p.metaKey;m&&p.key.toLowerCase()==="z"&&!b?(p.preventDefault(),p.shiftKey?V.redo():V.undo()):m&&p.key.toLowerCase()==="y"&&!b?(p.preventDefault(),V.redo()):m&&p.key.toLowerCase()==="c"&&!p.shiftKey&&!b&&y.image&&!String(getSelection())?(p.preventDefault(),t.copy()):p.key==="\\"&&!b&&!p.repeat?l(!0):(p.key==="0"||p.key==="f")&&!b&&!m?t.view.fit():p.key==="1"&&!b&&!m?t.view.actual():!b&&!m&&(p.key==="Delete"||p.key==="Backspace")&&y.selectedId?(p.preventDefault(),nn(y.selectedId)):!b&&m&&p.key.toLowerCase()==="d"&&y.selectedId&&(p.preventDefault(),$n(y.selectedId))}),window.addEventListener("keyup",p=>{p.key==="\\"&&l(!1)})}const Fo={grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',text:'<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',ascii:'<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',texture:'<path d="M12 3l9 5-9 5-9-5 9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>',dots:'<g fill="currentColor" stroke="none"><circle cx="6" cy="6" r="2.6"/><circle cx="13" cy="6" r="2"/><circle cx="19" cy="6" r="1.3"/><circle cx="6" cy="13" r="2"/><circle cx="13" cy="13" r="1.5"/><circle cx="19" cy="13" r="1"/><circle cx="6" cy="19" r="1.3"/><circle cx="13" cy="19" r="1"/></g>',color:'<path d="M12 3s6.5 6.6 6.5 11.2a6.5 6.5 0 0 1-13 0C5.500 9.600 12 3 12 3z"/>',distort:'<path d="M3 8c3-4 6-4 9 0s6 4 9 0M3 16c3-4 6-4 9 0s6 4 9 0"/>',light:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>',star:'<path d="M12 4l2.500 5.100 5.600.8-4 4 .9 5.600-5-2.700-5 2.700.9-5.600-4-4 5.600-.8L12 4z"/>',presets:'<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1z"/>',undo:'<path d="M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3"/>',redo:'<path d="M16 5l4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h3"/>',compare:'<rect x="3.500" y="5" width="17" height="14" rx="2"/><path d="M12 3v18"/>',eye:'<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',eyeOff:'<path d="M4 4l16 16M9.500 5.900A9 9 0 0 1 12 5.500c6 0 9.500 6.500 9.500 6.500a16 16 0 0 1-3 3.700M6 7.700A16 16 0 0 0 2.500 12S6 18.500 12 18.500c1.600 0 3-.4 4.200-1.100"/>',left:'<path d="M14 6l-6 6 6 6"/>',right:'<path d="M10 6l6 6-6 6"/>',copy:'<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 5.500a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1"/>',reset:'<path d="M5 5v5h5M5.500 10a7.500 7.500 0 1 1-1 4"/>',shuffle:'<path d="M4 7h3.500l8 10H20M4 17h3.500l2.500-3M13 10l2.500-3H20M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500"/>',trash:'<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7"/>',close:'<path d="M7 7l10 10M17 7L7 17"/>',paste:'<path d="M9 5H6.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H15"/><rect x="9" y="3.5" width="6" height="3.500" rx="1"/>',image:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4.500 4 3.500 3-2.500 4 3.500"/>',magic:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.500 2.500M15.500 15.500L18 18M18 6l-2.500 2.500M8.500 15.500L6 18"/>',crop:'<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>',glass:'<path d="M5 3.5h14v17H5z"/><path d="M9.5 3.5c1.200 5.700 1.200 11.300 0 17M14.500 3.500c1.200 5.700 1.200 11.300 0 17"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',grip:'<g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.500"/><circle cx="15" cy="6" r="1.500"/><circle cx="9" cy="12" r="1.500"/><circle cx="15" cy="12" r="1.500"/><circle cx="9" cy="18" r="1.500"/><circle cx="15" cy="18" r="1.500"/></g>'},pe=(e,t=18)=>`<svg class="ico" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${Fo[e]||""}</svg>`,$o=(e=document)=>e.querySelectorAll("[data-icon]").forEach(t=>t.insertAdjacentHTML("afterbegin",pe(t.dataset.icon))),et=(e,t,n)=>Math.min(n,Math.max(t,e)),Ka=e=>"#"+e.map(t=>Math.round(t).toString(16).padStart(2,"0")).join(""),oa=(e,t)=>Math.hypot((e[0]-t[0])*.9,(e[1]-t[1])*1.2,(e[2]-t[2])*.8)/1.7;function No(e,t){const a=new OffscreenCanvas(192,192).getContext("2d",{willReadFrequently:!0});a.drawImage(e,t.x,t.y,t.size,t.size,0,0,192,192);const i=a.getImageData(0,0,192,192).data,r=(w,C)=>{const T=(C*192+w)*4;return[i[T],i[T+1],i[T+2]]},s=[];for(let w=0;w<192;w++)s.push(r(w,0),r(w,191),r(0,w),r(191,w));const o=[0,1,2].map(w=>s.map(C=>C[w]).sort((C,T)=>C-T)[s.length>>1]),l=new Float64Array(256),c=new Float32Array(36864);for(let w=0;w<192;w++)for(let C=0;C<192;C++){const T=Math.min(255,oa(r(C,w),o));c[w*192+C]=T,l[T|0]++}const f=36864;let d=0,p=0;for(let w=0;w<256;w++)d+=w*l[w]/f;for(let w=0;w<256;w++)p+=(w-d)**2*l[w]/f;let g=0,b=0,m=0,v=0,x=0;for(let w=0;w<255;w++){if(g+=l[w]/f,b+=w*l[w]/f,g<=0||g>=1)continue;const C=(d*g-b)**2/(g*(1-g));C>m&&(m=C,v=w+1,x=(d-b)/(1-g)-b/g)}let h=0,M=0,k=0,P=0;const z=[0,0,0];for(let w=0;w<192;w++)for(let C=0;C<192;C++){const T=c[w*192+C]>v,R=r(C,w);T&&(h++,z[0]+=R[0],z[1]+=R[1],z[2]+=R[2]),C<191&&(T!==c[w*192+C+1]>v&&M++,k+=Math.abs(R[1]-r(C+1,w)[1])),w<191&&T!==c[(w+1)*192+C]>v&&M++}for(const w of s)oa(w,o)<=v&&P++;const L=h/f;return{design:(p>0?m/p:0)>.72&&x>55&&L>.04&&L<.7,ground:Ka(o),thr:v,cover:L,ink:h?z.map(w=>w/h):[244,238,230],stroke:2*h/Math.max(1,M)*(1024/192),rough:k/(f-192),plainBorder:P/s.length>.94}}async function _o(e,t){const n=Math.min(e.width,e.height),a={size:n,x:(e.width-n)/2,y:(e.height-n)/2},i=No(e,a);let r,s;if(i.design){r=Fa(e,a,{colors:[i.ground],fuzz:et(i.thr/.7,20,220),select:0,invert:!0,mirror:!i.plainBorder});const[l,c,f]=i.ink,d=(Math.max(l,c,f)-Math.min(l,c,f))/Math.max(1,Math.max(l,c,f))>.3,p=Math.round(et(i.stroke*.35,3,16));s={effect:"lab-bevel",params:{tile:.6,size:p,depth:3.2,angle:120,elevation:.75,style:0,fill:0,color:d?Ka(i.ink):"#f4eee6",fillOp:1,hiOp:.85,loOp:.6,drop:.55,distance:Math.round(et(p*1.6,8,26)),blur:Math.round(et(p,5,14)),invert:!1,tiled:!0}}}else{r=Ba(e,a,{detail:Math.round(et(56-i.rough*2,18,56)),gain:1,seamless:!0});const l=et(i.rough/18,0,1);s={effect:"lab-emboss",params:{tile:.65,depth:+(3.4-l*1.4).toFixed(1),angle:135,elevation:.9,strength:+(.9-l*.25).toFixed(2),gloss:.25,tone:.12,contrast:1,invert:!1}}}return{...await qa(t,r,s),kind:i.design?"design":"surface"}}function Uo(e,t){const n=bo(e),a=Ne(),i=n?.effect||"lab-emboss";if(a&&a.type===i){const r={...n?.effect===i?n.params:{},texture:e};for(const[s,o]of Object.entries(r))j(a.id,s,o,!1);V.commit(),G("structure")}else Ie(i,{...n?.effect===i?n.params:{},texture:e})}async function Za(e,t){let n,a=0,i=0,r=!1;for(const o of e)try{const l=await createImageBitmap(o);n=await _o(l,o.name.replace(/\.[^.]+$/,"")),l.close(),n.kind==="design"?a++:i++,r||=!n.persisted}catch(l){console.warn(l),t("Could not use "+o.name,!0)}if(!n)return;Uo(n.id);const s=[a&&`${a} design${a>1?"s":""}`,i&&`${i} surface${i>1?"s":""}`].filter(Boolean).join(" and ");t(`Added ${s} with auto settings${r?" (this session only: browser storage unavailable)":""}`,r)}function Ja(e){const t=document.createElement("input");t.type="file",t.multiple=!0,t.accept="image/png,image/jpeg,image/webp",t.onchange=()=>Za([...t.files],e),t.click()}const ne=(e,t,n)=>{const a=document.createElement(e);return t&&(a.className=t),n!=null&&(a.innerHTML=n),a},dn=[{id:"all",name:"All",icon:"grid"},{id:"text",name:"Text",icon:"text",cats:["text"]},{id:"ascii",name:"ASCII",icon:"ascii",cats:["ascii"]},{id:"texture",name:"Textures",icon:"texture",cats:["texlab","texture","relief"]},{id:"dots",name:"Dots",icon:"dots",cats:["halftone","dither"]},{id:"colour",name:"Photo",icon:"color",cats:["adjust","grade","gradient"]},{id:"glass",name:"Glass",icon:"glass",cats:["glass"]},{id:"distort",name:"Distort",icon:"distort",cats:["glitch","distort"]},{id:"light",name:"Light",icon:"light",cats:["lighting","blur","stylize"]},{id:"favorites",name:"Saved",icon:"star"},{id:"presets",name:"Presets",icon:"presets"}];function jo({search:e,rail:t,library:n},a,i,r){const s=y.library,o=new Map;function l(g){const b=o.get(g),m=a()?.thumbs.get(g);!b||!m||(b.width=m.width,b.height=m.height,b.getContext("2d").putImageData(m,0,0))}function c(){t.innerHTML="";for(const g of dn){const b=ne("button",g.id===s.group?"active":"",pe(g.icon,20)+`<span>${g.name}</span>`);b.setAttribute("aria-pressed",String(g.id===s.group)),b.onclick=()=>{s.group=g.id,s.q=e.value="",t.querySelectorAll("button").forEach(m=>{m.classList.toggle("active",m===b),m.setAttribute("aria-pressed",String(m===b))}),d(),n.scrollTop=0},t.append(b)}}function f(g){const b=i(),m=ne("div","fx-card"+(b?.supports&&!b.supports(g.id,g)?" unsupported":""));m.tabIndex=0,m.title="Add "+g.name,m.setAttribute("role","button");const v=ne("canvas");v.width=4,v.height=3,o.set(g.id,v);const x=ne("div","nm",g.name),h=ne("button","star"+(y.favorites.has(g.id)?" on":""),pe("star",16));return h.title=y.favorites.has(g.id)?"Remove from Saved":"Save for later",h.setAttribute("aria-label",h.title),h.onclick=M=>{M.stopPropagation(),yi(g.id)},m.append(v,x,h),m.onclick=()=>Ie(g.id),m.onkeydown=M=>{M.target===m&&(M.key==="Enter"||M.key===" ")&&(M.preventDefault(),Ie(g.id))},l(g.id),m}function d(){n.innerHTML="",o.clear();const g=s.q.trim().toLowerCase();if(s.group==="presets")return p();const b=dn.find(x=>x.id===s.group)||dn[0];let m=Bn;if(g?m=m.filter(x=>x.name.toLowerCase().includes(g)||x.category.includes(g)):b.id==="favorites"?m=m.filter(x=>y.favorites.has(x.id)):b.cats&&(m=m.filter(x=>b.cats.includes(x.category))),!m.length){n.append(ne("div","lib-title",g?"No matches":"Nothing saved yet"),ne("div","note",g?"Try a shorter word.":"Point at an effect and press its star to keep it here."));return}const v=g||b.id==="favorites"?[{id:null,name:g?"Results":"Saved effects"}]:Wi;for(const x of v){const h=x.id?m.filter(P=>P.category===x.id):m;if(!h.length)continue;const M=ne("div","lib-section");x.name&&M.append(ne("div","lib-title",x.name));const k=ne("div","grid");if(h.forEach(P=>k.append(f(P))),x.id==="texlab"){const P=ne("button","btn primary tex-add","Add texture images");P.title="Images are analysed, given the best settings, applied and saved to your textures",P.onclick=()=>Ja(r),M.append(P)}M.append(k),n.append(M)}}function p(){const g=ne("div","save-row"),b=ne("input");b.type="text",b.placeholder="Name this look",b.setAttribute("aria-label","Preset name"),b.maxLength=40;const m=ne("button","btn","Save");m.onclick=()=>{if(!Wa().length)return r("Add at least one effect first. Presets save effects, not pictures.",!0);Do(b.value),r("Preset saved")},g.append(b,m),n.append(g);const v=s.q.trim().toLowerCase(),x=(M,k)=>{if(!k.length)return;const P=ne("div","lib-section");P.append(ne("div","lib-title",M));for(const z of k){const L=ne("div","preset"),S=ne("button","load");S.title="Use this preset",S.append(z.name,ne("small","",`${z.stack.length} effect${z.stack.length>1?"s":""}`)),S.onclick=()=>qo(z.id);const w=(C,T,R)=>{const D=ne("button","icon-btn",pe(C,16));D.title=T,D.setAttribute("aria-label",T),D.onclick=R,L.append(D)};L.append(S),w("copy","Duplicate preset",()=>Ro(z.id)),z.builtin||w("trash","Delete preset",()=>Go(z.id)),P.append(L)}n.append(P)},h=y.presets.filter(M=>!v||M.name.toLowerCase().includes(v));x("Yours",h.filter(M=>!M.builtin)),x("Ready-made",h.filter(M=>M.builtin))}return e.addEventListener("input",()=>{s.q=e.value,d()}),W("thumb",l),W("favorites",d),W("presets",()=>s.group==="presets"&&d()),c(),d(),{refresh:d}}const Ho=[["Free",0],["Original",-1],["1:1",1],["4:5",4/5],["3:2",3/2],["16:9",16/9],["9:16",9/16]],ra=12,Yo=["nw","n","ne","e","se","s","sw","w"];let Wt,se,Ut,Me,zn,ye,Cn,Y=null,Qa=null;function Vo(e,{onCanvasCrop:t}){Wt=e,Qa=t,se=document.createElement("div"),se.className="crop",se.hidden=!0,se.innerHTML=`<div class="crop-frame"><canvas class="crop-ghost"></canvas><div class="crop-rect"><span class="crop-grid"></span>${Yo.map(n=>`<i data-h="${n}"></i>`).join("")}</div></div>`,Ut=se.querySelector(".crop-frame"),Me=se.querySelector(".crop-ghost"),zn=se.querySelector(".crop-rect"),ye=document.createElement("div"),ye.className="crop-bar",ye.hidden=!0,ye.innerHTML=`<b class="crop-title"></b><div class="seg crop-ratios"></div>
    <button class="btn ghost" data-act="reset" title="Back to the whole picture">Reset</button>
    <button class="btn ghost" data-act="cancel" title="Cancel (Esc)">Cancel</button>
    <button class="btn primary" data-act="done" title="Done (Enter)">Done</button>`,Cn=ye.querySelector(".crop-ratios");for(const[n,a]of Ho){const i=document.createElement("button");i.textContent=n,i.dataset.r=a,i.onclick=()=>la(a),Cn.append(i)}ye.onclick=n=>{const a=n.target.closest("[data-act]")?.dataset.act;a==="done"?tt(!0):a==="cancel"?tt(!1):a==="reset"&&(Y.r={l:0,t:0,w:1,h:1},la(0))},Wt.append(se,ye),se.addEventListener("pointerdown",Ko),se.addEventListener("dblclick",n=>{n.target.closest(".crop-rect")&&tt(!0)}),se.addEventListener("wheel",n=>n.stopPropagation(),{passive:!0}),window.addEventListener("keydown",n=>{Y&&(n.key==="Escape"?(n.preventDefault(),n.stopImmediatePropagation(),tt(!1)):n.key==="Enter"&&!n.target.closest?.("input, textarea")&&(n.preventDefault(),n.stopImmediatePropagation(),tt(!0)))},!0);for(const n of["zoom","view","image"])W(n,()=>Y&&an());W("image",()=>Y&&tt(!1))}function Tn(e=null){if(!(!y.image||Y)){if(y.before)return $("Turn off Compare first.",!0);if(e&&Z[e.type]?.image)return Xo(e);Wo()}}function Xo(e){const t=Te(e.params.asset);if(!t)return $("This picture is no longer loaded.",!0);const{w:n,h:a}=y.image,i=e.params,r={...i};if(i.frame>0){const M=$e(t,i),k=ot(i,n,a),P=Math.max(k.w/M.sw,k.h/M.sh),z=k.w/P,L=k.h/P;i.cl=(M.sx+(M.sw-z)/2)/t.w,i.cr=1-i.cl-z/t.w,i.ct=(M.sy+(M.sh-L)/2)/t.h,i.cb=1-i.ct-L/t.h,i.frame=0}const s=i.flipX?i.cr:i.cl,o=i.flipX?i.cl:i.cr,l=i.flipY?i.cb:i.ct,c=i.flipY?i.ct:i.cb,f=ot(i,n,a),d=f.w/(1-s-o),p=d*t.h/t.w,g=d*(s-o)/2,b=p*(l-c)/2,m=Math.cos(f.a),v=Math.sin(f.a);Y={kind:"picture",fx:e,p0:r,enabled:e.enabled,ratio:0,original:t.w/t.h,full:{cx:f.cx-(g*m-b*v),cy:f.cy-(g*v+b*m),w:d,h:p,a:f.a},r:{l:s,t:l,w:1-s-o,h:1-l-c}};const x=Me.getContext("2d"),h=Math.min(1,1600/Math.max(t.w,t.h));Me.width=Math.max(1,Math.round(t.w*h)),Me.height=Math.max(1,Math.round(t.h*h)),x.setTransform(i.flipX?-1:1,0,0,i.flipY?-1:1,i.flipX?Me.width:0,i.flipY?Me.height:0),x.drawImage(t.small,0,0,Me.width,Me.height),Me.hidden=!1,e.enabled=!1,G("params",{id:e.id}),ei("Crop picture")}function Wo(){const{w:e,h:t}=y.image;Pt(null),Y={kind:"canvas",ratio:0,original:e/t,full:{cx:e/2,cy:t/2,w:e,h:t,a:0},r:{l:0,t:0,w:1,h:1}},Me.hidden=!0,ei("Crop canvas")}function ei(e){ye.querySelector(".crop-title").textContent=e,ye.querySelector('[data-act="reset"]').title=Y.kind==="canvas"?"Keep the whole canvas":"Back to the whole picture",se.hidden=ye.hidden=!1,Wt.classList.add("cropping"),ti(),an()}function la(e){Y.ratio=Number(e),ti();const t=Y.ratio<0?Y.original:Y.ratio;if(t>0){const{w:n,h:a}=Y.full,i=Y.r,r=(i.l+i.w/2)*n,s=(i.t+i.h/2)*a;let o=i.w*n,l=o/t;l>i.h*a&&(l=i.h*a,o=l*t),Y.ratio!==0&&i.w===1&&i.h===1&&(o=Math.min(n,a*t),l=o/t);const c=Math.min(Math.max(r-o/2,0),n-o),f=Math.min(Math.max(s-l/2,0),a-l);Y.r={l:c/n,t:f/a,w:o/n,h:l/a}}an()}const ti=()=>{for(const e of Cn.children)e.classList.toggle("on",Number(e.dataset.r)===Y.ratio)};function an(){const e=y.zoom,t=Y.full,n=Y.r;Ut.style.width=t.w*e+"px",Ut.style.height=t.h*e+"px",Ut.style.transform=`translate(${y.tx+t.cx*e}px, ${y.ty+t.cy*e}px) translate(-50%, -50%) rotate(${t.a}rad)`,Object.assign(zn.style,{left:n.l*100+"%",top:n.t*100+"%",width:n.w*100+"%",height:n.h*100+"%"});const a=(r,s)=>Math.round(r*s),i=Y.kind==="picture"?Te(Y.fx.params.asset):y.image;zn.dataset.size=`${a(n.w,i.w)} × ${a(n.h,i.h)}`}function Ko(e){if(e.button!==0)return;e.preventDefault(),e.stopPropagation();const t=e.target.dataset?.h||(e.target.closest(".crop-rect")?"move":null);if(!t)return;se.setPointerCapture(e.pointerId);const n=Y.full,a=y.zoom,i=n.w*a,r=n.h*a,s={x:Y.r.l*i,y:Y.r.t*r,w:Y.r.w*i,h:Y.r.h*r},o=Math.cos(n.a),l=Math.sin(n.a),c=Y.ratio<0?Y.original:Y.ratio,f=g=>{const b=g.clientX-e.clientX,m=g.clientY-e.clientY,v=b*o+m*l,x=m*o-b*l;let h,M,k,P;d==="move"?(k=s.w,P=s.h,h=Math.min(Math.max(s.x+v,0),i-k),M=Math.min(Math.max(s.y+x,0),r-P)):{x:h,y:M,w:k,h:P}=Zo(s,d,v,x,i,r,c>0?c:0),Y.r={l:h/i,t:M/r,w:k/i,h:P/r},an()},d=t,p=()=>{se.removeEventListener("pointermove",f),se.removeEventListener("pointerup",p),se.removeEventListener("pointercancel",p)};se.addEventListener("pointermove",f),se.addEventListener("pointerup",p),se.addEventListener("pointercancel",p)}function Zo(e,t,n,a,i,r,s){const o=t.includes("w"),l=t.includes("e"),c=t.includes("n"),f=t.includes("s"),d=o?e.x+e.w:l?e.x:e.x+e.w/2,p=c?e.y+e.h:f?e.y:e.y+e.h/2;let g=o?e.w-n:l?e.w+n:e.w,b=c?e.h-a:f?e.h+a:e.h;s&&((o||l)&&!(c||f)?b=g/s:(c||f)&&!(o||l)?g=b*s:Math.abs(g/e.w)>Math.abs(b/e.h)?b=g/s:g=b*s),g=Math.max(ra,g),b=Math.max(ra,b),s&&(g/b>s?b=g/s:g=b*s);const m=o?d:l?i-d:2*Math.min(d,i-d),v=c?p:f?r-p:2*Math.min(p,r-p);if(s){const M=Math.min(1,m/g,v/b);g*=M,b*=M}else g=Math.min(g,m),b=Math.min(b,v);const x=o?d-g:l?d:d-g/2,h=c?p-b:f?p:p-b/2;return{x,y:h,w:g,h:b}}async function tt(e){const t=Y;if(!t)return;if(Y=null,se.hidden=ye.hidden=!0,Wt.classList.remove("cropping"),t.kind==="picture"){const{fx:c,p0:f}=t;if(c.enabled=t.enabled,!e){Object.assign(c.params,f),G("params",{id:c.id}),G("structure");return}const{w:d,h:p}=y.image,g=t.full,b=t.r,m=c.params,v=b.l,x=b.t,h=Math.max(0,1-b.l-b.w),M=Math.max(0,1-b.t-b.h),k=g.w*(v-h)/2,P=g.h*(x-M)/2,z=Math.cos(g.a),L=Math.sin(g.a),S={cl:m.flipX?h:v,cr:m.flipX?v:h,ct:m.flipY?M:x,cb:m.flipY?x:M,size:g.w*b.w/d*100,x:(g.cx+k*z-P*L)/d,y:(g.cy+k*L+P*z)/p,frame:0};for(const[w,C]of Object.entries(S))j(c.id,w,w.startsWith("c")&&C<5e-4?0:C,!1);V.commit(),G("structure"),$(v||x||h||M?"Cropped. Press C or Crop again to change it; nothing is thrown away.":"Crop removed.");return}if(!e)return;const{w:n,h:a}=y.image,i=t.r,r=Math.round(i.l*n),s=Math.round(i.t*a),o=Math.max(1,Math.round(i.w*n)),l=Math.max(1,Math.round(i.h*a));o===n&&l===a||await Qa({x0:r,y0:s,w2:o,h2:l})}function Jo(e,t,n,{x0:a,y0:i,w2:r,h2:s},o,l){const c=p=>(p*t-a)/r,f=p=>(p*n-i)/s,d=Math.max(t,n)/o*(l/Math.max(r,s));for(const p of e){const g=Z[p.type],b=p.params;if(!(!g||!b)){if(g.image){b.size*=t/r,b.x=c(b.x),b.y=f(b.y);continue}if(g.text){b.x=c(b.x),b.y=f(b.y),typeof b.size=="number"&&(b.size*=d),typeof b.spacing=="number"&&(b.spacing*=d);continue}typeof b.cx=="number"&&(b.cx=c(b.cx)),typeof b.cy=="number"&&(b.cy=f(b.cy));for(const m of["samples","subtract"])if(Array.isArray(b[m]))for(const v of b[m])v.x=c(v.x),v.y=f(v.y)}}}let at="pick",wt="sel",it=null,ca=0,fn=!1,un=!1;const Qo="M14.5 4.5l5 5M17 7l-9.500 9.500L5 19l2.500-2.500M12 7.500l4.500 4.500",pn=e=>`<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${Qo}"/>${e}</svg>`,er=[["pick","Pick a colour",pn("")],["add","Add to the selection (Shift+click)",pn('<path d="M18 15v6M15 18h6"/>')],["sub","Remove from the selection (Alt+click)",pn('<path d="M15 18h6"/>')]],de=(e,t,n)=>{const a=document.createElement(e);return t&&(a.className=t),n!=null&&(a.innerHTML=n),a},ni=e=>y.stack.find(t=>t.id===e),tr=e=>e?.type==="color-range";async function ai(e,t,n,a=at){const i=ni(e);if(!i)return;const r=await jn().renderUpTo(e,!1),s=Math.round(t*(r.width-1)),o=Math.round(n*(r.height-1));let l=0,c=0,f=0,d=0,p=0;for(let v=o;v<=o;v++)for(let x=s;x<=s;x++){if(x<0||v<0||x>=r.width||v>=r.height)continue;const h=(v*r.width+x)*4;l+=r.data[h],c+=r.data[h+1],f+=r.data[h+2],d+=r.data[h+3],p++}if(!p||d/p<8)return $("That spot is transparent. Pick a colour from the picture.",!0);const g={c:jt(l/p/255,c/p/255,f/p/255),x:+t.toFixed(4),y:+n.toFixed(4)};let b=[...tn(i.params)],m=[...i.params.subtract||[]];if(a==="pick")b=[g],m=[];else if(a==="add"){if(b.length>=wn)return $(`Up to ${wn} colours. Remove one first.`,!0);b.push(g)}else{if(m.length>=kn)return $(`Up to ${kn} removed colours.`,!0);m.push(g)}j(e,"color1",void 0,!1),j(e,"samples",b,!1),j(e,"subtract",m,!1),+i.params.select!=0&&j(e,"select",0,!1),V.commit(),G("structure")}async function Kt(){if(fn){un=!0;return}if(!(!it?.canvas.isConnected||!ni(it.id)||!y.image)){fn=!0;try{const e=await jn().renderUpTo(it.id,wt==="sel",wt==="sel"?{output:11}:null),t=it.canvas,n=t.clientWidth||240;t.width=n*devicePixelRatio,t.height=Math.round(n*e.height/e.width*devicePixelRatio);const a=new OffscreenCanvas(e.width,e.height);a.getContext("2d").putImageData(e,0,0);const i=t.getContext("2d");i.imageSmoothingQuality="high",i.drawImage(a,0,0,t.width,t.height)}catch(e){console.warn("color range thumbnail",e)}fn=!1,un&&(un=!1,Kt())}}const nr=()=>{clearTimeout(ca),ca=setTimeout(Kt,90)};for(const e of["params","structure","image"])W(e,()=>it&&nr());function ar(e,t){const n=de("div","cr"),a=de("div","seg");for(const[p,g,b]of er){const m=de("button","icon-btn"+(at===p?" on":""),b);m.title=g,m.setAttribute("aria-label",g),m.setAttribute("aria-pressed",String(at===p)),m.onclick=()=>{at=p,a.querySelectorAll("button").forEach(v=>{v.classList.toggle("on",v===m),v.setAttribute("aria-pressed",String(v===m))})},a.append(m)}const i=de("div","cr-head");if(i.append(a,de("span","cr-hint","Click the canvas to pick.<br>Shift adds, Alt removes.")),y.stack.find(p=>p.id===e.clip)?.type==="image"){const p=(t.samples?.length||0)+(t.subtract?.length||0),g=de("ol","cr-guide"),b=(m,v)=>{const x=de("li",m?"on":"",v);g.append(x)};b(!p,"<b>Click the part you want to keep</b> (like the lace), <b>or Alt+click what you want gone</b> (like the white paper)."),b(p,"<b>Shift+click</b> to keep more colours, <b>Alt+click</b> to remove more. Drag <b>Fuzziness</b> until the edges look clean."),b(!1,"Done. What you removed is see-through, so the image underneath shows. Use <b>Invert</b> to swap."),n.append(g),i.querySelector(".cr-hint")?.remove()}const s=de("div","cr-sw"),o=tn(t),l=t.subtract||[],c=(p,g,b,m)=>{const v=de("button",m==="subtract"?"sub":"");v.style.setProperty("--c",p.c),v.title=`${p.c}${m==="subtract"?" (removed)":""}. Click to delete`,v.setAttribute("aria-label",v.title),v.onclick=()=>{j(e.id,m,b.filter((x,h)=>h!==g),!0),G("structure")},s.append(v)};if(o.forEach((p,g)=>c(p,g,o,"samples")),l.forEach((p,g)=>c(p,g,l,"subtract")),!o.length&&!l.length)s.append(de("span","cr-hint","No colours picked yet: everything is selected."));else{const p=de("button","btn ghost","Clear");p.onclick=()=>{j(e.id,"color1",void 0,!1),j(e.id,"samples",[],!1),j(e.id,"subtract",[],!0),G("structure")},s.append(p)}const f=de("canvas","cr-thumb");f.title="Click here to pick colours too",f.onclick=p=>{const g=f.getBoundingClientRect();ai(e.id,(p.clientX-g.left)/g.width,(p.clientY-g.top)/g.height,p.altKey?"sub":p.shiftKey?"add":at)};const d=de("div","seg text");for(const[p,g]of[["sel","Selection"],["img","Image"]]){const b=de("button",wt===p?"on":"",g);b.setAttribute("aria-pressed",String(wt===p)),b.onclick=()=>{wt=p,d.querySelectorAll("button").forEach(m=>{m.classList.toggle("on",m===b),m.setAttribute("aria-pressed",String(m===b))}),Kt()},d.append(b)}return it={canvas:f,id:e.id},requestAnimationFrame(Kt),n.append(i,s,f,d),n}function ir(e){const t=()=>{const a=Ne();return tr(a)&&a.enabled&&+a.params.select==0&&y.image&&!y.before?a:null},n=()=>e.classList.toggle("eyedrop",!!t());for(const a of["structure","params","image","view"])W(a,n);e.addEventListener("pointerdown",a=>{const i=t();if(!i||a.button!==0||a.target.closest("#zoom, #empty, .guide-card, .zin button, .crop, .crop-bar"))return;a.stopImmediatePropagation();const r=a.clientX,s=a.clientY;window.addEventListener("pointerup",o=>{if(Math.hypot(o.clientX-r,o.clientY-s)>5)return;const l=e.getBoundingClientRect(),c=(o.clientX-l.left-y.tx)/y.zoom/y.image.w,f=(o.clientY-l.top-y.ty)/y.zoom/y.image.h;c<0||f<0||c>1||f>1||ai(i.id,c,f,o.altKey?"sub":o.shiftKey?"add":at)},{once:!0})},!0),n()}const sr=(e,t,n)=>"#"+[e,t,n].map(a=>a.toString(16).padStart(2,"0")).join("");async function ii({modal:e,toast:t,bitmap:n,name:a="",onSave:i,mode:r="surface",preset:s={}}){const o=document.createElement("div");o.className="dlg lab",o.innerHTML=`
    <h3>Make a texture</h3>
    <div class="f"><span>Method</span><select id="l-mode"><option value="color">Color range (lace, patterns, ornament)</option><option value="surface">Surface detail (grain, cracks, weave)</option></select></div>
    <p class="lab-hint" id="l-hint"></p>
    <div class="lab-grid">
      <div><canvas id="l-src"></canvas></div>
      <div><canvas id="l-out" width="320" height="320"></canvas><small>Tiled 2 × 2 preview</small></div>
    </div>
    <div class="f"><span>Area size</span><input id="l-size" type="range" min="0.1" max="1" step="0.01" value="1" /></div>
    <div class="surf">
      <div class="f"><span>Detail size</span><input id="l-detail" type="range" min="2" max="120" step="1" value="24" /></div>
      <div class="f"><span>Strength</span><input id="l-gain" type="range" min="0.3" max="2.5" step="0.05" value="1" /></div>
    </div>
    <div class="col">
      <div class="f"><span>Picked</span><div class="l-picked"><span id="l-swatches"></span><button class="btn" id="l-clear" type="button">Clear</button></div></div>
      <div class="f"><span>Select</span><select id="l-select"><option value="0">Picked colours</option><option value="1">Highlights</option><option value="2">Midtones</option><option value="3">Shadows</option></select></div>
      <div class="f"><span>Fuzziness</span><input id="l-fuzz" type="range" min="1" max="200" step="1" value="60" /></div>
      <div class="f"><span>Invert</span><label class="switch"><input id="l-invert" type="checkbox" /><i></i></label></div>
    </div>
    <div class="f"><span>Seamless</span><label class="switch"><input id="l-seam" type="checkbox" checked /><i></i></label></div>
    <div class="f"><span>Name</span><input id="l-name" type="text" maxlength="40" /></div>
    <div class="btns"><button class="btn" id="l-cancel">Cancel</button><button class="btn primary" id="l-save">Save texture</button></div>`,e.innerHTML="",e.append(o),e.hidden=!1;const l=I=>o.querySelector("#"+I);l("l-name").value=a.slice(0,40),l("l-mode").value=r,s.fuzz&&(l("l-fuzz").value=s.fuzz),s.select!=null&&(l("l-select").value=String(s.select)),l("l-invert").checked=!!s.invert;const c=l("l-src"),f=l("l-out"),d=Math.min(1,320/Math.max(n.width,n.height));c.width=Math.round(n.width*d),c.height=Math.round(n.height*d);const p=c.getContext("2d"),g=f.getContext("2d"),b=new OffscreenCanvas(c.width,c.height).getContext("2d",{willReadFrequently:!0});b.drawImage(n,0,0,c.width,c.height);const m=Math.min(n.width,n.height);let v=n.width/2,x=n.height/2,h=[...s.colors||[]];const M=()=>l("l-mode").value==="color",k=()=>{const I=Math.max(8,m*+l("l-size").value);return{size:I,x:Math.min(n.width-I,Math.max(0,v-I/2)),y:Math.min(n.height-I,Math.max(0,x-I/2))}},P=I=>M()?Fa(n,k(),{colors:h,fuzz:+l("l-fuzz").value,select:+l("l-select").value,invert:l("l-invert").checked,mirror:l("l-seam").checked},I):Ba(n,k(),{detail:+l("l-detail").value,gain:+l("l-gain").value,seamless:l("l-seam").checked},I);let z=!1;const L=()=>{z||(z=!0,requestAnimationFrame(()=>{z=!1;const I=k();p.drawImage(n,0,0,c.width,c.height),p.fillStyle="rgba(0,0,0,0.45)",p.fillRect(0,0,c.width,c.height),p.drawImage(n,I.x,I.y,I.size,I.size,I.x*d,I.y*d,I.size*d,I.size*d),p.strokeStyle="#3e4b8e",p.lineWidth=2,p.strokeRect(I.x*d,I.y*d,I.size*d,I.size*d);const B=P(320);for(let H=0;H<2;H++)for(let te=0;te<2;te++)g.drawImage(B,te*160,H*160,160,160)}))},S=()=>{const I=M();o.querySelector(".col").hidden=!I,o.querySelector(".surf").hidden=I,l("l-hint").textContent=I?"Click the colours that make up your design (up to 6). Drag to move the box. White in the preview is the design.":"Drag the box over the surface you want.";const B=l("l-swatches");B.innerHTML="",h.forEach(H=>{const te=document.createElement("i");te.style.background=H,te.title=H,B.append(te)}),h.length||(B.textContent="none yet "),L()},w=I=>{const B=c.getBoundingClientRect();return[(I.clientX-B.left)/B.width,(I.clientY-B.top)/B.height]};let C=null,T=!1;const R=I=>{const[B,H]=w(I);v=B*n.width,x=H*n.height,L()};c.addEventListener("pointerdown",I=>{c.setPointerCapture(I.pointerId),C=[I.clientX,I.clientY],T=!1,M()||R(I)}),c.addEventListener("pointermove",I=>{!C||!(I.buttons&1)||(Math.hypot(I.clientX-C[0],I.clientY-C[1])>4&&(T=!0),(T||!M())&&R(I))}),c.addEventListener("pointerup",I=>{if(C&&!T&&M()){const[B,H]=w(I),te=b.getImageData(Math.min(c.width-1,Math.max(0,B*c.width)),Math.min(c.height-1,Math.max(0,H*c.height)),1,1).data;h=[...h,sr(te[0],te[1],te[2])].slice(-6),l("l-select").value="0",S()}C=null}),l("l-clear").onclick=()=>{h=[],S()},l("l-mode").onchange=S;for(const I of["l-size","l-detail","l-gain","l-seam","l-fuzz","l-select","l-invert"])l(I).addEventListener("input",L);const D=()=>{e.hidden=!0,e.innerHTML=""};e.onclick=I=>{I.target===e&&D()},l("l-cancel").onclick=D,l("l-save").onclick=async()=>{if(M()&&+l("l-select").value==0&&!h.length)return t("Click at least one colour in the picture first.",!0);l("l-save").disabled=!0;const I=P(1024),{id:B,persisted:H}=await qa(l("l-name").value,I);D(),t(H?"Texture saved to your library":"Texture added for this session only (browser storage unavailable)",!H),i?.(B)},S()}const hn=e=>(e=String(e).trim(),/^#?[0-9a-f]{3}$/i.test(e)&&(e=e.replace("#","").split("").map(t=>t+t).join("")),e=e.replace("#",""),/^[0-9a-f]{6}$/i.test(e)?"#"+e.toLowerCase():null);function si(e,t,n){const a=document.createElement("div");a.className="sw";const i=document.createElement("input");i.type="color",i.value=hn(e)||"#000000";const r=document.createElement("input");return r.type="text",r.className="hex",r.value=i.value,r.spellcheck=!1,i.addEventListener("input",()=>{r.value=i.value,t(i.value)}),i.addEventListener("change",()=>n(i.value)),r.addEventListener("change",()=>{const s=hn(r.value);if(!s){r.value=i.value;return}i.value=s,r.value=s,t(s),n(s)}),a.append(i,r),a.set=s=>{const o=hn(s);o&&(i.value=o,r.value=o)},a}const or=2,da=8,fa=e=>`linear-gradient(90deg, ${[...e].sort((t,n)=>t.pos-n.pos).map(t=>`${t.color} ${(t.pos*100).toFixed(1)}%`).join(", ")})`;function ua(e,t){const n=[...e].sort((a,i)=>a.pos-i.pos);if(t<=n[0].pos)return n[0].color;for(let a=0;a<n.length-1;a++)if(t<=n[a+1].pos){const i=(t-n[a].pos)/Math.max(1e-5,n[a+1].pos-n[a].pos),r=fe(n[a].color),s=fe(n[a+1].color);return jt(...r.map((o,l)=>o+(s[l]-o)*i))}return n[n.length-1].color}function rr(e,t,n){let a=structuredClone(e),i=0;const r=document.createElement("div");r.className="grad";const s=document.createElement("div");s.className="grad-bar";const o=document.createElement("div");o.className="grad-edit",r.append(s,o);const l=()=>t(structuredClone(a)),c=()=>n(structuredClone(a));function f(){s.style.background=fa(a),s.innerHTML="",a.forEach((g,b)=>{const m=document.createElement("div");m.className="grad-stop"+(b===i?" sel":""),m.style.left=g.pos*100+"%",m.style.setProperty("--c",g.color),m.innerHTML="<b></b>",m.title=`Stop ${b+1} · drag to move`,m.addEventListener("pointerdown",v=>{v.stopPropagation(),v.preventDefault(),i=b,m.setPointerCapture(v.pointerId);const x=s.getBoundingClientRect();let h=!1;const M=P=>{h=!0,g.pos=Math.min(1,Math.max(0,+((P.clientX-x.left)/x.width).toFixed(3))),m.style.left=g.pos*100+"%",s.style.background=fa(a),d.value=g.pos.toFixed(2),l()},k=()=>{m.removeEventListener("pointermove",M),m.removeEventListener("pointerup",k),h&&c(),p(),f()};m.addEventListener("pointermove",M),m.addEventListener("pointerup",k),p(),s.querySelectorAll(".grad-stop").forEach((P,z)=>P.classList.toggle("sel",z===b))}),s.appendChild(m)})}let d;function p(){o.innerHTML="";const g=a[i],b=si(g.color,x=>{g.color=x,f(),l()},()=>c());d=document.createElement("input"),d.type="number",d.className="num",d.min=0,d.max=1,d.step=.01,d.value=g.pos.toFixed(2),d.title="Stop position (0-1)",d.addEventListener("change",()=>{g.pos=Math.min(1,Math.max(0,parseFloat(d.value)||0)),f(),l(),c()});const m=document.createElement("button");m.className="btn ghost",m.textContent="−",m.title="Remove stop (min 2)",m.disabled=a.length<=or,m.addEventListener("click",()=>{a.splice(i,1),i=Math.max(0,i-1),f(),p(),l(),c()});const v=document.createElement("button");v.className="btn ghost",v.textContent="+",v.title="Add stop (max 8)",v.disabled=a.length>=da,v.addEventListener("click",()=>{const x=[...a].sort((P,z)=>P.pos-z.pos);let h=0,M=-1;for(let P=0;P<x.length-1;P++){const z=x[P+1].pos-x[P].pos;z>M&&(M=z,h=P)}const k=+((x[h].pos+x[h+1].pos)/2).toFixed(3);a.push({pos:k,color:ua(a,k)}),i=a.length-1,f(),p(),l(),c()}),o.append(b,d,m,v)}return s.addEventListener("pointerdown",g=>{if(g.target!==s||a.length>=da)return;const b=s.getBoundingClientRect(),m=+Math.min(1,Math.max(0,(g.clientX-b.left)/b.width)).toFixed(3);a.push({pos:m,color:ua(a,m)}),i=a.length-1,f(),p(),l(),c()}),f(),p(),r}function lr(e,t,{toast:n,currentImage:a,mode:i="surface"}){const r=document.createElement("div");r.className="tex-pick";const s=uo(),o=s.some(b=>b.id===e)?e:"builtin:paper",l=document.createElement("div");l.className="font-bar";const c=document.createElement("input");c.type="file",c.accept="image/png,image/jpeg,image/webp",c.hidden=!0;const f=(b,m,v)=>{const x=document.createElement("button");return x.className="btn",x.textContent=b,x.title=m,x.onclick=v,l.append(x),x},d=(b,m,v)=>ii({modal:document.getElementById("modal"),toast:n,bitmap:b,name:m,mode:i,onSave:x=>{v?.(),t(x)}});f("Add images","Add texture or pattern images: they are analysed and get the best settings automatically",()=>Ja(n)).classList.add("primary"),f("From photo","Extract a texture by hand: choose the area and settings",()=>c.click()),f("From this image","Extract a texture from the image you are editing",()=>{const b=a();if(!b)return n("Load an image first.",!0);d(b,"From image")}),c.onchange=async()=>{const b=c.files[0];if(c.value="",!!b)try{const m=await createImageBitmap(b);d(m,b.name.replace(/\.[^.]+$/,""),()=>m.close())}catch{n("Could not open "+b.name,!0)}};const p=document.createElement("div");p.className="tex-grid";for(const b of s){const m=document.createElement("div");m.className="tex-cell";const v=document.createElement("button");if(v.className="tex-sw"+(b.id===o?" sel":""),v.style.backgroundImage=`url(${po(b.id)})`,v.title=b.name,v.setAttribute("aria-label",b.name),v.setAttribute("aria-pressed",String(b.id===o)),v.onclick=()=>t(b.id,b.auto),m.append(v),b.user){const x=document.createElement("button");x.className="tex-del",x.textContent="✕",x.title="Delete this texture",x.onclick=()=>{confirm(`Delete the texture "${b.name}"? This cannot be undone.`)&&yo(b.id)},m.append(x)}p.append(m)}const g=document.createElement("small");return g.className="tex-name",g.textContent=s.find(b=>b.id===o)?.name||"",r.addEventListener("dragover",b=>{b.preventDefault(),b.stopPropagation(),r.classList.add("over")}),r.addEventListener("dragleave",()=>r.classList.remove("over")),r.addEventListener("drop",b=>{b.preventDefault(),b.stopPropagation(),r.classList.remove("over"),Za([...b.dataTransfer.files].filter(m=>/^image\//.test(m.type)),n)}),r.append(l,p,g,c),r}const cr=(e,t)=>JSON.stringify(e)===JSON.stringify(t),U=(e,t,n)=>{const a=document.createElement(e);return t&&(a.className=t),n!=null&&(a.innerHTML=n),a},mn=(e,t)=>t<1?(+e).toFixed(t<.1?2:1):String(Math.round(e)),dr=["weight","italic","uppercase","thicken","spacing","lineHeight","align","x","y","rotation","warpScale","seed"],pa={image:["asset","size","rotation","corner","flipX","flipY"],"lab-bevel":["texture","tile","size","depth","fill","color","drop"],"lab-emboss":["texture","tile","depth","strength","angle"],"lab-overlay":["texture","tile","amount","mix"],"lab-displace":["texture","tile","distance"],"lab-wear":["texture","tile","coverage","amount","paper"],"color-range":["select","samples","localized","range","fuzz","invert","preview","output","fill","toTexture"]},fr=(e,t,n)=>pa[e.id]||e.main?(pa[e.id]||e.main).includes(t.key):e.text?!dr.includes(t.key):e.params.length<=7||n<6,ur={"color-range":{samples:e=>+e.select==0,localized:e=>+e.select==0,range:e=>+e.select==0&&e.localized,fuzz:e=>[0,7,8,9,10].includes(+e.select),fill:e=>+e.output==2}};let ha=!1;function pr(e){function t(){e.innerHTML="";const n=Ne();if(!n){e.append(U("div","ctl-empty","<h3>Settings</h3>Pick an effect on the left. Its settings show up here."));return}const a=Z[n.type],i=Ae(a),r=Sn(a,n.params),s=y.stack.indexOf(n),o=U("div","ctl-head","<h3></h3>");o.firstChild.textContent=vt(n,a);const l=U("div","ctl-actions"),c=(h,M,k,P="",z=!1)=>{const L=U("button","icon-btn "+P,pe(h));L.title=M,L.setAttribute("aria-label",M),L.onclick=k,L.disabled=z,l.append(L)};c("left","Move earlier",()=>Xt(n.id,s-1),"",s===0),c("right","Move later",()=>Xt(n.id,s+1),"",s===y.stack.length-1),c("copy","Duplicate (Ctrl+D)",()=>$n(n.id)),a.image||c("shuffle","Surprise me: random settings",()=>Ha(n.id)),c("reset","Reset settings",()=>ja(n.id)),c("trash","Remove effect (Delete)",()=>nn(n.id),"danger"),o.append(l),e.append(o);const f=U("div","ctl-body"),d=(h,M)=>{const k=U("div","row-p inline"),P=U("select");return P.title=M,P.setAttribute("aria-label",h),k.append(U("label","",h),P),f.append(k),P},p=d("Apply to","Whole image, or only one text layer, lace design or colour selection before this effect");p.append(new Option("Whole image",""));const g=y.stack.slice(0,s).map((h,M)=>({f:h,n:M})).filter(h=>_a(h.f.type));for(const{f:h,n:M}of g)p.append(new Option(`Only ${vt(h,Z[h.type])} (${M+1})`,h.id));n.clip&&!g.some(h=>h.f.id===n.clip)&&p.append(new Option("Move the element before this",n.clip)),p.value=n.clip||"",p.onchange=()=>Vt(n.id,p.value);const b=d("Blend","How this effect mixes with what is below it");for(const[h,M]of Ma)b.append(new Option(M,h));b.value=n.blend,b.onchange=()=>Mt(n.id,"blend",+b.value,!0);const m=U("details","more",`<summary>More settings ${pe("right",16)}</summary>`);m.open=ha,m.addEventListener("toggle",()=>{m.isConnected&&(ha=m.open)});const v=ur[a.id]||a.when,x=()=>{if(v){const h=e.scrollTop;t(),e.scrollTop=h}};a.params.forEach((h,M)=>{if(h.type==="hidden"||v?.[h.key]&&!v[h.key](r))return;const k=U("div","row-p"),P=U("label","",h.label);k.append(P);const z=()=>k.classList.toggle("mod",!cr(n.params[h.key]??h.def,i[h.key])),L=U("button","rst",pe("reset",14));if(L.title="Reset "+h.label.toLowerCase(),L.setAttribute("aria-label",L.title),L.onclick=()=>Ua(n.id,h.key),P.append(L),h.type==="range"){const S=U("div","rv"),w=U("input","num");w.type="number",w.min=h.min,w.max=h.max,w.step=h.step;const C=U("span","unit",h.unit||""),T=U("input");T.type="range",T.min=h.min,T.max=h.max,T.step=h.step,T.value=w.value=r[h.key],w.value=mn(r[h.key],h.step),T.addEventListener("input",()=>{w.value=mn(T.value,h.step),j(n.id,h.key,+T.value,!1),z()}),T.addEventListener("change",()=>j(n.id,h.key,+T.value,!0)),w.addEventListener("input",()=>{const R=parseFloat(w.value);isNaN(R)||(T.value=R,j(n.id,h.key,R,!1),z())}),w.addEventListener("change",()=>{let R=parseFloat(w.value);isNaN(R)&&(R=h.def),R=Math.min(h.max,Math.max(h.min,R)),T.value=R,w.value=mn(R,h.step),j(n.id,h.key,R,!0),z()}),w.setAttribute("aria-label",h.label+" value"),T.setAttribute("aria-label",h.label),S.append(w,C),k.append(S,T)}else if(h.type==="color"){k.classList.add("inline");const S=si(r[h.key],w=>{j(n.id,h.key,w,!1),z()},w=>j(n.id,h.key,w,!0));if(k.append(S),h.eyedropper&&window.EyeDropper){const w=U("button","btn pick","Pick");w.title="Pick a colour from anywhere on screen",w.onclick=async()=>{try{const{sRGBHex:C}=await new window.EyeDropper().open(),T=+h.key.replace("color","");T>+(n.params.count??1)&&j(n.id,"count",T,!1),j(n.id,h.key,C,!0),t()}catch{}},k.append(w)}}else if(h.type==="select"){k.classList.add("inline");const S=U("select");for(const[C,T]of h.options)S.append(new Option(T,String(C)));const w=h.options.find(C=>String(C[0])===String(r[h.key]));S.value=String(w?w[0]:h.options[0][0]),S.onchange=()=>{const C=h.options.find(T=>String(T[0])===S.value);j(n.id,h.key,C[0],!0),z(),x()},k.append(S)}else if(h.type==="toggle"){const S=U("label","switch"),w=U("input");w.type="checkbox",w.checked=!!r[h.key],w.onchange=()=>{j(n.id,h.key,w.checked,!0),z()},w.setAttribute("aria-label",h.label),S.append(w,U("i")),k.append(S)}else if(h.type==="text"){k.style.display="block";const S=U("textarea");S.rows=3,S.value=r[h.key],S.spellcheck=!1,S.addEventListener("input",()=>{j(n.id,h.key,S.value,!1),z()}),S.addEventListener("change",()=>j(n.id,h.key,S.value,!0)),k.append(S)}else if(h.type==="font"){k.style.display="block";const S=U("select"),w=(I,B)=>{if(!B.length)return;const H=U("optgroup");H.label=I,B.forEach(te=>H.append(new Option(te,te))),S.append(H)};w("Your fonts",ue.uploaded),w("Installed fonts ("+ue.system.length+")",ue.system),w("Common",ds),[...S.options].some(I=>I.value===r[h.key])||S.insertBefore(new Option(r[h.key],r[h.key]),S.firstChild),S.value=r[h.key],S.onchange=()=>{j(n.id,h.key,S.value,!0),z()};const C=U("div","font-bar"),T=U("input");T.type="file",T.multiple=!0,T.hidden=!0,T.accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2";const R=U("button","btn","Add font file…");R.title="TTF, OTF, WOFF or WOFF2 — also works by dropping font files onto the window",R.onclick=()=>T.click(),T.onchange=async()=>{let I;for(const B of T.files)try{I=await La(B)}catch(H){$(H.message,!0)}I&&(j(n.id,h.key,I,!0),G("fonts"),$("Added font: "+I))};const D=U("button","btn",ue.systemLoaded?"Refresh installed":"Load installed fonts");if(D.title="List the fonts installed on this computer (the browser asks for permission)",D.onclick=async()=>{try{const I=await gs();$(I+" installed font families available")}catch(I){$(I.message||String(I),!0)}},C.append(R,D),ue.uploaded.includes(r[h.key])){const I=U("button","btn ghost","Remove");I.title="Remove this uploaded font",I.onclick=async()=>{const B=r[h.key];j(n.id,h.key,h.def,!0),await ms(B)},C.append(I)}k.append(S,C,T)}else if(h.type==="crsamples")k.style.display="block",k.append(ar(n,r));else if(h.type==="asset"){const S=Te(r.asset);k.style.display="block",P.textContent=S?on(r)?`${Math.round($e(S,r).sw)} × ${Math.round($e(S,r).sh)} px (cropped from ${S.w} × ${S.h})`:`${S.w} × ${S.h} px`:"This picture is no longer loaded";const w=U("div","font-bar"),C=(D,I,B)=>{const H=U("button","btn",D);H.title=I,H.onclick=B,w.append(H)},T=D=>{for(const[I,B]of Object.entries(D))j(n.id,I,B,!1);V.commit(),G("structure")};if(S&&y.image){const{w:D,h:I}=y.image,B=$e(S,r),H={w:B.sw,h:B.sh};C("Fit","Show the whole picture inside the canvas",()=>T({x:.5,y:.5,rotation:0,frame:0,size:Zn(H,D,I)})),C("Fill","Cover the whole canvas",()=>T({x:.5,y:.5,rotation:0,frame:0,size:Zn(H,D,I,1,!0)})),C("Centre","Move to the middle",()=>T({x:.5,y:.5}))}const R=U("input");if(R.type="file",R.accept="image/png,image/jpeg,image/webp",R.hidden=!0,C("Swap","Use another picture in the same place",()=>R.click()),S&&y.image&&(C(on(r)?"Edit crop":"Crop","Cut away the edges of this picture (C). Nothing is thrown away",()=>Tn(n)),on(r)&&C("Uncrop","Show the whole picture again",()=>{const D=$e(S,r),I=S.w/D.sw;T({cl:0,ct:0,cr:0,cb:0,frame:0,size:r.size*I})})),R.onchange=async()=>{const D=R.files[0];if(D)try{T({asset:(await Rn(await Dn(D))).id})}catch{$("Could not open "+D.name,!0)}},k.append(w,R),S){const D=y.stack.find(B=>B.type==="color-range"&&B.clip===n.id),I=U("button","btn primary wide",D?"Edit the cut-out":"Cut out by colour");I.title="Keep only some colours of this picture (for example the lace) and let the image underneath show through",I.onclick=()=>{if(D){Mt(D.id,"enabled",!0,!1),y.selectedId=D.id,G("structure");return}Ie("color-range",{output:1}),Vt(y.selectedId,n.id),V.commit(),G("structure")},k.append(I)}}else if(h.type==="maketexture"){k.style.display="block",P.textContent=h.label;const S=U("button","btn ghost","Save selection as a texture…");S.title="Optional: save this colour selection to your textures. The canvas is not changed",S.onclick=()=>{const w=ka();if(!w)return $("Load an image first.",!0);const C=Sn(a,n.params),T={7:1,8:2,9:3}[+C.select]||0,R=tn(C).map(D=>D.c).slice(0,3);if(!T&&!R.length)return $("Pick a colour on the picture first.",!0);ii({modal:document.getElementById("modal"),toast:$,bitmap:w,name:"Colour range design",mode:"color",preset:{colors:R.length?R:["#ffffff"],fuzz:C.fuzz,select:T,invert:C.invert},onSave:()=>$("Saved to your textures. Use it in any Texture effect.")})},k.append(S)}else if(h.type==="texture")k.style.display="block",k.append(lr(r[h.key],(S,w)=>{if(w?.effect===n.type)for(const[C,T]of Object.entries(w.params))j(n.id,C,T,!1);j(n.id,h.key,S,!0),t()},{toast:$,currentImage:ka,mode:h.extract}));else if(h.type==="gradient"){k.style.display="block";const S=rr(r[h.key],w=>{j(n.id,h.key,w,!1),z()},w=>j(n.id,h.key,w,!0));k.append(S)}["maketexture","asset","crsamples"].includes(h.type)||z(),(fr(a,h,M)?f:m).append(k)}),m.children.length>1&&f.append(m),e.append(f)}W("structure",t),W("textures",t),W("fonts",()=>{t(),G("params")}),t()}const ge=(e,t,n)=>{const a=document.createElement(e);return t&&(a.className=t),n!=null&&(a.innerHTML=n),a};function hr(e,t){let n=!1;function a(s,o,l){if(s.button!==0)return;const c=s.clientX;let f=!1,d=-1;const p=()=>e.querySelectorAll(".drop-l, .drop-r").forEach(m=>m.classList.remove("drop-l","drop-r")),g=m=>{if(m.pointerId!==s.pointerId||!f&&Math.abs(m.clientX-c)<6)return;f=!0,o.classList.add("dragging");const v=e.getBoundingClientRect();m.clientX<v.left+40?e.scrollLeft-=14:m.clientX>v.right-40&&(e.scrollLeft+=14);const x=[...e.querySelectorAll(".st-card")].filter(h=>h!==o);d=x.filter(h=>{const M=h.getBoundingClientRect();return m.clientX>M.left+M.width/2}).length,p(),x[d]?x[d].classList.add("drop-l"):x[d-1]?.classList.add("drop-r")},b=m=>{if(!(m.type==="keydown"?m.key!=="Escape":m.pointerId!==s.pointerId)){window.removeEventListener("pointermove",g);for(const v of["pointerup","pointercancel","keydown"])window.removeEventListener(v,b);p(),o.classList.remove("dragging"),f&&(n=!0,setTimeout(()=>{n=!1}),m.type==="pointerup"&&d>=0&&d!==y.stack.findIndex(v=>v.id===l)&&Xt(l,d))}};window.addEventListener("pointermove",g);for(const m of["pointerup","pointercancel","keydown"])window.addEventListener(m,b)}function i(){e.querySelectorAll(".st-card").forEach(s=>s.classList.toggle("sel",s.dataset.id===y.selectedId))}function r(){const s=e.scrollLeft;if(e.innerHTML="",!y.stack.length){e.append(ge("div","st-empty","Your effects line up here. Pick one on the left to begin."));return}const o=t();y.stack.forEach((c,f)=>{const d=Z[c.type],p=ge("div","st-card"+(c.id===y.selectedId?" sel":"")+(c.enabled?"":" off"));p.dataset.id=c.id;const g=o?.supports&&!o.supports(d.id,d),b=ge("div","t");b.title="Drag to reorder";const m=ge("span","names"),v=c.clip&&y.stack.find(C=>C.id===c.clip),x=g?"Needs a GPU, skipped":v?"Only on "+vt(v,Z[v.type]):"Whole image",h=vt(c,d),M=ge("span","nm"),k=ge("span","sub");M.textContent=h,M.title=h,k.textContent=d.image&&!v?"Picture":x,m.append(M,k),p.classList.toggle("clipped",!!v),b.append(ge("span","grip",pe("grip",16)));const P=d.image&&Te(c.params.asset);if(P){const C=ge("img","pic");C.src=P.thumb,C.alt="",C.draggable=!1,b.append(C)}b.append(m),b.addEventListener("pointerdown",C=>a(C,p,c.id));const z=(C,T,R,D="")=>{const I=ge("button","icon-btn "+D,pe(C,16));I.title=T,I.setAttribute("aria-label",T+" "+vt(c,d)),I.addEventListener("pointerdown",B=>B.stopPropagation()),I.onclick=B=>{B.stopPropagation(),R()},b.append(I)};z(c.enabled?"eye":"eyeOff",c.enabled?"Hide":"Show",()=>{Mt(c.id,"enabled",!c.enabled,!0),r()}),z("close","Remove",()=>nn(c.id),"danger"),p.append(b);const L=ge("label","r2"),S=ge("input");S.type="range",S.min=0,S.max=100,S.value=Math.round(c.opacity*100),S.title="Opacity";const w=ge("span","pc",S.value+"%");S.addEventListener("input",()=>{w.textContent=S.value+"%",Mt(c.id,"opacity",S.value/100,!1)}),S.addEventListener("change",()=>V.commit()),S.addEventListener("pointerdown",C=>C.stopPropagation()),S.setAttribute("aria-label","Opacity of "+h),L.append(S,w),p.append(L),p.addEventListener("click",()=>{n||Pt(c.id)}),e.append(p)}),e.scrollLeft=s;const l=e.querySelector(".st-card.sel");if(l){const c=l.offsetLeft,f=c+l.offsetWidth;c<e.scrollLeft+8?e.scrollLeft=c-24:f>e.scrollLeft+e.clientWidth-8&&(e.scrollLeft=f-e.clientWidth+24)}}return e.addEventListener("wheel",s=>{s.target.closest("select")||Math.abs(s.deltaY)>Math.abs(s.deltaX)&&e.scrollWidth>e.clientWidth&&(e.scrollLeft+=s.deltaY,s.preventDefault())},{passive:!1}),W("structure",r),W("status",()=>{}),r(),{rebuild:r,markSelection:i}}function mr({viewport:e,stage:t,canvas:n,empty:a,dropHint:i,hud:r},s){const o=()=>y.image&&n.width?y.zoom*y.image.w/n.width:1;function l(){const x=o();t.style.transform=`translate(${y.tx}px, ${y.ty}px) scale(${x})`,t.classList.toggle("pixelated",x>=2),a.hidden=!!y.image,e.classList.toggle("has-image",!!y.image),t.style.visibility=y.image?"visible":"hidden",r.textContent=y.image?`${y.image.w} × ${y.image.h} px${y.before?" (original)":""}`:"",G("zoom")}function c(){if(!y.image)return;const x=e.clientWidth,h=e.clientHeight;y.zoom=Math.min((x-48)/y.image.w,(h-48)/y.image.h),y.fit=!0,f()}function f(){const x=o();y.tx=(e.clientWidth-n.width*x)/2,y.ty=(e.clientHeight-n.height*x)/2,l()}function d(x,h=e.clientWidth/2,M=e.clientHeight/2){if(!y.image)return;x=Math.min(32,Math.max(.02,x));const k=o(),P=(h-y.tx)/k,z=(M-y.ty)/k;y.zoom=x,y.fit=!1;const L=o();y.tx=h-P*L,y.ty=M-z*L,l()}e.addEventListener("wheel",x=>{if(!y.image)return;x.preventDefault();const h=e.getBoundingClientRect();d(y.zoom*Math.exp(-x.deltaY*.0015),x.clientX-h.left,x.clientY-h.top)},{passive:!1});let p=null;e.addEventListener("pointerdown",x=>{!y.image||x.button>1||x.target.closest("button, input, select, textarea, .guide-card, .crop, .crop-bar")||(p={x:x.clientX,y:x.clientY,tx:y.tx,ty:y.ty},e.setPointerCapture(x.pointerId),e.classList.add("panning"))}),e.addEventListener("pointermove",x=>{p&&(y.tx=p.tx+x.clientX-p.x,y.ty=p.ty+x.clientY-p.y,y.fit=!1,l())});const g=()=>{p=null,e.classList.remove("panning")};e.addEventListener("pointerup",g),e.addEventListener("pointercancel",g),e.addEventListener("dblclick",()=>c());let b=0;const m=x=>[...x.dataTransfer?.types||[]].includes("Files");window.addEventListener("dragenter",x=>{m(x)&&(b++,i.classList.add("on"))}),window.addEventListener("dragleave",x=>{m(x)&&--b<=0&&(b=0,i.classList.remove("on"))}),window.addEventListener("dragover",x=>{m(x)&&x.preventDefault()}),window.addEventListener("drop",x=>{b=0,i.classList.remove("on"),m(x)&&(x.preventDefault(),s([...x.dataTransfer.files]))}),new ResizeObserver(()=>{y.fit&&y.image&&c()}).observe(e);let v=0;return W("image",()=>{v=0}),W("status",()=>{n.width===v||!y.image||(v=n.width,y.fit?c():l())}),W("view",l),l(),{fit:c,apply:l,center:f,zoomBy:x=>d(y.zoom*x),actual:()=>d(1)}}const ma=e=>e&&Z[e.type]?.image,ga=6;function gr(e){const t=document.createElement("div");t.className="gizmo",t.hidden=!0,t.innerHTML=["-1,-1","1,-1","1,1","-1,1"].map(l=>`<i data-corner="${l}"></i>`).join("")+'<b data-rotate title="Drag to rotate. Hold Shift for 15° steps"></b>',e.append(t);const n=()=>{const l=Ne();return ma(l)&&l.enabled&&y.image&&!y.before?l:null};function a(){const l=n(),c=l&&ot(l.params,y.image.w,y.image.h);if(t.hidden=!c,!c)return;const f=y.zoom;t.style.width=c.w*f+"px",t.style.height=c.h*f+"px",t.style.transform=`translate(${y.tx+c.cx*f}px, ${y.ty+c.cy*f}px) translate(-50%, -50%) rotate(${c.a}rad)`}for(const l of["structure","params","zoom","image","view"])W(l,a);const i=l=>{const c=e.getBoundingClientRect();return[(l.clientX-c.left-y.tx)/y.zoom,(l.clientY-c.top-y.ty)/y.zoom]};function r(l){if(!y.image||y.before)return null;const[c,f]=i(l),{w:d,h:p}=y.image,g=b=>ma(b)&&b.enabled&&Ss(b.params,d,p,c,f);return g(Ne())?Ne():[...y.stack].reverse().find(g)||null}const s=l=>l.target.closest("#zoom, #empty, .guide-card, .zin button, .crop, .crop-bar");e.addEventListener("pointerdown",l=>{if(l.button!==0||s(l))return;const{corner:c}=l.target.dataset||{},f=l.target.dataset?.rotate!==void 0,d=c||f?n():r(l);if(!d){if(n()){const S=l.clientX,w=l.clientY;window.addEventListener("pointerup",C=>{Math.hypot(C.clientX-S,C.clientY-w)<4&&Pt(null)},{once:!0})}return}l.stopImmediatePropagation(),document.activeElement?.blur?.(),d.id!==y.selectedId&&Pt(d.id);const{w:p,h:g}=y.image,[b,m]=i(l),v={...d.params},x=ot(v,p,g),h=Math.cos(x.a),M=Math.sin(x.a),k=S=>{for(const[w,C]of Object.entries(S))j(d.id,w,C,!1)};let P=!1;const z=S=>{if(S.pointerId!==l.pointerId||!P&&Math.hypot(S.clientX-l.clientX,S.clientY-l.clientY)<3)return;P=!0;const[w,C]=i(S);if(c){const[T,R]=c.split(",").map(Number),D=T*x.w/2,I=R*x.h/2,B=x.cx-(D*h-I*M),H=x.cy-(D*M+I*h),te=(w-B)*h+(C-H)*M,lt=(C-H)*h-(w-B)*M,bi=(te*D+lt*I)/(2*(D*D+I*I)),Hn=Math.min(400,Math.max(1,v.size*bi)),Yn=Hn/v.size;k({size:Hn,x:(B+(D*h-I*M)*Yn)/p,y:(H+(D*M+I*h)*Yn)/g})}else if(f){let T=Math.atan2(C-x.cy,w-x.cx)*180/Math.PI+90;const R=S.shiftKey?15:90,D=Math.round(T/R)*R;(S.shiftKey||Math.abs(T-D)<2.5)&&(T=D),T=((T+180)%360+360)%360-180,k({rotation:Math.round(T*2)/2})}else{let T=x.cx+w-b,R=x.cy+C-m;Math.abs(T-p/2)*y.zoom<ga&&(T=p/2),Math.abs(R-g/2)*y.zoom<ga&&(R=g/2),k({x:Math.min(1.5,Math.max(-.5,T/p)),y:Math.min(1.5,Math.max(-.5,R/g))})}},L=S=>{if(!(S.type==="keydown"?S.key!=="Escape":S.pointerId!==l.pointerId)){window.removeEventListener("pointermove",z);for(const w of["pointerup","pointercancel","keydown"])window.removeEventListener(w,L);P&&(S.type!=="pointerup"&&k({x:v.x,y:v.y,size:v.size,rotation:v.rotation}),V.commit(),G("structure"))}};window.addEventListener("pointermove",z);for(const S of["pointerup","pointercancel","keydown"])window.addEventListener(S,L)},!0),e.addEventListener("pointermove",l=>{l.buttons||e.classList.toggle("over-layer",!s(l)&&!!r(l))}),e.addEventListener("dblclick",l=>{!s(l)&&r(l)&&l.stopImmediatePropagation()},!0);let o=0;window.addEventListener("keydown",l=>{const c={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[l.key],f=n();if(!c||!f||l.ctrlKey||l.metaKey||l.altKey||!document.getElementById("modal").hidden||l.target.closest?.("input, select, textarea"))return;l.preventDefault();const d=l.shiftKey?10:1;j(f.id,"x",f.params.x+c[0]*d/y.image.w,!1),j(f.id,"y",f.params.y+c[1]*d/y.image.h,!1),clearTimeout(o),o=setTimeout(()=>{V.commit(),G("structure")},400)}),a()}const E=(e,t,n,a,i,r="center",s=1)=>({font:e,weight:t,upper:n,spacing:a,color:i,align:r,lineHeight:s}),q=(e,t,n,a,i,r,s,o,l,c,f,d,p=[],g={})=>({id:e,name:t,moods:n,layout:a,about:i,good:r,palette:s,sample:o,head:l,body:c,bg:{type:f[0],colors:f[1],decor:f[2]||null,noise:f[3]||0},bgTip:d,fx:p.map(([b,m,v,x])=>({type:b,label:m,on:v,params:x})),...g}),En=[q("neoclassical","Neoclassical",["elegant","classic"],"centered","Calm symmetry, marble and gold, inspired by ancient Greece and Rome. Feels trusted and timeless.","Museums, heritage brands, law firms, academic events",["#f2efe8","#3b3a36","#b8975a","#d9d4c7"],`The Classical
Collection`,E("Georgia",400,!0,6,"#3b3a36","center",1.1),E("Georgia",400,!0,4,"#8a7a55"),["paper",["#f2efe8"],"laurel",10],"Marble-white paper with a thin gold laurel. Keep it perfectly symmetrical.",[["grad-duo","Soft marble tone on photo","photo",{shadow:"#3b3a36",highlight:"#f2efe8"}]],{tagText:"MMXXVI"}),q("baroque","Baroque",["elegant","classic","dramatic"],"centered","Rich, dramatic and ornate: deep shadows, gold flourishes and lots of decoration.","Galas, opera, premium packaging, invitations",["#1d0f0a","#c9a24a","#6b1d1d","#f1e2c0"],`A Night of
Splendour`,E("Georgia",700,!1,1,"#c9a24a","center",1.05),E("Georgia",400,!0,5,"#f1e2c0"),["radial",["#4a1a12","#140806"],"ornate"],"Deep wine glowing into black, with a gold ornamental frame.",[["vignette","Dramatic dark edges","all",{amount:.9}]],{headFx:"tx-gold",tagText:"GRAND BALL"}),q("aurora","Aurora",["future","dreamy"],"centered","Soft flowing northern-lights gradients and glows. Dreamy, calm and a little futuristic.","Wellness apps, tech launches, meditation, music",["#07142b","#33f5c5","#7a5cff","#e9f7ff"],`Breathe
In Colour`,E("Segoe UI",300,!1,1,"#e9f7ff","center",1.05),E("Segoe UI",400,!0,5,"#9fe8ff"),["mesh",["#07142b","#33f5c5","#7a5cff","#0b2a5b"],"aurora"],"Night blue with green and violet light ribbons.",[["blur-bloom","Soft glow","all"]],{tagText:"SESSION 01"}),q("ethereal","Ethereal",["dreamy","elegant","clean"],"centered","Light, airy and almost weightless: pale pastels, mist and soft, low-contrast type.","Beauty, bridal, spiritual brands, fashion",["#f6f0f5","#8a7f96","#e6d7ef","#d8ebf2"],`Softly,
always`,E("Georgia",400,!1,2,"#8a7f96","center",1.1),E("Segoe UI",300,!0,6,"#a79bb3"),["mesh",["#f6f0f5","#e6d7ef","#d8ebf2","#fff8f0"]],"Pale pastel mist. Keep contrast gentle.",[["blur-glow","Dreamy glow on photo","photo"]],{tagText:"SPRING"}),q("filigree","Filigree",["elegant","classic"],"centered","Fine, lacy gold line patterns and monograms. Delicate, old-world luxury.","Wedding invitations, jewellery, heritage labels",["#14212b","#d9b76b","#f4ecd8"],"Anna & Leo",E("Brush Script MT",400,!1,1,"#d9b76b","center",1.1),E("Georgia",400,!0,6,"#f4ecd8"),["solid",["#14212b"],"filigree"],"Deep navy with gold scrollwork in the corners.",[],{headFx:"tx-gold",headStyle:{amount:1.1},tagText:"SAVE THE DATE",details:"14 · 06 · 2026 · Villa Rosa"}),q("acanthus","Acanthus",["elegant","classic","natural"],"centered","Classical leaf ornaments in greens and gold. Natural but stately.","Wedding invites, garden events, museum branding",["#eef0e6","#2f4a32","#b8975a","#7c9a6d"],`The Garden
Gala`,E("Georgia",700,!1,1,"#2f4a32","center",1.05),E("Georgia",400,!0,5,"#7c6a3f"),["paper",["#eef0e6"],"leaves",8],"Sage paper with leafy corners.",[["tex-paper","Paper grain","all"]],{tagText:"BOTANIC"}),q("anthropomorphic","Anthropomorphic",["playful"],"split","Things with faces and personality: rounded friendly shapes and cheerful colours.","Kids products, mascots, apps, friendly brands",["#fff3d6","#2b2a4a","#ff8a5b","#5bc8ff"],`Hello,
friend!`,E("Arial Black",900,!1,0,"#2b2a4a","center",.95),E("Trebuchet MS",700,!1,0,"#ff8a5b"),["solid",["#fff3d6"],"faces"],"Warm cream with smiling blobs. Round corners on photos (about 12%).",[],{tagText:"MEET MO"}),q("pixel","Pixel Art",["retro","playful"],"split","Chunky 8-bit pixels and a tiny colour palette, like old video games.","Game events, streams, retro parties, indie games",["#1b1c33","#ffcd75","#ef7d57","#41a6f6","#a7f070"],`PRESS
START`,E("Consolas",700,!0,2,"#ffcd75","center",1),E("Consolas",400,!0,1,"#a7f070"),["solid",["#1b1c33"],"pixels"],"Dark navy with pixel blocks and stars.",[["dist-pixelate","Pixelate photo","photo"],["dither-bayer","8-bit dither","all"]],{tagText:"1UP"}),q("sketch","Conceptual Sketch",["textured","clean"],"swiss","Pencil lines, notes and arrows on paper, like a designer's notebook.","Portfolios, workshops, process stories, architecture",["#f5f2ea","#2b2b2b","#4a6fa5"],`Ideas in
progress`,E("Courier New",700,!1,0,"#2b2b2b","left",1),E("Courier New",400,!1,0,"#4a6fa5","left"),["paper",["#f5f2ea"],"sketch",12],"Notebook paper with faint grid and pencil marks.",[["emboss-engrave","Pencil drawing photo","photo"]],{tagText:"DRAFT 03"}),q("luxtype","Luxury Typography",["elegant","classic"],"centered","The words are the luxury: refined serif capitals, wide spacing, black and gold.","Fashion, perfume, jewellery, restaurants",["#0d0d0d","#c9a96e","#f2efe9"],"MAISON",E("Georgia",400,!0,22,"#c9a96e"),E("Georgia",400,!0,7,"#f2efe9"),["radial",["#262320","#0d0d0d"]],"Black with a faint warm glow. Low-key, dark photos.",[["vignette","Dark edges","all",{amount:.7}]],{headFx:"tx-gold",tagText:"PARIS"}),q("japandi","Japandi",["clean","natural","elegant"],"centered","Japanese calm meets Scandinavian simplicity: beige, wood and lots of air.","Home decor, interiors, wellness, ceramics",["#ece6dc","#3d3a35","#a68a6d","#c9bba7"],"Made to last",E("Segoe UI",300,!1,2,"#3d3a35","center",1.05),E("Segoe UI",400,!0,6,"#8b7d6c"),["solid",["#ece6dc"],"woodband"],"Warm beige with one wooden strip. Natural-light photos.",[["tex-paper","Linen grain","all"]],{tagText:"STUDIO"}),q("memphis","Memphis",["playful","retro","bold"],"collage","Squiggles, confetti and clashing bright shapes from the 80s. Loud and fun.","Parties, birthdays, creative brands, posters",["#fff5e1","#111111","#ff6f61","#2ec4b6","#ffbf00"],`Let's
Party!`,E("Arial Black",900,!1,0,"#111111","center",.95),E("Trebuchet MS",700,!1,0,"#ff6f61"),["solid",["#fff5e1"],"memphis"],"Light cream with squiggles and dots. Small photos, like stickers.",[],{tagText:"SAT 8PM",tips:{photo2:"A second photo overlapping the first makes it a collage."}}),q("bohemian","Bohemian",["natural","textured"],"centered","Earthy, free-spirited and layered: mandalas, warm jewel tones and handmade feel.","Handmade goods, travel, yoga, markets",["#f1e4d3","#5a2e1f","#c4622d","#2f6b5e","#d9a441"],`Wild &
Free`,E("Georgia",700,!1,1,"#5a2e1f","center",1.05),E("Georgia",400,!0,4,"#c4622d"),["paper",["#f1e4d3"],"mandala",12],"Sand paper with a faint mandala behind the photo.",[["tex-vintage","Warm faded photo","photo"]],{tagText:"MARKET DAY"}),q("shabby","Shabby Chic",["dreamy","classic"],"centered","Soft vintage romance: faded florals, whitewash, lace and pastel pinks and blues.","Weddings, vintage shops, home decor, bakeries",["#f7efe9","#7a5c61","#e8c4c4","#bcd3dd"],"With Love",E("Brush Script MT",400,!1,1,"#7a5c61","center",1.1),E("Georgia",400,!0,4,"#9b7f84"),["paper",["#f7efe9"],"florals",10],"Whitewashed paper with faded flowers.",[["tex-vintage","Faded photo","photo"]],{tagText:"EST. 1998"}),q("cottagecore","Farmhouse / Cottagecore",["natural","playful","classic"],"split","Cosy countryside: gingham, flowers, wood and slow, homemade living.","Recipes, farm shops, bakeries, lifestyle blogs",["#f6efdf","#4b3b2a","#c0504d","#8aa36b"],`Fresh from
the Farm`,E("Georgia",700,!1,0,"#4b3b2a","center",1),E("Georgia",400,!1,0,"#c0504d"),["solid",["#f6efdf"],"gingham"],"Cream with a red gingham band. Warm daylight photos.",[["tex-film","Film grain","photo"]],{tagText:"HOMEMADE"}),q("victorian","Victorian",["classic","elegant","dramatic"],"centered","Ornate and opulent: damask patterns, deep reds and greens, gilded frames.","Book covers, tea brands, vintage fashion, theatre",["#2a1416","#c9a24a","#5c1f24","#1f3a2e","#efe2c8"],`The Curious
Case`,E("Georgia",700,!1,1,"#efe2c8","center",1.05),E("Georgia",400,!0,5,"#c9a24a"),["solid",["#2a1416"],"damask"],"Deep burgundy damask inside a gold frame.",[["tex-vintage","Antique photo","photo"]],{tagText:"VOLUME I"}),q("deco","Art Deco",["elegant","retro","classic"],"centered","Gold sunbursts, fans and strict symmetry on deep colours. 1920s glamour.","Galas, bars, weddings, luxury invitations",["#0f1d1f","#d4af37","#f3e9d2"],`THE GRAND
SOIRÉE`,E("Georgia",700,!0,8,"#d4af37","center",1.05),E("Georgia",400,!0,6,"#f3e9d2"),["solid",["#0f1d1f"],"deco"],"Deep teal or black with thin gold lines. Keep everything centred.",[["vignette","Soft dark edges","all",{amount:.6}]],{headFx:"tx-gold",tagText:"EST. 1925"}),q("nouveau","Art Nouveau",["natural","elegant","classic"],"centered","Flowing curves, flowers and vines, earthy colours. Poetic and hand-crafted.","Natural cosmetics, florists, artisan packaging",["#efe4cc","#3e4a2f","#b5763c","#7f9a72"],"Flora",E("Georgia",700,!1,2,"#3e4a2f"),E("Georgia",400,!0,5,"#b5763c"),["paper",["#efe4cc"],"nouveau",10],"Parchment with curving vine arches around the photo.",[["tex-vintage","Warm print","photo"]],{tagText:"NATURAL"}),q("mysticwest","Mystical Western",["dramatic","textured","natural"],"centered","Desert cowboy meets tarot: suns, moons, stars and dusty earth tones.","Crystal shops, tarot, folk music, candles",["#2b1d17","#e3b778","#b5583a","#f1e2c6"],`DESERT
ORACLE`,E("Georgia",700,!0,4,"#e3b778","center",1),E("Georgia",400,!0,4,"#f1e2c6"),["paper",["#2b1d17"],"celestial",16],"Dark leather brown with a sun, moon and stars.",[["tex-vintage","Dusty photo","photo"],["tex-grunge","Worn texture","all"]],{tagText:"NO. XVII"}),q("kitsch","Kitsch",["playful","bold","retro"],"collage","Deliberately over the top: clashing prints, glossy colours and cheesy retro ads.","Parody, Gen Z fashion, fun merch, parties",["#ff4fa3","#ffe14d","#00b3a4","#111111"],`TOO MUCH
IS JUST RIGHT`,E("Impact",400,!0,1,"#111111","center",.9),E("Comic Sans MS",700,!1,0,"#ff4fa3"),["solid",["#ffe14d"],"kitsch"],"Leopard spots, stars and hot pink. More is more.",[["posterize","Poster colours","photo"]],{headFx:"tx-gel",headStyle:{top:"#ff6ec7",bottom:"#ff2b8a"},tagText:"FREE GIFT!"}),q("y2k","Y2K",["playful","future","retro"],"fullbleed","Chrome, holographic gradients and bubbly shapes from the early 2000s internet.","Music, fashion, parties, Gen Z brands",["#c9e7ff","#f7c6ff","#1b1b3a","#9ae8ff"],`CYBER
BABE`,E("Arial Black",900,!0,0,"#1b1b3a"),E("Trebuchet MS",700,!0,2,"#1b1b3a"),["mesh",["#c9e7ff","#f7c6ff","#ffffff","#b8f2e6"],"sparkles"],"Pastel holographic gradient with sparkles.",[["blur-bloom","Dreamy glow","all"]],{headFx:"tx-holo",tagText:"2K26",tips:{photo:'Cut-out people look great: use "Cut out by colour" on the photo.'}}),q("bauhaus","Bauhaus",["bold","retro","clean"],"split","Circles, squares and triangles in red, yellow and blue with heavy geometric type.","Posters, architecture, design events, music",["#f1e9d8","#1d1d1b","#d6322b","#f2c230","#1f4e9c"],`FORM
FOLLOWS`,E("Arial Black",900,!0,0,"#1d1d1b","center",.9),E("Arial",700,!0,3,"#d6322b"),["solid",["#f1e9d8"],"bauhaus"],"Warm paper with primary shapes. Let shapes overlap the photo edge.",[["tex-paper","Printed paper grain","all"]],{tagText:"NO. 05"}),q("brutal","Brutalism",["bold","textured"],"poster","Raw and loud on purpose: huge type, harsh contrast, plain system fonts.","Fashion drops, zines, music, statements",["#e9e9e4","#000000","#ff3b00"],`NO
RULES`,E("Impact",400,!0,0,"#000000","left",.85),E("Courier New",700,!0,0,"#000000","left"),["paper",["#e9e9e4"],null,18],"Concrete grey with grain. Avoid gradients here.",[["tex-xerox","Photocopy look","photo"],["tex-grunge","Grunge marks","all"]],{tagText:"VOL. 03",tips:{photo:"Harsh flash photos and hard crops suit this style."}}),q("cybercore","Cybercore",["future","bold","dramatic"],"fullbleed","Hacker screens, neon green on black, code and glitches. Busy and high-tech.","Gaming, hackathons, tech events, esports",["#020604","#39ff88","#00c2ff","#e8ffe9"],`SYSTEM
OVERRIDE`,E("Consolas",700,!0,3,"#39ff88"),E("Consolas",400,!0,2,"#00c2ff"),["solid",["#020604"],"code"],"Black with falling code. Dark photos with lights.",[["grad-duo","Green terminal photo","photo",{shadow:"#020604",highlight:"#39ff88"}],["glitch-rgb","RGB glitch","all"]],{headFx:"tx-neon",headStyle:{glow:"#39ff88"},tagText:"v2.0.26"}),q("synthwave","Synthwave",["retro","future","dramatic"],"fullbleed","An 80s dream of the future: neon sunset, grid horizon and chrome letters.","Music, arcades, retro nights, gaming",["#12002b","#ff2e97","#21d4fd","#ffd319"],`NIGHT
RIDER`,E("Arial Black",900,!0,3,"#ffffff"),E("Arial",700,!0,5,"#21d4fd"),["linear",["#12002b","#5b0d6b","#ff2e97"],"vaporgrid"],"Purple night sky, striped sun and a neon grid floor.",[["grad-duo","Neon photo","photo",{shadow:"#12002b",highlight:"#ff6ad5"}],["glitch-scan","Scanlines","all"]],{headFx:"tx-chrome",headStyle:{palette:"chromeblue"},tagText:"1986"}),q("vapor","Vaporwave",["retro","dreamy","playful"],"fullbleed","Pastel pink and purple, Greek statues, old computer windows and VHS fuzz. Ironic and dreamy.","Indie music, art zines, streams",["#ff71ce","#01cdfe","#b967ff","#fffb96"],"ＡＥＳＴＨＥＴＩＣ",E("Arial Black",900,!0,4,"#ffffff"),E("Courier New",700,!0,3,"#fffb96"),["linear",["#b967ff","#ff71ce","#01cdfe"],"windows"],"Pastel gradient with retro computer windows.",[["grad-duo","Pink & blue photo","photo",{shadow:"#5a2a82",highlight:"#ff9ad9"}],["glitch-vhs","VHS glitch","all"]],{headFx:"tx-neon",headStyle:{glow:"#ff71ce"},tagText:"1995"}),q("pop","Pop Art",["bold","playful","retro"],"fullbleed","Comic-book dots, flat bright colours and thick outlines.","Sales, comics, bold social posts",["#ffe600","#111111","#e6232a","#1e88e5"],"WOW!",E("Impact",400,!0,1,"#e6232a"),E("Arial Black",900,!0,0,"#111111"),["solid",["#ffe600"],"popdots"],"Yellow with halftone dots. Very saturated photos work.",[["halftone-classic","Comic halftone photo","photo"]],{tagText:"POW"}),q("bento","Bento Box",["clean","future"],"bento","Tidy rounded boxes of different sizes, like a bento lunch box. Modern and organised.","Product features, portfolios, app launches, recaps",["#f2f2f4","#141418","#6c5ce7","#ffffff"],`Everything
in one place`,E("Segoe UI",700,!1,-1,"#141418","left",1),E("Segoe UI",400,!1,0,"#5b5b66","left"),["solid",["#f2f2f4"],"bento"],"Light grey with white rounded tiles. Round photo corners to match.",[],{tagText:"FEATURES",tips:{photo:'Set "Rounded corners" on photos to about 6% to match the tiles.'}}),q("graffiti","Graffiti",["bold","textured","playful"],"fullbleed","Street-art energy: spray paint, drips, concrete and neon tags.","Streetwear, festivals, skate, youth campaigns",["#3a3a3a","#ff2e63","#08d9d6","#f9ed69"],`STREET
KINGS`,E("Impact",400,!0,1,"#f9ed69"),E("Arial Black",900,!0,1,"#08d9d6"),["paper",["#3a3a3a"],"spray",26],"Concrete wall with spray mist and drips.",[["tex-grunge","Wall texture","all"]],{headFx:"tx-liquify-gel",headStyle:{top:"#ff2e63",bottom:"#f9ed69",drip:90},tagText:"BLOCK PARTY"}),q("tenebrism","Tenebrism",["dramatic","elegant"],"centered","Painterly drama: a single pool of light in deep darkness.","Cinematic posters, portraits, theatre, books",["#050403","#e8d2a6","#5a3b1e"],`Into the
Light`,E("Georgia",400,!1,2,"#e8d2a6","center",1.05),E("Georgia",400,!0,5,"#9c7c50"),["radial",["#2a1d10","#050403"]],"Almost black with one warm spotlight. Use a portrait lit from the side.",[["vignette","Deep shadows","all",{amount:1,size:.7}]],{tagText:"A FILM"}),q("gothic","Gothic",["dramatic","classic"],"centered","Dark and mysterious: pointed arches, blackletter, deep purple and stained glass.","Fantasy books, metal music, alternative fashion",["#120c17","#b69cd6","#4b1f5c","#e6e0ea"],"Nocturne",E("Old English Text MT",400,!1,1,"#e6e0ea"),E("Georgia",400,!0,5,"#b69cd6"),["solid",["#120c17"],"arches"],"Near-black purple with a pointed arch framing the photo.",[["grad-duo","Moonlit photo","photo",{shadow:"#120c17",highlight:"#c9b8e6"}]],{tagText:"MMXXVI"}),q("pointillism","Pointillism",["textured","dreamy"],"centered","Pictures made from thousands of little dots of colour. Soft, artistic texture.","Fine art, galleries, creative editorials, education",["#fbf6ec","#2f3e5c","#e98a6b","#7fb7be","#f3c969"],`Sunday
in the Park`,E("Georgia",700,!1,0,"#2f3e5c"),E("Georgia",400,!0,4,"#e98a6b"),["paper",["#fbf6ec"],"dots",6],"Cream with scattered colour dots.",[["halftone-circular","Dotted photo","photo"]],{tagText:"EXHIBITION"}),q("mixedmedia","Mixed Media",["textured","playful","bold"],"collage","Photos, paper, paint and scribbles layered together. Experimental and tactile.","Magazines, art projects, music covers",["#e8e1d3","#151515","#e04f2c","#2f5fd0"],`Cut &
Paste`,E("Impact",400,!0,1,"#151515","left",.9),E("Courier New",700,!1,0,"#e04f2c","left"),["paper",["#e8e1d3"],"tape",20],"Torn paper, tape and paint marks. Overlap the photos.",[["tex-xerox","Photocopy photo","photo"]],{tagText:"ISSUE 9"}),q("steampunk","Steampunk",["retro","textured","dramatic"],"centered","Victorian machines: brass, copper, gears and smoke. Adventurous and inventive.","Games, books, cosplay, cafés",["#2a1d14","#c58b4b","#7a4a26","#e9d6b4"],`The Brass
Inventor`,E("Georgia",700,!0,3,"#c58b4b","center",1),E("Georgia",400,!0,4,"#e9d6b4"),["paper",["#2a1d14"],"gears",18],"Dark leather with copper gears.",[["grad-duo","Sepia photo","photo",{shadow:"#2a1d14",highlight:"#e9c48f"}],["tex-vintage","Old print","all"]],{headFx:"tx-gold",headStyle:{palette:"copper"},tagText:"PATENT NO. 7"}),q("kawaii","Kawaii",["playful","dreamy"],"collage","Japanese cute: pastel colours, round shapes, little hearts and happy faces.","Stationery, kids, sweets, cute merch",["#fff0f5","#6b4e71","#ffb3d1","#b5e7ff","#fff3a8"],"So cute!",E("Arial Black",900,!1,0,"#6b4e71"),E("Comic Sans MS",700,!1,0,"#ff7fb2"),["solid",["#fff0f5"],"hearts"],"Pastel pink with hearts and stars.",[],{headFx:"tx-gel",headStyle:{top:"#ffb3d1",bottom:"#ff7fb2",rim:"#ffffff"},tagText:"NEW ♡"}),q("coquette","Coquette",["dreamy","elegant"],"centered","Ultra-feminine: baby pink, pearls, bows, lace and dainty serifs.","Beauty, fashion reels, gifts, romantic blogs",["#fbe6ea","#7d3f52","#f4b6c2","#ffffff"],"Mon Chéri",E("Georgia",400,!1,2,"#7d3f52"),E("Georgia",400,!0,5,"#b0677d"),["solid",["#fbe6ea"],"bows"],"Blush pink with bows and pearls.",[["blur-glow","Soft glow photo","photo"]],{tagText:"XOXO"}),q("surreal","Surrealism",["dreamy","dramatic"],"fullbleed","Dream logic: odd scale, floating objects and impossible skies.","Album covers, concept art, book covers, art shows",["#a7c7e7","#1d2a44","#f2b880","#ffffff"],`Somewhere
Else`,E("Georgia",400,!1,1,"#1d2a44"),E("Georgia",400,!0,4,"#1d2a44"),["linear",["#f2b880","#a7c7e7","#5d7fb3"],"surreal"],"A soft sky with floating spheres. Cut out a subject and place it big.",[],{tagText:"DREAMS"}),q("utilitarian","Utilitarian",["clean","bold"],"swiss","Function first: grids, labels, stencil and mono type, muted army tones.","Manuals, signage, outdoor gear, workwear",["#d9d6cc","#1e1f1c","#e05a1a","#4a5240"],`FIELD KIT
001`,E("Arial Black",900,!0,1,"#1e1f1c","left",.92),E("Consolas",400,!0,1,"#4a5240","left"),["solid",["#d9d6cc"],"gridlines"],"Khaki grey with a measurement grid and labels.",[["grad-duo","Muted photo","photo",{shadow:"#1e1f1c",highlight:"#d9d6cc"}]],{tagText:"SPEC-A"}),q("midcentury","Mid-Century",["retro","clean"],"split","Optimistic 50s and 60s modern: boomerangs, starbursts, teal, mustard and orange.","Furniture, interiors, cafés, retro brands",["#f3ead7","#2c3e40","#e07a3f","#3a8c8c","#e8b54a"],`Modern
Living`,E("Trebuchet MS",700,!1,0,"#2c3e40","center",1),E("Trebuchet MS",400,!0,4,"#e07a3f"),["solid",["#f3ead7"],"boomerang"],"Cream with boomerangs and starbursts.",[["tex-vintage","Retro print","photo"]],{tagText:"SINCE 1958"}),q("scrapbook","Scrapbook",["playful","textured","natural"],"collage","Overlapping photos, kraft paper, washi tape and handwritten notes. Personal and warm.","Memories, travel, birthdays, school projects",["#d9c3a0","#2b2118","#a63d2a","#f6efe2"],`Summer
notes`,E("Georgia",700,!1,0,"#2b2118"),E("Courier New",400,!1,0,"#2b2118"),["paper",["#d9c3a0"],"tape",22],"Kraft paper with tape. Tilt photos a little (round knob).",[["tex-vintage","Old print photos","photo"]],{tagText:"TRIP 07"}),q("frutiger","Neo Frutiger Aero",["future","clean","playful"],"centered","Glossy aqua bubbles, glassy buttons and friendly rounded type. Fresh and optimistic.","Tech, fintech, apps, eco brands",["#e6f7ff","#0b4f8a","#2ec5ff","#7be495"],`Fresh
Start`,E("Segoe UI",700,!1,0,"#0b4f8a"),E("Segoe UI",400,!1,0,"#1b6fa8"),["mesh",["#bfeaff","#e6f7ff","#9be7c4","#5cc8ff"],"bubbles"],"Sky-blue to aqua with glossy bubbles.",[["blur-bloom","Glossy glow","all"]],{headFx:"tx-gel",headStyle:{top:"#6fd6ff",bottom:"#0b6fc9",rim:"#ffffff"},tagText:"v1.0"}),q("darkacademia","Dark Magic Academia",["dramatic","classic","textured"],"centered","Candlelit libraries and spellbooks: black, gold and old etchings.","Fantasy games, book clubs, candles, witchy brands",["#14110d","#c9a45c","#5b3a29","#e9dcc2"],`The Hidden
Archive`,E("Georgia",700,!1,1,"#c9a45c","center",1.05),E("Georgia",400,!0,5,"#e9dcc2"),["radial",["#3a2a1b","#14110d"],"arches"],"Dark wood glow with an arched window.",[["tex-vintage","Antique photo","photo"],["vignette","Candlelight edges","all",{amount:.8}]],{headFx:"tx-gold",tagText:"TOME III"}),q("lightacademia","Light Academia",["classic","clean","natural"],"magazine","Sunny libraries and poetry: cream, linen, serif type and soft light.","Journals, study apps, bookshops, literature",["#f5efe2","#4a3f35","#b08b5b","#d8cbb3"],"On Reading",E("Georgia",400,!1,1,"#4a3f35"),E("Georgia",400,!1,0,"#6e6151","left"),["paper",["#f5efe2"],null,10],"Cream linen paper. Warm sunlit photos.",[["tex-film","Soft film grain","photo"]],{tagText:"CHAPTER ONE"}),q("wabisabi","Wabi Sabi",["natural","clean","elegant"],"centered","Beauty in imperfection: earthy tones, rough texture, asymmetry and calm.","Tea, ceramics, spas, mindful brands",["#e9e2d6","#3b3631","#a0522d","#9c9483"],"Slow living",E("Georgia",400,!1,2,"#3b3631"),E("Segoe UI",400,!0,6,"#7a7268"),["paper",["#e9e2d6"],"sun",14],"Rough clay paper with one rust-red brush circle.",[["tex-paper","Washi paper grain","all"]],{tagText:"侘寂"}),q("southwest","South West / Wild West",["natural","retro","textured"],"split","Desert sun, terracotta, cacti and western type. Warm and adventurous.","Outdoor gear, festivals, ranches, Mexican food",["#f0d9b5","#5a2d1a","#c8553d","#2e6e65","#e8a33d"],`DESERT
RUN`,E("Georgia",700,!0,3,"#5a2d1a","center",1),E("Georgia",400,!0,4,"#c8553d"),["paper",["#f0d9b5"],"desert",14],"Sand with a setting sun and mesas.",[["tex-vintage","Sun-faded photo","photo"]],{tagText:"EST. 1889"}),q("nautical","Nautical",["clean","classic"],"split","Navy and white stripes, rope and anchors. Fresh seaside order.","Beach resorts, seafood, sailing, summer sales",["#f5f3ee","#13294b","#c8102e","#d9c7a0"],"Set Sail",E("Georgia",700,!0,3,"#13294b"),E("Arial",700,!0,4,"#c8102e"),["solid",["#f5f3ee"],"stripes"],"White with navy stripes and an anchor.",[],{tagText:"HARBOUR CLUB"}),q("rebus","Rebus",["playful","clean"],"bento","Pictures stand in for words, like a puzzle. Clever and witty.","Education, puzzles, playful brand stories",["#fdfbf6","#1a1a1a","#ff5a36","#3b82f6"],"I ♥ NY",E("Arial Black",900,!0,0,"#1a1a1a"),E("Arial",700,!1,0,"#ff5a36"),["solid",["#fdfbf6"],"bento"],"Plain light background: the pictures do the talking. Put icons or photos in the boxes.",[],{tagText:"GUESS IT"}),q("glass","Glassmorphism",["future","clean"],"centered","Frosted glass cards floating over soft colourful blurs. Modern app style.","Tech, apps, webinars, product launches",["#6a5cff","#ff7ac6","#ffffff","#1e1b4b"],`Meet the
new app`,E("Segoe UI",700,!1,-1,"#ffffff"),E("Segoe UI",400,!1,0,"#f0eaff"),["mesh",["#6a5cff","#ff7ac6","#3ec5ff","#1e1b4b"],"glasscard"],"Colour blobs behind a frosted card. White type on top.",[],{headShadow:.35,tagText:"LAUNCH",tips:{photo:'Set "Rounded corners" on the photo to about 8%.'}}),q("modulartype","Modular Typography",["bold","clean"],"poster","Letters built on a grid of blocks, with strict spacing and rhythm. Structural and graphic.","Posters, branding systems, type experiments",["#f0f0f0","#0a0a0a","#2b59ff"],`GRID
TYPE`,E("Arial Black",900,!0,8,"#0a0a0a","left",.9),E("Consolas",400,!0,2,"#2b59ff","left"),["solid",["#f0f0f0"],"gridlines"],"Light grey with a visible module grid.",[["grad-duo","Blue duotone photo","photo",{shadow:"#0a0a0a",highlight:"#9fb4ff"}]],{tagText:"MODULE 4"}),q("neobrutal","Neo-Brutalism",["bold","playful","clean"],"split","Bright flat colours, thick black outlines and chunky shadows. Bold but friendly.","Apps, startups, agencies, sales",["#ffde59","#000000","#ff5fa2","#6ee7ff"],`Big summer
sale`,E("Arial Black",900,!1,-1,"#000000","center",.95),E("Arial",700,!1,0,"#000000"),["solid",["#ffde59"],"neocards"],"One loud flat colour. Black outlines tie it together.",[],{tagText:"UP TO 50%"}),q("minimal","Minimalism",["clean","elegant"],"centered","Lots of empty space, one quiet photo and a single line of type. Calm and premium.","Products, portfolios, quotes, announcements",["#f4f1ec","#1c1c1c","#b89878"],"Less, but better",E("Segoe UI",300,!1,1,"#1c1c1c"),E("Segoe UI",400,!0,4,"#6f6a63"),["solid",["#f4f1ec"]],"A warm off-white. Plain backgrounds make the space feel intentional.",[["tex-paper","Soft paper grain","all"]],{tagText:"COLLECTION 01",extra:!0}),q("swiss","Swiss / International",["clean","bold"],"swiss","A strict grid, big left-aligned sans-serif type and one strong accent colour.","Events, talks, exhibitions, studios",["#ffffff","#111111","#e3241b"],`Design
Week 26`,E("Arial",700,!1,-2,"#111111","left",.95),E("Arial",400,!1,0,"#111111","left"),["solid",["#ffffff"],"swissbar"],"White with one red bar. The grid and empty space do the work.",[["grad-duo","Black & white photo","photo",{shadow:"#111111",highlight:"#f2f2f2"}]],{tagText:"ZÜRICH — 14.06",extra:!0}),q("editorial","Editorial / Magazine",["elegant","clean"],"magazine","A big serif masthead, one large photo and small captions, like a magazine cover.","Features, interviews, fashion, lifestyle",["#f7f3ee","#141414","#9b2c2c"],"The Quiet Issue",E("Georgia",700,!1,-1,"#141414"),E("Georgia",400,!1,0,"#3a3a3a","left"),["solid",["#f7f3ee"]],"Cream paper keeps it classic. The photo carries the colour.",[["tex-film","Fine film grain","photo"]],{tagText:"SPRING 2026",extra:!0}),q("riso","Risograph",["textured","playful","retro"],"poster","Two bright inks, slightly off-register, with grainy print texture.","Zines, indie events, illustration, books",["#fdf6e3","#ff48b0","#0078bf"],`PRINT
CLUB`,E("Impact",400,!0,0,"#ff48b0","left",.88),E("Courier New",700,!0,0,"#0078bf","left"),["paper",["#fdf6e3"],null,14],"Off-white paper. Only two ink colours for everything.",[["tex-riso","Riso ink on the photo","photo"]],{headFx:"tx-riso",tagText:"ED. 2",extra:!0}),q("grunge","Grunge",["textured","bold","dramatic"],"fullbleed","Dirty textures, ink and noise. Gritty and rebellious.","Bands, skate, streetwear, horror",["#1c1b19","#efe9dc","#b3261e"],`LOUD &
UNTAMED`,E("Impact",400,!0,1,"#efe9dc"),E("Courier New",700,!0,1,"#efe9dc"),["paper",["#1c1b19"],null,30],"Near-black with heavy grain. Dark moody photos blend in.",[["tex-grunge","Grunge texture","all"],["tex-dust","Dust & scratches","all"]],{headFx:"tx-ink-wet",headStyle:{ink:"#efe9dc",rim:"#efe9dc"},tagText:"LIVE",extra:!0})],Ln=[{id:"ig-post",name:"Instagram post",w:1080,h:1080,hint:"Square feed post"},{id:"ig-story",name:"Story or Reel cover",w:1080,h:1920,hint:"Instagram, TikTok, WhatsApp"},{id:"poster",name:"Poster or flyer",w:1414,h:2e3,hint:"A-size, print or share"},{id:"pin",name:"Pinterest pin",w:1e3,h:1500,hint:"Tall 2:3"},{id:"yt",name:"YouTube thumbnail",w:1280,h:720,hint:"16:9"},{id:"slide",name:"Presentation slide",w:1920,h:1080,hint:"16:9 widescreen"},{id:"x-post",name:"X / LinkedIn post",w:1600,h:900,hint:"Wide image post"},{id:"banner",name:"Banner or header",w:1584,h:396,hint:"LinkedIn, X, website"}],br=[["all","All"],["clean","Clean"],["bold","Bold"],["elegant","Elegant"],["retro","Retro"],["playful","Playful"],["future","Futuristic"],["textured","Textured"],["classic","Classic"],["dramatic","Dark & dramatic"],["dreamy","Soft & dreamy"],["natural","Natural"]],A=(e,t,n,a,i,r)=>({id:e,kind:t,x:n,y:a,w:i,h:r}),ba={centered:{tall:[A("tag","tag",.3,.06,.4,.04),A("photo","photo",.18,.13,.64,.43),A("headline","headline",.1,.63,.8,.14),A("body","body",.2,.81,.6,.05)],wide:[A("tag","tag",.4,.05,.2,.06),A("photo","photo",.34,.15,.32,.46),A("headline","headline",.14,.64,.72,.17),A("body","body",.28,.84,.44,.07)],strip:[A("photo","photo",.04,.12,.2,.76),A("headline","headline",.3,.2,.62,.38),A("body","body",.3,.64,.5,.16)]},swiss:{tall:[A("tag","tag",.07,.05,.4,.035),A("headline","headline",.07,.1,.86,.26),A("photo","photo",.07,.4,.86,.44),A("body","body",.07,.87,.55,.06)],wide:[A("tag","tag",.05,.06,.3,.06),A("headline","headline",.05,.16,.42,.46),A("body","body",.05,.7,.36,.12),A("photo","photo",.52,.08,.43,.84)],strip:[A("headline","headline",.04,.18,.44,.5),A("body","body",.04,.72,.4,.14),A("photo","photo",.55,.1,.41,.8)]},fullbleed:{tall:[A("photo","photo",0,0,1,1),A("tag","tag",.07,.05,.3,.035),A("headline","headline",.07,.67,.86,.16),A("body","body",.07,.86,.6,.05)],wide:[A("photo","photo",0,0,1,1),A("tag","tag",.05,.07,.25,.06),A("headline","headline",.05,.54,.6,.24),A("body","body",.05,.81,.45,.07)],strip:[A("photo","photo",0,0,1,1),A("headline","headline",.04,.22,.55,.42),A("body","body",.04,.68,.4,.14)]},split:{tall:[A("photo","photo",0,0,1,.55),A("headline","headline",.07,.6,.86,.2),A("body","body",.07,.84,.6,.06)],wide:[A("photo","photo",0,0,.5,1),A("tag","tag",.56,.1,.25,.06),A("headline","headline",.56,.22,.39,.4),A("body","body",.56,.68,.36,.12)],strip:[A("photo","photo",0,0,.4,1),A("headline","headline",.45,.2,.5,.42),A("body","body",.45,.68,.4,.14)]},magazine:{tall:[A("headline","headline",.05,.03,.9,.13),A("photo","photo",.05,.18,.9,.66),A("body","body",.05,.87,.62,.06),A("tag","tag",.72,.875,.23,.04)],wide:[A("headline","headline",.04,.05,.92,.2),A("photo","photo",.04,.3,.6,.64),A("body","body",.67,.34,.29,.26),A("tag","tag",.67,.84,.2,.06)],strip:[A("headline","headline",.03,.12,.45,.4),A("body","body",.03,.62,.42,.18),A("photo","photo",.52,.08,.45,.84)]},poster:{tall:[A("headline","headline",.05,.05,.9,.4),A("photo","photo",.05,.49,.56,.44),A("body","body",.65,.49,.3,.2),A("tag","tag",.65,.86,.3,.06)],wide:[A("headline","headline",.04,.08,.56,.6),A("body","body",.04,.75,.5,.14),A("photo","photo",.63,.08,.33,.84)],strip:[A("headline","headline",.03,.1,.62,.62),A("body","body",.03,.76,.5,.14),A("photo","photo",.7,.1,.27,.8)]},bento:{tall:[A("headline","headline",.06,.05,.88,.16),A("photo","photo",.06,.24,.55,.4),A("photo2","photo",.64,.24,.3,.4),A("body","body",.06,.68,.4,.12),A("photo3","photo",.5,.68,.44,.26)],wide:[A("headline","headline",.04,.08,.4,.34),A("body","body",.04,.48,.36,.14),A("photo","photo",.47,.08,.3,.84),A("photo2","photo",.79,.08,.17,.4),A("photo3","photo",.79,.52,.17,.4)],strip:[A("headline","headline",.03,.15,.4,.45),A("body","body",.03,.66,.36,.16),A("photo","photo",.46,.12,.25,.76),A("photo2","photo",.73,.12,.24,.76)]},collage:{tall:[A("photo","photo",.07,.07,.55,.36),A("photo2","photo",.38,.32,.55,.36),A("headline","headline",.06,.72,.88,.14),A("body","body",.06,.88,.6,.05)],wide:[A("photo","photo",.04,.08,.32,.56),A("photo2","photo",.28,.34,.32,.56),A("headline","headline",.64,.2,.32,.36),A("body","body",.64,.62,.3,.14)],strip:[A("photo","photo",.03,.1,.2,.8),A("photo2","photo",.2,.15,.2,.8),A("headline","headline",.46,.2,.5,.42),A("body","body",.46,.68,.4,.14)]}},yr={photo:"Your photo",headline:"Headline",body:"Details",tag:"Small label"},xr={photo:"Add photo",headline:"Add headline",body:"Add details",tag:"Add label"};function Zt(e,t,n){const a=t/n,i=ba[e.layout]||ba.centered;return(a>=2.4?i.strip:a>1.2?i.wide:i.tall).map(s=>({...s,label:yr[s.kind],action:xr[s.kind],tip:e.tips?.[s.id]||e.tips?.[s.kind]||vr[s.kind],sample:s.kind==="headline"?e.sample:s.kind==="body"?e.details||"Saturday 12 July · 7 PM · Free entry":s.kind==="tag"?e.tagText||"NEW":""}))}const vr={photo:"One clear subject works best. It fills this box; you can drag it or resize it after.",headline:"Three to six words. This is what people read first.",body:"Date, place, price or a short line. Keep it to one or two lines.",tag:'A tiny label: brand, issue number or "New".'},oi=Object.fromEntries(En.map(e=>[e.id,e])),ri=Object.fromEntries(Ln.map(e=>[e.id,e]));function li(e=7){let t=e>>>0;return()=>(t=t*1664525+1013904223>>>0)/4294967296}const K=(e,t)=>{const n=parseInt(e.slice(1),16);return`rgba(${n>>16&255},${n>>8&255},${n&255},${t})`};function wr(e,t,n,a){const i=t.colors;if(t.type==="linear"){const r=e.createLinearGradient(0,0,0,a);i.forEach((s,o)=>r.addColorStop(o/Math.max(1,i.length-1),s)),e.fillStyle=r}else if(t.type==="radial"){const r=e.createRadialGradient(n/2,a*.45,0,n/2,a*.45,Math.hypot(n,a)*.6);r.addColorStop(0,i[0]),r.addColorStop(1,i[1]||i[0]),e.fillStyle=r}else e.fillStyle=i[0];e.fillRect(0,0,n,a),t.type==="mesh"&&[[.1,.12],[.92,.2],[.15,.85],[.85,.9],[.5,.5]].forEach(([s,o],l)=>{const c=i[(l+1)%i.length],f=Math.max(n,a)*.55,d=e.createRadialGradient(s*n,o*a,0,s*n,o*a,f);d.addColorStop(0,K(c,.9)),d.addColorStop(1,K(c,0)),e.fillStyle=d,e.fillRect(0,0,n,a)})}function kr(e,t,n,a){if(!a)return;const i=e.getImageData(0,0,t,n),r=i.data,s=li(11);for(let o=0;o<r.length;o+=4){const l=(s()-.5)*a*2;r[o]+=l,r[o+1]+=l,r[o+2]+=l}e.putImageData(i,0,0)}const ya={swissbar:(e,t,n,a,i,r,s)=>{e.fillStyle=i[2],e.fillRect(t-s*.09,0,s*.045,n)},bauhaus:(e,t,n,a,i,r,s)=>{e.fillStyle=i[2],e.beginPath(),e.arc(t*.86,n*.16,s*.2,0,7),e.fill(),e.fillStyle=i[3],e.fillRect(t*.04,n*.82,s*.22,s*.22),e.fillStyle=i[4],e.beginPath(),e.moveTo(t*.96,n*.98),e.lineTo(t*.7,n*.98),e.lineTo(t*.96,n*.7),e.fill()},memphis:(e,t,n,a,i,r,s)=>{for(let o=0;o<26;o++){const l=a()*t,c=a()*n,f=i[2+o%3],d=s*(.015+a()*.03);if(e.fillStyle=f,e.strokeStyle=f,e.lineWidth=s*.008,o%3===0)e.beginPath(),e.arc(l,c,d,0,7),e.fill();else if(o%3===1){e.beginPath();for(let p=0;p<5;p++)e.lineTo(l+p*d,c+(p%2?d:-d));e.stroke()}else e.save(),e.translate(l,c),e.rotate(a()*3),e.fillRect(-d,-d/3,d*2,d/1.5),e.restore()}},popdots:(e,t,n,a,i,r,s)=>{e.fillStyle=K(i[2],.35);const o=s*.035;for(let l=0;l<n;l+=o)for(let c=l/o%2?o/2:0;c<t;c+=o){const f=1-l/n;e.beginPath(),e.arc(c,l,o*.32*f,0,7),e.fill()}},dots:(e,t,n,a,i,r,s)=>{for(let o=0;o<900;o++)e.fillStyle=K(i[1+o%(i.length-1)],.25),e.beginPath(),e.arc(a()*t,a()*n,s*.004,0,7),e.fill()},deco:(e,t,n,a,i,r,s)=>{e.strokeStyle=i[1],e.lineWidth=s*.004,e.strokeRect(s*.04,s*.04,t-s*.08,n-s*.08),e.strokeRect(s*.06,s*.06,t-s*.12,n-s*.12);for(let o=0;o<13;o++){const l=Math.PI*(1+o/12);e.beginPath(),e.moveTo(t/2,s*.06),e.lineTo(t/2+Math.cos(l+Math.PI)*s*.18,s*.06-Math.sin(l+Math.PI)*s*.18),e.stroke()}},laurel:(e,t,n,a,i,r,s)=>{e.strokeStyle=i[2],e.fillStyle=i[2],e.lineWidth=s*.003,e.strokeRect(s*.05,s*.05,t-s*.1,n-s*.1);const o=t/2,l=n-s*.12,c=s*.08;for(const f of[-1,1])for(let d=0;d<7;d++){const p=Math.PI/2+f*(.3+d*.28);e.save(),e.translate(o+Math.cos(p)*c,l-Math.sin(p)*c*.6),e.rotate(-p+Math.PI/2),e.beginPath(),e.ellipse(0,0,s*.006,s*.016,0,0,7),e.fill(),e.restore()}},ornate:(e,t,n,a,i,r,s)=>{e.strokeStyle=i[1],e.lineWidth=s*.006,e.strokeRect(s*.05,s*.05,t-s*.1,n-s*.1),e.lineWidth=s*.003;for(const[o,l]of[[0,0],[t,0],[0,n],[t,n]])for(let c=1;c<5;c++)e.beginPath(),e.arc(o,l,s*.04*c,0,7),e.stroke()},filigree:(e,t,n,a,i,r,s)=>{e.strokeStyle=K(i[1],.8),e.lineWidth=s*.0025;for(const[o,l,c,f]of[[0,0,1,1],[t,0,-1,1],[0,n,1,-1],[t,n,-1,-1]]){e.save(),e.translate(o,l),e.scale(c,f);for(let d=0;d<6;d++)e.beginPath(),e.arc(s*.1,s*.1,s*(.02+d*.012),Math.PI,Math.PI*1.5+d*.2),e.stroke();e.beginPath(),e.moveTo(s*.04,s*.25),e.bezierCurveTo(s*.04,s*.04,s*.04,s*.04,s*.25,s*.04),e.stroke(),e.restore()}},leaves:(e,t,n,a,i,r,s)=>{for(let o=0;o<40;o++){const l=o%4,c=l%2?t-a()*s*.25:a()*s*.25,f=l>1?n-a()*s*.25:a()*s*.25;e.save(),e.translate(c,f),e.rotate(a()*6.3),e.fillStyle=K(o%3?i[3]:i[1],.75),e.beginPath(),e.ellipse(0,0,s*.012,s*.035,0,0,7),e.fill(),e.restore()}},faces:(e,t,n,a,i,r,s)=>{[[.88,.12,i[2]],[.1,.9,i[3]],[.9,.86,i[2]]].forEach(([o,l,c])=>{const f=s*.09;e.fillStyle=c,e.beginPath(),e.arc(o*t,l*n,f,0,7),e.fill(),e.fillStyle=i[1];for(const d of[-.3,.3])e.beginPath(),e.arc(o*t+d*f,l*n-.15*f,f*.1,0,7),e.fill();e.strokeStyle=i[1],e.lineWidth=f*.08,e.beginPath(),e.arc(o*t,l*n+.05*f,f*.35,.2,Math.PI-.2),e.stroke()})},pixels:(e,t,n,a,i,r,s)=>{const o=s*.025;for(let l=0;l<70;l++)e.fillStyle=i[1+l%(i.length-1)],e.globalAlpha=.25+a()*.5,e.fillRect(Math.floor(a()*t/o)*o,Math.floor(a()*n/o)*o,o,o);e.globalAlpha=1;for(let l=0;l<t;l+=o)e.fillStyle=i[4]||i[2],e.fillRect(l,n-o*(1+(l/o%3===0)),o,o*3)},sketch:(e,t,n,a,i,r,s)=>{e.strokeStyle=K(i[2],.15),e.lineWidth=1;const o=s*.04;for(let l=0;l<t;l+=o)e.beginPath(),e.moveTo(l,0),e.lineTo(l,n),e.stroke();for(let l=0;l<n;l+=o)e.beginPath(),e.moveTo(0,l),e.lineTo(t,l),e.stroke();e.strokeStyle=K(i[1],.4),e.lineWidth=s*.003;for(let l=0;l<6;l++){e.beginPath();const c=a()*t,f=a()*n;e.moveTo(c,f),e.quadraticCurveTo(c+s*.1,f-s*.05,c+s*.2,f+s*.02),e.stroke()}},woodband:(e,t,n,a,i,r,s)=>{const o=n*.9,l=n*.1;e.fillStyle=i[2],e.fillRect(0,o,t,l),e.strokeStyle=K("#000000",.08),e.lineWidth=s*.002;for(let c=0;c<8;c++)e.beginPath(),e.moveTo(0,o+(c+.5)*l/8),e.bezierCurveTo(t/3,o+a()*l,2*t/3,o+a()*l,t,o+(c+.5)*l/8),e.stroke()},mandala:(e,t,n,a,i,r,s)=>{e.strokeStyle=K(i[2],.25),e.lineWidth=s*.003;const o=t/2,l=n*.38;for(let c=1;c<8;c++){e.beginPath(),e.arc(o,l,s*.06*c,0,7),e.stroke();for(let f=0;f<6*c;f++){const d=f/(6*c)*6.283;e.beginPath(),e.arc(o+Math.cos(d)*s*.06*c,l+Math.sin(d)*s*.06*c,s*.012,0,7),e.stroke()}}},florals:(e,t,n,a,i,r,s)=>{for(let o=0;o<18;o++){const l=a()<.5?a()*t*.18:t-a()*t*.18,c=a()*n,f=s*(.02+a()*.03);e.fillStyle=K(o%2?i[2]:i[3],.55);for(let d=0;d<5;d++){const p=d/5*6.283;e.beginPath(),e.arc(l+Math.cos(p)*f,c+Math.sin(p)*f,f*.7,0,7),e.fill()}}},gingham:(e,t,n,a,i,r,s)=>{const o=s*.04,l=n*.9;e.fillStyle=K(i[2],.35);for(let c=0;c<t;c+=o*2)e.fillRect(c,l,o,n-l);for(let c=l;c<n;c+=o*2)e.fillRect(0,c,t,o)},damask:(e,t,n,a,i,r,s)=>{e.fillStyle=K(i[2],.25);const o=s*.14;for(let l=0;l<n+o;l+=o)for(let c=l/o%2*o/2;c<t+o;c+=o)e.beginPath(),e.ellipse(c,l,o*.18,o*.32,0,0,7),e.fill();e.strokeStyle=i[1],e.lineWidth=s*.012,e.strokeRect(s*.04,s*.04,t-s*.08,n-s*.08)},nouveau:(e,t,n,a,i,r,s)=>{e.strokeStyle=i[1],e.lineWidth=s*.006,e.beginPath(),e.moveTo(s*.06,n-s*.06),e.lineTo(s*.06,n*.3),e.quadraticCurveTo(s*.06,s*.06,t/2,s*.06),e.quadraticCurveTo(t-s*.06,s*.06,t-s*.06,n*.3),e.lineTo(t-s*.06,n-s*.06),e.stroke(),e.fillStyle=K(i[3],.6);for(let o=0;o<14;o++){const l=n*(.35+o*.045);for(const c of[s*.06,t-s*.06])e.beginPath(),e.ellipse(c,l,s*.012,s*.025,o%2?.6:-.6,0,7),e.fill()}},celestial:(e,t,n,a,i,r,s)=>{e.fillStyle=i[1],e.beginPath(),e.arc(t/2,s*.12,s*.05,0,7),e.fill(),e.strokeStyle=i[1],e.lineWidth=s*.003;for(let o=0;o<16;o++){const l=o/16*6.283;e.beginPath(),e.moveTo(t/2+Math.cos(l)*s*.065,s*.12+Math.sin(l)*s*.065),e.lineTo(t/2+Math.cos(l)*s*.1,s*.12+Math.sin(l)*s*.1),e.stroke()}e.beginPath(),e.arc(t*.12,n*.88,s*.05,0,7),e.fill(),e.fillStyle=i[0],e.beginPath(),e.arc(t*.12+s*.02,n*.88-s*.01,s*.045,0,7),e.fill(),e.fillStyle=i[3];for(let o=0;o<40;o++)e.beginPath(),e.arc(a()*t,a()*n,s*.003,0,7),e.fill()},kitsch:(e,t,n,a,i,r,s)=>{for(let o=0;o<60;o++)e.fillStyle=K(i[3],.7),e.beginPath(),e.ellipse(a()*t,a()*n,s*.018,s*.012,a()*3,0,7),e.fill();for(let o=0;o<10;o++)Rt(e,a()*t,a()*n,s*.03,i[0])},sparkles:(e,t,n,a,i,r,s)=>{for(let o=0;o<18;o++)Rt(e,a()*t,a()*n,s*(.01+a()*.025),"#ffffff")},hearts:(e,t,n,a,i,r,s)=>{for(let o=0;o<24;o++){const l=a()*t,c=a()*n,f=s*(.012+a()*.02);o%3?Sr(e,l,c,f,K(i[2+o%3],.8)):Rt(e,l,c,f,K(i[4]||i[2],.9))}},bows:(e,t,n,a,i,r,s)=>{for(const[o,l]of[[.12,.1],[.88,.1],[.5,.95]]){e.fillStyle=i[2];const c=s*.05;e.beginPath(),e.moveTo(o*t,l*n),e.lineTo(o*t-c,l*n-c*.6),e.lineTo(o*t-c,l*n+c*.6),e.fill(),e.beginPath(),e.moveTo(o*t,l*n),e.lineTo(o*t+c,l*n-c*.6),e.lineTo(o*t+c,l*n+c*.6),e.fill()}e.fillStyle="#ffffff";for(let o=0;o<30;o++){const l=o/30*6.283;e.beginPath(),e.arc(t/2+Math.cos(l)*t*.46,n/2+Math.sin(l)*n*.47,s*.008,0,7),e.fill()}},code:(e,t,n,a,i,r,s)=>{e.font=`${s*.022}px ${Qt("Consolas")}`,e.fillStyle=K(i[1],.35);for(let o=0;o<t;o+=s*.03){const l=Math.floor(a()*14);for(let c=0;c<l;c++)e.fillText(a()<.5?"0":"1",o,(c+a()*3)*s*.03)}},scanlines:(e,t,n,a,i,r,s)=>{e.fillStyle="rgba(255,255,255,0.04)";for(let o=0;o<n;o+=s*.008)e.fillRect(0,o,t,s*.003)},vaporgrid:(e,t,n,a,i,r,s)=>{const o=n*.62,l=e.createLinearGradient(0,o-s*.3,0,o);l.addColorStop(0,"#ffd319"),l.addColorStop(1,"#ff2e97"),e.fillStyle=l,e.beginPath(),e.arc(t/2,o,s*.26,Math.PI,0),e.fill(),e.fillStyle=i[0];for(let c=0;c<5;c++)e.fillRect(0,o-s*(.03+c*.045),t,s*.008*(5-c)*.6);e.fillStyle=i[0],e.fillRect(0,o,t,n-o),e.strokeStyle="#ff2e97",e.lineWidth=s*.003;for(let c=0;c<14;c++){const f=o+(n-o)*(c/14)**2;e.beginPath(),e.moveTo(0,f),e.lineTo(t,f),e.stroke()}for(let c=-12;c<=12;c++)e.beginPath(),e.moveTo(t/2+c*t*.02,o),e.lineTo(t/2+c*t*.15,n),e.stroke()},windows:(e,t,n,a,i,r,s)=>{for(const[o,l,c,f]of[[.06,.08,.34,.2],[.62,.74,.32,.18]])e.fillStyle="#c0c0c0",e.fillRect(o*t,l*n,c*t,f*n),e.fillStyle="#000080",e.fillRect(o*t,l*n,c*t,s*.03),e.strokeStyle="#ffffff",e.lineWidth=s*.003,e.strokeRect(o*t,l*n,c*t,f*n)},bento:(e,t,n,a,i,r,s)=>{for(const o of r)e.fillStyle=i[3]||"#ffffff",e.beginPath(),e.roundRect(o.x*t-s*.012,o.y*n-s*.012,o.w*t+s*.024,o.h*n+s*.024,s*.03),e.fill()},neocards:(e,t,n,a,i,r,s)=>{for(const o of r.filter(l=>l.kind!=="tag")){const l=o.x*t+s*.015,c=o.y*n+s*.015,f=o.w*t-s*.03,d=o.h*n-s*.03;e.fillStyle=i[1],e.fillRect(l+s*.015,c+s*.015,f,d),e.fillStyle=o.kind==="photo"?i[3]:"#ffffff",e.fillRect(l,c,f,d),e.strokeStyle=i[1],e.lineWidth=s*.006,e.strokeRect(l,c,f,d)}},glasscard:(e,t,n,a,i,r,s)=>{const o=r.filter(p=>p.kind!=="photo");if(!o.length)return;const l=Math.min(...o.map(p=>p.x)),c=Math.min(...o.map(p=>p.y)),f=Math.max(...o.map(p=>p.x+p.w)),d=Math.max(...o.map(p=>p.y+p.h));e.fillStyle="rgba(255,255,255,0.18)",e.strokeStyle="rgba(255,255,255,0.5)",e.lineWidth=s*.003,e.beginPath(),e.roundRect(l*t-s*.03,c*n-s*.03,(f-l)*t+s*.06,(d-c)*n+s*.06,s*.04),e.fill(),e.stroke()},spray:(e,t,n,a,i,r,s)=>{for(let o=0;o<5;o++){const l=a()*t,c=a()*n,f=s*(.12+a()*.15),d=i[1+o%3],p=e.createRadialGradient(l,c,0,l,c,f);p.addColorStop(0,K(d,.5)),p.addColorStop(1,K(d,0)),e.fillStyle=p,e.fillRect(0,0,t,n),e.fillStyle=K(d,.5);for(let g=0;g<4;g++)e.fillRect(l+(a()-.5)*f,c,s*.006,f*(.5+a()))}},arches:(e,t,n,a,i,r,s)=>{e.strokeStyle=K(i[1],.6),e.lineWidth=s*.006;const o=t*.7,l=(t-o)/2,c=n*.06;e.beginPath(),e.moveTo(l,n*.95),e.lineTo(l,c+o*.5),e.quadraticCurveTo(l,c,t/2,c),e.quadraticCurveTo(l+o,c,l+o,c+o*.5),e.lineTo(l+o,n*.95),e.stroke()},tape:(e,t,n,a,i,r,s)=>{for(const o of r.filter(l=>l.kind==="photo"))for(const[l,c]of[[.1,-.5],[.9,.5]])e.save(),e.translate((o.x+o.w*l)*t,o.y*n),e.rotate(c),e.fillStyle="rgba(246,239,226,0.75)",e.fillRect(-s*.06,-s*.018,s*.12,s*.036),e.restore()},gears:(e,t,n,a,i,r,s)=>{for(const[o,l,c]of[[.08,.1,.1],[.92,.88,.14],[.9,.08,.06]]){e.save(),e.translate(o*t,l*n),e.fillStyle=K(i[1],.5);for(let f=0;f<12;f++)e.rotate(Math.PI/6),e.fillRect(-s*c*.12,-s*c*1.15,s*c*.24,s*c*.3);e.beginPath(),e.arc(0,0,s*c,0,7),e.fill(),e.fillStyle=i[0],e.beginPath(),e.arc(0,0,s*c*.4,0,7),e.fill(),e.restore()}},surreal:(e,t,n,a,i,r,s)=>{for(const[o,l,c]of[[.82,.14,.08],[.15,.3,.04],[.7,.4,.025]]){const f=e.createRadialGradient(o*t-c*s*.3,l*n-c*s*.3,0,o*t,l*n,c*s);f.addColorStop(0,"#ffffff"),f.addColorStop(1,i[2]),e.fillStyle=f,e.beginPath(),e.arc(o*t,l*n,c*s,0,7),e.fill()}},gridlines:(e,t,n,a,i,r,s)=>{e.strokeStyle=K(i[1],.12),e.lineWidth=1;const o=s*.05;for(let l=0;l<t;l+=o)e.beginPath(),e.moveTo(l,0),e.lineTo(l,n),e.stroke();for(let l=0;l<n;l+=o)e.beginPath(),e.moveTo(0,l),e.lineTo(t,l),e.stroke();e.fillStyle=i[2],e.fillRect(t-s*.08,n-s*.08,s*.04,s*.04)},boomerang:(e,t,n,a,i,r,s)=>{for(let o=0;o<8;o++)e.save(),e.translate(a()*t,a()*n),e.rotate(a()*6),e.fillStyle=K(i[2+o%3],.8),e.beginPath(),e.moveTo(0,0),e.quadraticCurveTo(s*.05,-s*.06,s*.1,0),e.quadraticCurveTo(s*.05,-s*.03,0,0),e.fill(),e.restore();for(let o=0;o<6;o++)Rt(e,a()*t,a()*n,s*.025,i[1])},bubbles:(e,t,n,a,i,r,s)=>{for(let o=0;o<16;o++){const l=a()*t,c=a()*n,f=s*(.02+a()*.06),d=e.createRadialGradient(l-f*.4,c-f*.4,0,l,c,f);d.addColorStop(0,"rgba(255,255,255,0.9)"),d.addColorStop(.5,"rgba(255,255,255,0.15)"),d.addColorStop(1,"rgba(120,210,255,0.35)"),e.fillStyle=d,e.beginPath(),e.arc(l,c,f,0,7),e.fill()}},sun:(e,t,n,a,i,r,s)=>{e.fillStyle=K(i[2],.85),e.beginPath(),e.arc(t*.78,n*.2,s*.11,0,7),e.fill()},desert:(e,t,n,a,i,r,s)=>{e.fillStyle=i[4],e.beginPath(),e.arc(t*.75,n*.94,s*.16,Math.PI,0),e.fill(),e.fillStyle=i[2],e.fillRect(t*.05,n*.86,t*.22,n*.14),e.fillRect(t*.08,n*.8,t*.14,n*.06),e.fillStyle=i[1],e.fillRect(0,n*.94,t,n*.06)},stripes:(e,t,n,a,i,r,s)=>{e.fillStyle=i[1];const o=s*.03;for(let f=n*.9;f<n;f+=o*2)e.fillRect(0,f,t,o);e.strokeStyle=i[2],e.lineWidth=s*.008;const l=t-s*.1,c=s*.1;e.beginPath(),e.moveTo(l,c-s*.05),e.lineTo(l,c+s*.05),e.arc(l,c+s*0,s*.05,Math.PI*.15,Math.PI*.85),e.stroke()},aurora:(e,t,n,a,i,r,s)=>{for(let o=0;o<3;o++)e.strokeStyle=K(i[1+o],.35),e.lineWidth=s*.12,e.beginPath(),e.moveTo(-t*.1,n*(.2+o*.15)),e.bezierCurveTo(t*.3,n*(.05+o*.2),t*.6,n*(.45+o*.1),t*1.1,n*(.15+o*.12)),e.stroke()}};function Rt(e,t,n,a,i){e.fillStyle=i,e.beginPath();for(let r=0;r<8;r++){const s=r/8*6.283,o=r%2?a*.25:a;e.lineTo(t+Math.cos(s)*o,n+Math.sin(s)*o)}e.fill()}function Sr(e,t,n,a,i){e.fillStyle=i,e.beginPath(),e.moveTo(t,n+a*.6),e.bezierCurveTo(t-a*1.2,n-a*.2,t-a*.5,n-a,t,n-a*.35),e.bezierCurveTo(t+a*.5,n-a,t+a*1.2,n-a*.2,t,n+a*.6),e.fill()}function ci(e,t,n,a,i=[]){const r=t.bg;wr(e,r,n,a),r.decor&&ya[r.decor]&&ya[r.decor](e,n,a,li(5),[r.colors[0],...t.palette.slice(1)],i,Math.min(n,a)),(r.type==="paper"||r.noise)&&kr(e,n,a,r.noise||12)}function di(e,t,n,a,i=new OffscreenCanvas(8,8).getContext("2d")){const r=String(e).split(`
`).map(c=>t.upper?c.toUpperCase():c);i.font=`${t.weight} 100px ${Qt(t.font)}`,i.letterSpacing=`${t.spacing||0}px`;const s=Math.max(...r.map(c=>i.measureText(c).width),1),o=t.lineHeight||1,l=Math.min(n*.96/s,a/((r.length-1)*o+1)/1);return{px:Math.max(6,100*l),lines:r,width:s*l}}function Pr(e,t,n,a,i,r){const s=a.w*i,o=a.h*r,{px:l,lines:c}=di(t,n,s,o,e);e.font=`${n.weight} ${l}px ${Qt(n.font)}`,e.letterSpacing=`${(n.spacing||0)*l/100}px`,e.fillStyle=n.color,e.textBaseline="alphabetic";const f=l*(n.lineHeight||1),d=f*(c.length-1)+l,p=a.y*r+(o-d)/2+l*.8;c.forEach((g,b)=>{const m=e.measureText(g).width,v=n.align==="left"?a.x*i:n.align==="right"?(a.x+a.w)*i-m:a.x*i+(s-m)/2;e.fillText(g,v,p+b*f)}),e.letterSpacing="0px"}function Mr(e,t,n,a,i,r){e.save(),e.beginPath(),e.rect(t,n,a,i),e.clip();const s=e.createLinearGradient(0,n,0,n+i);s.addColorStop(0,["#8fb8de","#e7b98f","#9aa7c9"][r%3]),s.addColorStop(1,"#f3dcc2"),e.fillStyle=s,e.fillRect(t,n,a,i),e.fillStyle="#fff3d6",e.beginPath(),e.arc(t+a*.7,n+i*.35,Math.min(a,i)*.12,0,7),e.fill(),e.fillStyle="#6b7a8a",e.beginPath(),e.moveTo(t,n+i*.75),e.lineTo(t+a*.35,n+i*.45),e.lineTo(t+a*.65,n+i*.8),e.lineTo(t,n+i),e.fill(),e.fillStyle="#3e4c59",e.beginPath(),e.moveTo(t+a*.3,n+i),e.lineTo(t+a*.7,n+i*.55),e.lineTo(t+a*1.05,n+i*.9),e.lineTo(t+a,n+i),e.fill(),e.restore()}function xa(e,t,n,a,i){const r=e.getContext("2d");e.width=a,e.height=i,ci(r,t,a,i,n),n.forEach((s,o)=>{if(s.kind==="photo"){const l=t.layout==="bento"||t.id==="glass"?Math.min(a,i)*.03:0;r.save(),r.beginPath(),r.roundRect(s.x*a,s.y*i,s.w*a,s.h*i,l),r.clip(),Mr(r,s.x*a,s.y*i,s.w*a,s.h*i,o),r.restore()}});for(const s of n){if(s.kind==="photo")continue;const o=s.kind==="headline"?t.head:{...t.body,lineHeight:1.2},l=s.kind==="headline"?s:{...s,h:s.h*.6,y:s.y+s.h*.2};Pr(r,s.sample,o,l,a,i)}}const _=(e,t,n)=>{const a=document.createElement(e);return t&&(a.className=t),n!=null&&(a.innerHTML=n),a},he=e=>String(e).replace(/[&<>"]/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[t]);let ce=null;const ae={format:null,style:null,mood:"all",q:""};function zr({onCreate:e,onPhoto:t,startAt:n="format"}){yt(),ce=_("div","wiz"),ce.setAttribute("role","dialog"),ce.setAttribute("aria-modal","true"),ce.setAttribute("aria-label","Start a design"),document.body.append(ce);const a=c=>{c.key==="Escape"&&yt()};window.addEventListener("keydown",a),ce.addEventListener("remove",()=>window.removeEventListener("keydown",a)),ce._off=()=>window.removeEventListener("keydown",a);const i=()=>{ce.innerHTML="",ce.append(l(1));const c=_("div","wiz-body");c.append(_("h2","wiz-title","What are you making?"),_("p","wiz-sub","Pick a size. You can change everything later."));const f=_("div","wiz-formats");for(const g of Ln){const b=_("button","wiz-format"+(ae.format?.id===g.id?" on":"")),m=64/Math.max(g.w,g.h),v=_("i");v.style.width=`${Math.round(g.w*m)}px`,v.style.height=`${Math.round(g.h*m)}px`;const x=_("span","shape");x.append(v),b.append(x,_("b","",he(g.name)),_("small","",`${g.w} × ${g.h} · ${he(g.hint)}`)),b.onclick=()=>{ae.format=g,r()},f.append(b)}c.append(f);const d=_("div","wiz-alt"),p=_("button","btn ghost","I just want to edit a photo");p.onclick=()=>{yt(),t?.()},d.append(p),c.append(d),ce.append(c)},r=()=>{const c=ae.format||Ln[0];ae.format=c,ce.innerHTML="",ce.append(l(2));const f=_("div","wiz-styles"),d=_("div","wiz-body");d.append(_("h2","wiz-title","Pick a style"),_("p","wiz-sub",`How should your ${he(c.name.toLowerCase())} feel? Every example below is shown at your size.`));const p=_("div","wiz-filter"),g=_("input");g.type="search",g.placeholder="Search styles, e.g. wedding, gaming, cafe",g.value=ae.q,g.setAttribute("aria-label","Search styles");const b=_("div","chips");for(const[z,L]of br){const S=_("button","chip"+(ae.mood===z?" on":""),he(L));S.setAttribute("aria-pressed",String(ae.mood===z)),S.onclick=()=>{ae.mood=z,b.querySelectorAll(".chip").forEach(w=>{w.classList.toggle("on",w===S),w.setAttribute("aria-pressed",String(w===S))}),P()},b.append(S)}p.append(g,b),d.append(p);const m=_("div","wiz-grid"),v=new Map,x=new IntersectionObserver(z=>{for(const L of z){if(!L.isIntersecting||L.target._drawn)continue;L.target._drawn=!0;const S=L.target._style,w=300/Math.max(c.w,c.h);xa(L.target.querySelector("canvas"),S,Zt(S,c.w,c.h),Math.round(c.w*w),Math.round(c.h*w))}},{root:d,rootMargin:"300px"});for(const z of En){const L=_("button","wiz-card");L._style=z;const S=_("span","art");S.append(_("canvas")),S.style.aspectRatio=`${c.w} / ${c.h}`,L.append(S,_("b","",he(z.name)),_("small","",he(z.good))),L.onclick=()=>k(z),L.ondblclick=()=>s(z),m.append(L),v.set(z.id,L),x.observe(L)}d.append(m);const h=_("p","wiz-sub none",'No style matches. Try another word or pick "All".');d.append(h);const M=_("aside","wiz-detail"),k=z=>{ae.style=z,v.forEach((R,D)=>R.classList.toggle("on",D===z.id)),M.innerHTML="";const L=_("canvas","big"),S=640/Math.max(c.w,c.h);xa(L,z,Zt(z,c.w,c.h),Math.round(c.w*S),Math.round(c.h*S));const w=_("div","sw");for(const R of z.palette){const D=_("i");D.style.background=R,D.title=R,w.append(D)}const C=z.fx.length?z.fx.map(R=>he(R.label)).join(" · "):"None needed, it is clean as it is";M.append(L,_("h3","",he(z.name)),_("p","about",he(z.about)),o("Good for",he(z.good)),o("Colours",""),w,o("Type",`${he(z.head.font)} for headlines, ${he(z.body.font)} for details`),o("Background",he(z.bgTip)),o("Finishing touches",C));const T=_("button","btn primary big","Use this style");T.onclick=()=>s(z),M.append(T),T.focus({preventScroll:!0})},P=()=>{const z=ae.q.trim().toLowerCase();let L=0;for(const S of En){const w=`${S.name} ${S.about} ${S.good} ${S.moods.join(" ")}`.toLowerCase(),C=(ae.mood==="all"||S.moods.includes(ae.mood))&&(!z||z.split(/\s+/).every(T=>w.includes(T)));v.get(S.id).hidden=!C,C&&L++}h.hidden=L>0};g.oninput=()=>{ae.q=g.value,P()},P(),M.append(_("p","wiz-sub","Click a style to see it bigger and read what it is good for.")),f.append(d,M),ce.append(f),ae.style&&v.has(ae.style.id)&&(k(ae.style),v.get(ae.style.id).scrollIntoView({block:"center"}))},s=c=>{yt(),e(ae.format,c)},o=(c,f)=>{const d=_("div","kv");return d.append(_("b","",c),_("span","",f)),d};function l(c){const f=_("div","wiz-head"),d=_("ol","wiz-steps");[["1","What are you making"],["2","Pick a style"],["3","Add your photos & words"]].forEach(([g,b],m)=>{const v=_("li",m+1===c?"on":m+1<c?"done":"",`<span>${g}</span>${b}`);m+1<c&&(v.style.cursor="pointer",v.onclick=i),d.append(v)});const p=_("button","icon-btn",pe("close"));return p.setAttribute("aria-label","Close"),p.title="Close (Esc)",p.onclick=yt,f.append(_("b","wiz-brand","Start a design"),d,p),f}n==="style"&&ae.format?r():i()}const va=e=>{ae.format=e};function yt(){ce&&(ce._off?.(),ce.remove(),ce=null)}const ie=(e,t,n)=>{const a=document.createElement(e);return t&&(a.className=t),n!=null&&(a.innerHTML=n),a},be=e=>String(e).replace(/[&<>"]/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[t]),Cr={photo:"image",headline:"text",body:"text",tag:"text"};let xe,me,Ce,In=null,fi=null;const An=()=>y.design&&oi[y.design.styleId]&&y.image?y.design:null,_e=()=>oi[y.design.styleId],sn=()=>Zt(_e(),y.image.w,y.image.h),ui=e=>y.stack.some(t=>t.zone===e.id&&t.enabled);function Tr(e,{changeStyle:t}){fi=t,xe=ie("div","guides"),xe.setAttribute("aria-hidden","false"),me=ie("div","guide-card"),Ce=ie("input"),Ce.type="file",Ce.accept="image/png,image/jpeg,image/webp",Ce.hidden=!0,Ce.onchange=async()=>{const a=Ce.files[0];Ce.value="",a&&In&&await pi(In,a)},e.append(xe,me,Ce);let n=0;window.addEventListener("dragenter",a=>{An()&&a.dataTransfer?.types.includes("Files")&&(n++,xe.classList.add("dropping"))}),window.addEventListener("dragleave",()=>{--n<=0&&(n=0,xe.classList.remove("dropping"))}),window.addEventListener("drop",()=>{n=0,xe.classList.remove("dropping")});for(const a of["zoom","view","image","structure","design"])W(a,st);window.addEventListener("resize",st),window.addEventListener("keydown",a=>{a.key.toLowerCase()!=="g"||a.ctrlKey||a.metaKey||a.altKey||a.target.closest?.("input, textarea, select")||An()&&(y.design.show=!y.design.show,st())}),st()}function Er(e,t){const n=y.image.w,a=y.image.h,i=y.zoom;Object.assign(e.style,{left:`${y.tx+t.x*n*i}px`,top:`${y.ty+t.y*a*i}px`,width:`${t.w*n*i}px`,height:`${t.h*a*i}px`})}function st(){const e=An();if(xe.hidden=!e||!e.show||y.before,me.hidden=!e,me.classList.toggle("folded",!!e?.collapsed),!e||(Lr(e),xe.hidden))return;xe.innerHTML="";const t=sn(),n=(a,i)=>a.x>=i.x-.001&&a.y>=i.y-.001&&a.x+a.w<=i.x+i.w+.001&&a.y+a.h<=i.y+i.h+.001;for(const a of t){const i=ui(a),r=a.kind==="photo"&&t.some(l=>l!==a&&n(l,a)),s=ie("div",`zone k-${a.kind}${i?" done":""}${r?" backdrop":""}`);Er(s,a);const o=ie("span","zchip",`${pe(Cr[a.kind]||"plus",13)}${be(a.label)}${i?" ✓":""}`);if(s.append(o),!i){const l=ie("div","zin"),c=ie("button","btn primary",`${pe("plus",15)}${be(a.action)}`);c.onclick=f=>{f.stopPropagation(),a.kind==="photo"?Ir(a):gi(a)},l.append(c),r?c.title=a.tip:a.w*y.image.w*y.zoom>170&&a.h*y.image.h*y.zoom>90&&l.append(ie("small","",be(a.tip))),s.append(l)}s.addEventListener("dragover",l=>{a.kind==="photo"&&(l.preventDefault(),l.stopPropagation(),s.classList.add("over"))}),s.addEventListener("dragleave",()=>s.classList.remove("over")),s.addEventListener("drop",l=>{if(a.kind!=="photo")return;l.preventDefault(),l.stopPropagation(),s.classList.remove("over"),xe.classList.remove("dropping");const c=[...l.dataTransfer.files].find(f=>/^image\//.test(f.type));c&&pi(a,c)}),xe.append(s)}}function Lr(e){const t=_e(),n=ri[e.formatId],a=!e.collapsed;me.innerHTML="";const i=ie("div","gc-head"),r=ie("button","gc-title",`<small>${be(n?.name||"Design")} · style</small><b>${be(t.name)}</b>`);r.title=a?"Hide the style guide":"Show the style guide",r.setAttribute("aria-expanded",String(a)),r.onclick=()=>{e.collapsed=!e.collapsed,st()};const s=ie("button","icon-btn"+(e.show?" on":""),pe(e.show?"eye":"eyeOff",16));if(s.title=`${e.show?"Hide":"Show"} layout guides (G). They are never exported.`,s.setAttribute("aria-label",s.title),s.setAttribute("aria-pressed",String(e.show)),s.onclick=()=>{e.show=!e.show,st()},i.append(r,s),me.append(i),!a)return;const o=sn().filter(d=>!ui(d));me.append(ie("p","gc-next",o.length?`<b>Next:</b> ${be(o[0].action.toLowerCase())}. ${be(o[0].tip)}`:"<b>Layout done.</b> Click any text to change the words on the right. Try a finishing touch below, then Export."));const l=d=>{me.append(ie("h4","",d))};l("Colours");const c=ie("div","gc-sw");for(const d of t.palette){const p=ie("button");p.style.background=d,p.title=`${d}: click to copy`,p.setAttribute("aria-label",`Copy colour ${d}`),p.onclick=async()=>{try{await navigator.clipboard.writeText(d),$(`Copied ${d}`)}catch{$(d)}},c.append(p)}if(me.append(c),l("Fonts"),me.append(ie("p","",`Headline: <b>${be(t.head.font)}</b>${t.head.upper?", capitals":""}<br>Details: <b>${be(t.body.font)}</b>`)),l("Background"),me.append(ie("p","",be(t.bgTip))),t.fx.length){l("Finishing touches");const d=ie("div","gc-fx");for(const p of t.fx){if(!Z[p.type])continue;const g=ie("button","btn",`${pe("plus",14)}${be(p.label)}`);g.title=p.on==="photo"?"Applied to your photos only":"Applied to the whole design",g.onclick=()=>Ar(p),d.append(g)}me.append(d)}const f=ie("button","btn ghost","Try another style");f.title="Pick a different style. Your photos and words are kept and restyled where possible",f.onclick=()=>fi?.(),me.append(f)}function Ir(e){In=e,Ce.click()}async function pi(e,t){try{const n=await Rn(await Dn(t)),a=y.image.w,i=y.image.h,r=["bento","rebus"].includes(_e().id)||_e().layout==="bento"?6:_e().id==="glass"?8:0;Fn([{asset:n.id,x:e.x+e.w/2,y:e.y+e.h/2,size:e.w*100,frame:e.h*i/(e.w*a),corner:r}]);const s=y.stack.pop();s.zone=e.id;const o=y.stack.findIndex(l=>Z[l.type]?.text);y.stack.splice(o<0?y.stack.length:o,0,s),y.selectedId=s.id,V.commit(),G("structure"),$("Photo placed. Drag to move it, drag a corner to resize.")}catch(n){console.error(n),$("Could not open "+t.name,!0)}}const hi=(e,t)=>e.kind==="headline"?t.head:e.kind==="tag"?{...t.body,color:t.palette[2]||t.body.color}:t.body;function mi(e,t,n){const a=y.image.w,i=y.image.h,r=e.kind==="headline"?e.h*i:e.h*i*.62,s=di(t,n,e.w*a,r),o=jn()?.ref||Math.min(1200,Math.max(a,i)),l=Math.max(20,Math.min(900,s.px*o/Math.max(a,i))),c=n.align==="left",f=n.align==="right",d=c?e.x*a+s.width/2:f?(e.x+e.w)*a-s.width/2:(e.x+e.w/2)*a;return{size:l,x:d/a,spacing:(n.spacing||0)*l/100}}function gi(e,t=e.sample,n=!1){const a=_e(),i=e.kind==="headline",r=hi(e,a),{size:s,x:o,spacing:l}=mi(e,t,r),c=i&&a.headFx&&Z[a.headFx]?a.headFx:"tx-plain",f=[300,400,600,700,900].reduce((g,b)=>Math.abs(b-r.weight)<Math.abs(g-r.weight)?b:g),d={text:t,font:r.font,weight:f,uppercase:!!r.upper,spacing:l,lineHeight:r.lineHeight||1,align:r.align||"center",x:o,y:e.y+e.h/2,size:s,...c==="tx-plain"?{fill:r.color,amount:i&&a.headShadow||0}:{},...i?a.headStyle||{}:{}};Ie(c,d,{zone:e.id});const p=y.stack.find(g=>g.id===y.selectedId);p&&(p.fit={text:t,size:s}),!n&&($("Added. Type your own words in the Text box on the right."),setTimeout(()=>document.querySelector("#controls textarea, #controls input[type=text]")?.focus(),50))}function Ar(e){if(e.on==="photo"){const t=y.stack.filter(n=>n.type==="image"&&n.enabled);if(!t.length)return $("Add a photo first, then this styles it.",!0);for(const n of t)Ie(e.type,e.params||{}),Vt(y.selectedId,n.id)}else Ie(e.type,e.params||{});V.commit(),G("structure"),$(`${e.label} added. Fine-tune it on the right.`)}function Or(){const e=sn(),t=y.image.w,n=y.image.h,a=y.stack.filter(i=>i.zone&&Z[i.type]?.text).map(i=>({zone:i.zone,text:i.params.text}));y.stack.splice(0,y.stack.length,...y.stack.filter(i=>!(i.zone&&Z[i.type]?.text)));for(const i of y.stack.filter(r=>r.zone&&r.type==="image")){const r=e.find(s=>s.id===i.zone)||e.find(s=>s.kind==="photo");r&&Object.assign(i.params,{x:r.x+r.w/2,y:r.y+r.h/2,size:r.w*100,frame:r.h*n/(r.w*t)})}for(const i of a){const r=e.find(s=>s.id===i.zone);r&&gi(r,i.text,!0)}y.selectedId=null,V.commit(),G("structure")}W("params",()=>{const e=y.stack.find(i=>i.id===y.selectedId);if(!e?.zone||!e.fit||!y.design||e.params.text===e.fit.text)return;if(Math.abs(e.params.size-e.fit.size)>.01){e.fit=null;return}const t=sn().find(i=>i.id===e.zone);if(!t||!e.params.text.trim())return;const n=hi(t,_e()),a=mi(t,e.params.text,n);Object.assign(e.params,a),e.fit={text:e.params.text,size:a.size},queueMicrotask(()=>G("params"))});const wa=[["image/png","PNG","png"],["image/jpeg","JPEG","jpg"],["image/webp","WebP","webp"]];function Dr(e,t){const n=URL.createObjectURL(e),a=document.createElement("a");a.href=n,a.download=t,document.body.appendChild(a),a.click(),a.remove(),setTimeout(()=>URL.revokeObjectURL(n),1e4)}function Rr(e,t,n){if(!y.image)return n("Load an image first.",!0);const a=document.createElement("div");a.className="dlg",a.innerHTML=`
    <h3>Export image</h3>
    <div class="f"><span>Format</span><select id="x-fmt">${wa.map(c=>`<option value="${c[0]}">${c[1]}</option>`).join("")}</select></div>
    <div class="f" id="x-qrow"><span>Quality</span><div style="display:flex;gap:8px;align-items:center"><input id="x-q" type="range" min="0.3" max="1" step="0.01" value="0.92" /><span id="x-qv" style="width:38px;font-variant-numeric:tabular-nums">92%</span></div></div>
    <div class="info">Output ${y.image.w} × ${y.image.h}px (original resolution)
Effects re-render from the untouched original.</div>
    <div id="x-status" style="color:var(--dim);min-height:16px"></div>
    <div class="btns"><button class="btn" id="x-cancel">Close</button><button class="btn primary" id="x-go">Export</button></div>`,e.innerHTML="",e.append(a),e.hidden=!1;const i=c=>a.querySelector("#"+c),r=i("x-fmt"),s=i("x-q"),o=()=>{i("x-qrow").style.display=r.value==="image/png"?"none":"grid",i("x-qv").textContent=Math.round(s.value*100)+"%"};r.onchange=o,s.oninput=o,o();const l=()=>{e.hidden=!0,e.innerHTML=""};i("x-cancel").onclick=l,e.onclick=c=>{c.target===e&&l()},i("x-go").onclick=async()=>{i("x-go").disabled=!0;try{const c=performance.now(),{blob:f,w:d,h:p,note:g}=await t.exportImage({format:r.value,quality:+s.value,onProgress:m=>i("x-status").textContent=m}),b=wa.find(m=>m[0]===r.value)[2];Dr(f,`${y.image.name}-pixellab.${b}`),i("x-status").textContent=`Done: ${d}×${p}px, ${(f.size/1024).toFixed(0)} KB in ${((performance.now()-c)/1e3).toFixed(1)}s. ${g||""}`,window.__lastExport={w:d,h:p,size:f.size,type:f.type}}catch(c){console.error(c),i("x-status").textContent="Export failed: "+(c?.message||c)}finally{i("x-go").disabled=!1}}}const J=e=>document.getElementById(e);let Un=null;const ka=()=>Un?.original||null,jn=()=>Un;let Sa=0;function $(e,t=!1){const n=J("toast");n.textContent=e,n.className="toast"+(t?" err":""),n.hidden=!1,clearTimeout(Sa),Sa=setTimeout(()=>n.hidden=!0,t?6e3:2600)}async function Gr(){const e=new URLSearchParams(location.search).get("engine")==="canvas";await ss(),await hs(),await go(),y.engine.cpu=Fe.label;let t,n="";if(e)n="Canvas fallback forced with ?engine=canvas";else{const h=await Gn.create();h.ok?t=h.engine:n=h.reason}t||(t=new Es,console.warn("WebGPU unavailable, using Canvas 2D fallback:",n),$("WebGPU unavailable — using the Canvas 2D fallback with a reduced effect set.",!0)),y.engine.kind=t.kind,y.engine.label=t.kind==="webgpu"?t.description:"Canvas 2D fallback (no WebGPU)",y.engine.problems=t.shaderProblems||[],y.engine.reason=n,t.shaderProblems?.length&&$("Some shaders failed to compile — see the engine badge tooltip.",!0);const a=J("preview"),i=new To(t,a);Un=i;const r=()=>t,s=()=>i;Oo();const o=mr({viewport:J("viewport"),stage:J("stage"),canvas:a,empty:J("empty"),dropHint:J("drop-hint"),hud:J("hud")},h=>c(h));ir(J("viewport")),gr(J("viewport")),Vo(J("viewport"),{onCanvasCrop:async({x0:h,y0:M,w2:k,h2:P})=>{const{w:z,h:L,name:S,type:w}=y.image,C=i.ref,T=Math.min(Nt,Math.max(k,P)),R=await createImageBitmap(i.original,h,M,k,P,{premultiplyAlpha:"none"});Jo(y.stack,z,L,{x0:h,y0:M,w2:k,h2:P},C,T),await l({bitmap:R,name:S,w:k,h:P,type:w}),G("structure"),o.fit?.(),$(`Canvas cropped to ${k} × ${P} px. Undo cannot bring the cut part back.`)}}),J("btn-crop").onclick=()=>Tn(y.stack.find(h=>h.id===y.selectedId)),window.addEventListener("keydown",h=>{h.key.toLowerCase()!=="c"||h.ctrlKey||h.metaKey||h.altKey||h.repeat||!y.image||h.target.closest?.("input, select, textarea")||!J("modal").hidden||document.querySelector(".wiz")||(h.preventDefault(),Tn(y.stack.find(M=>M.id===y.selectedId)))}),jo({search:J("search"),rail:J("groups"),library:J("library")},s,r,$),pr(J("controls")),hr(J("stack"),r);async function l(h,M=null){y.design=M,await i.setImage(h),V.clear(),ws(y.stack)}async function c(h,{replace:M=!1}={}){const k=h.filter(w=>yn.test(w.name));for(const w of k)try{$("Added font: "+await La(w))}catch(C){$(C.message,!0)}if(k.length&&k.length===h.length)return;const P=h.filter(w=>/^image\//.test(w.type)||/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(w.name));if(!P.length)return $("Please choose a JPG, PNG or WebP image.",!0);P.length>1&&$(`Loading ${P.length} images…`);const z=[],L=[];for(const w of P)try{z.push(await Dn(w))}catch(C){console.error(C),L.push(w.name)}const S=L.length?`Could not open ${L.join(", ")}`:"";if(!z.length)return $(S,!0);try{const w=M||!y.image?z.shift():null;if(w&&await l(w),z.length){const T=[];for(const D of z)T.push(await Rn(D));const R=y.stack.filter(D=>D.type==="image").map(D=>D.params);Fn(Ps(T,y.image.w,y.image.h,R))}const C=z.length?`${w?`Opened ${w.name}, then added`:"Added"} ${z.length===1?z[0].name:z.length+" images"}. Drag to move.`:`Opened ${w.name}`;$(S||C,!!S)}catch(w){console.error(w),$("Could not open image: "+(w?.message||w),!0)}}const f=h=>new File([h],/^image\.\w+$/i.test(h.name||"image.png")?"Pasted image.png":h.name,{type:h.type});window.addEventListener("paste",h=>{if(!J("modal").hidden)return;const M=[...h.clipboardData?.files||[]].filter(k=>/^image\//.test(k.type));M.length?(h.preventDefault(),c(M.map(f))):h.target.closest?.("input, textarea")||$("There is no picture on the clipboard.",!0)});async function d(){try{const h=[];for(const M of await navigator.clipboard.read()){const k=M.types.find(P=>P.startsWith("image/"));k&&h.push(new File([await M.getType(k)],"Pasted image.png",{type:k}))}if(!h.length)return $("There is no picture on the clipboard.",!0);await c(h)}catch(h){console.warn(h),$("The browser blocked clipboard access. Press Ctrl+V instead.",!0)}}async function p(){if(!y.image)return $("Open an image first.",!0);try{$("Copying…");const h=i.exportImage({format:"image/png"});h.catch(()=>{}),await navigator.clipboard.write([new ClipboardItem({"image/png":h.then(P=>P.blob)})]);const{w:M,h:k}=await h;$(`Copied ${M} × ${k} image`)}catch(h){console.error(h),$("Could not copy: "+(h?.message||h),!0)}}const g=async()=>l(await Kn()),b=async(h=1600,M=1e3,k="transparent")=>{y.design=null,await i.setImage(await xs(h,M,k)),$(k==="transparent"?`Transparent canvas ${h}×${M}`:`Canvas ${h}×${M}`)};Na(()=>b());async function m(h,M,k=!1){const P=k&&!!y.design&&y.design.formatId===h.id,z=new OffscreenCanvas(h.w,h.h);ci(z.getContext("2d"),M,h.w,h.h,Zt(M,h.w,h.h));const L=await createImageBitmap(z,{premultiplyAlpha:"none"}),S=P?y.design:null;P||(y.stack.length=0,y.selectedId=null,G("structure")),va(h),await l({bitmap:L,name:`${M.name} ${h.name}`,w:h.w,h:h.h,type:"image/png"},{styleId:M.id,formatId:h.id,show:!0,collapsed:S?S.collapsed:J("viewport").clientWidth<820}),P&&Or(),o.fit?.(),G("design"),$(P?`Restyled as ${M.name}`:`${M.name} ${h.name.toLowerCase()} ready. Follow the boxes: add your photo and words.`)}const v=(h="format",M=!1)=>zr({onCreate:(k,P)=>m(k,P,M),onPhoto:()=>J("file-input").click(),startAt:h});Tr(J("viewport"),{changeStyle:()=>{va(ri[y.design?.formatId]),v("style",!0)}}),J("btn-design").onclick=()=>v(),J("empty-design").onclick=()=>v(),Bo({},{files:c,paste:d,copy:p,sample:g,blank:b,view:o,export:()=>Rr(J("modal"),i,$)});const x=await Kn();return await i.setThumbSource(x.bitmap),G("status"),window.__pixellab={state:y,engine:t,pipeline:i,fx:Lo,history:V,loadSample:g,newCanvas:b,openFiles:c,createDesign:m,startDesign:v,copyImage:p,pasteImage:d,view:o,cpuStatus:Fe},{engine:t,pipeline:i}}const Gt=e=>{const t=+e.min||0,n=e.max===""?100:+e.max,a=+e.value,i=n>t?(a-t)/(n-t)*100:0;e.style.setProperty("--p",Math.max(0,Math.min(100,i))+"%")};function qr(){const e=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value");Object.defineProperty(HTMLInputElement.prototype,"value",{configurable:!0,enumerable:e.enumerable,get(){return e.get.call(this)},set(n){e.set.call(this,n),this.type==="range"&&Gt(this)}}),document.addEventListener("input",n=>{n.target instanceof HTMLInputElement&&n.target.type==="range"&&Gt(n.target)},!0);const t=n=>n.querySelectorAll?.('input[type="range"]').forEach(Gt);new MutationObserver(n=>{for(const a of n)for(const i of a.addedNodes)i.nodeType===1&&(i.matches('input[type="range"]')?Gt(i):t(i))}).observe(document.body,{childList:!0,subtree:!0}),t(document)}qr();$o();Gr().catch(e=>{console.error("PIXEL LAB failed to start",e),document.getElementById("toast").textContent="Startup error: "+(e?.message||e),document.getElementById("toast").className="toast err",document.getElementById("toast").hidden=!1});
