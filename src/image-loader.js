// Image decoding. The decoded bitmap is the immutable "original"; nothing ever writes back to it.
const ACCEPT = /^image\/(png|jpe?g|webp|gif|bmp|avif)$/i;

export async function loadFile(file) {
  if (!file) throw new Error('No file');
  if (!ACCEPT.test(file.type) && !/\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.name)) {
    throw new Error(`Unsupported file type: ${file.type || file.name}. Use JPG, PNG or WebP.`);
  }
  const bitmap = await createImageBitmap(file, { premultiplyAlpha: 'none', colorSpaceConversion: 'default' });
  return { bitmap, name: file.name.replace(/\.[^.]+$/, ''), w: bitmap.width, h: bitmap.height, type: file.type };
}

/** Resize a bitmap so its longest side is at most `max` (returns the same bitmap if already smaller). */
export async function fitBitmap(bitmap, max) {
  const m = Math.max(bitmap.width, bitmap.height);
  if (m <= max) return bitmap;
  const k = max / m;
  return createImageBitmap(bitmap, {
    resizeWidth: Math.max(1, Math.round(bitmap.width * k)), resizeHeight: Math.max(1, Math.round(bitmap.height * k)),
    resizeQuality: 'high', premultiplyAlpha: 'none',
  });
}

/** A built-in test image (illustrated poster with gradients, hard edges and a transparent corner cut-out). */
export async function makeSample() {
  const W = 1600, H = 1100;
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#15123b'); sky.addColorStop(0.45, '#c2417a'); sky.addColorStop(0.72, '#ffb36b'); sky.addColorStop(1, '#ffe7b3');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const sun = g.createRadialGradient(W * 0.62, H * 0.55, 10, W * 0.62, H * 0.55, 260);
  sun.addColorStop(0, '#fffbe8'); sun.addColorStop(0.55, '#ffe08a'); sun.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = sun; g.beginPath(); g.arc(W * 0.62, H * 0.55, 260, 0, 7); g.fill();
  g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(W * 0.62, H * 0.55, 150, 0, 7); g.fill();
  const layers = [['#5a2a63', 0.68, 90, 1.3], ['#3a1c52', 0.76, 110, 0.9], ['#1d1238', 0.85, 80, 1.6], ['#0d0a22', 0.94, 60, 0.7]];
  layers.forEach(([col, y, amp, f], li) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, H * y + Math.sin(x / 140 * f + li * 2) * amp * 0.5 + Math.sin(x / 47 * f + li) * amp * 0.25);
    g.lineTo(W, H); g.closePath(); g.fill();
  });
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 90; i++) { const x = (i * 9301 + 49297) % W, y = ((i * 233280 + 12345) % 600); g.fillRect(x, y * 0.7, 2 + (i % 3), 2 + (i % 3)); }
  // portrait-like figure: shoulders + head with soft shading, to judge halftone / dither on skin tones
  const fx = W * 0.22, fy = H * 0.52;
  const head = g.createRadialGradient(fx - 20, fy - 30, 10, fx, fy, 130);
  head.addColorStop(0, '#f6c9a8'); head.addColorStop(1, '#a8644c');
  g.fillStyle = '#1a1030'; g.beginPath(); g.ellipse(fx, fy + 260, 230, 190, 0, Math.PI, 0); g.fill();
  g.fillStyle = head; g.beginPath(); g.ellipse(fx, fy, 105, 135, 0, 0, 7); g.fill();
  g.fillStyle = '#251538'; g.beginPath(); g.ellipse(fx, fy - 70, 112, 82, 0, Math.PI, 0); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 6;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(80, 90 + i * 22); g.lineTo(80 + 300 - i * 40, 90 + i * 22); g.stroke(); }
  // transparent corner so alpha preservation is testable
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(W, H, 150, 0, 7); g.fill();
  const bmp = await createImageBitmap(c, { premultiplyAlpha: 'none' });
  return { bitmap: bmp, name: 'sample-poster', w: W, h: H, type: 'image/png' };
}

/** A blank canvas for text work: transparent by default, or a solid / grain-gradient backdrop. */
export async function makeBlank(w = 1600, h = 1000, bg = 'transparent') {
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext('2d');
  if (bg === 'white' || bg === 'black') { g.fillStyle = bg === 'white' ? '#fff' : '#0b0b0c'; g.fillRect(0, 0, w, h); }
  if (bg === 'grain') {
    g.fillStyle = '#d9d9dd'; g.fillRect(0, 0, w, h);
    const blob = (x, y, r, col) => { const gr = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * Math.max(w, h)); gr.addColorStop(0, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
    blob(0.02, 0.02, 0.55, 'rgba(10,40,255,1)'); blob(0.98, 0.08, 0.45, 'rgba(235,190,235,0.9)');
    blob(0.0, 0.6, 0.45, 'rgba(255,120,170,0.95)'); blob(0.98, 0.55, 0.42, 'rgba(0,215,215,1)');
    blob(0.1, 0.98, 0.5, 'rgba(0,130,255,1)'); blob(0.9, 0.98, 0.35, 'rgba(120,200,255,0.8)');
    const id = g.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 38; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(id, 0, 0);
  }
  const bmp = await createImageBitmap(c, { premultiplyAlpha: 'none' });
  return { bitmap: bmp, name: 'text-canvas', w, h, type: 'image/png' };
}
