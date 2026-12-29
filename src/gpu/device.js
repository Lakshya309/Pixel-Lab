// WebGPU adapter/device acquisition with explicit failure reasons.
export async function initDevice() {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) {
    return { ok: false, reason: 'WebGPU is not available in this browser (navigator.gpu missing).' };
  }
  try {
    let adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return { ok: false, reason: 'No WebGPU adapter was returned by the browser.' };
    const maxDim = adapter.limits.maxTextureDimension2D;
    const device = await adapter.requestDevice({
      requiredLimits: { maxTextureDimension2D: maxDim },
    });
    let info = {};
    try { info = adapter.info || (await adapter.requestAdapterInfo?.()) || {}; } catch { /* optional */ }
    const lost = new Promise((res) => device.lost.then(res));
    return {
      ok: true, adapter, device, maxTextureSize: maxDim, lost,
      name: [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'GPU',
      software: !!adapter.isFallbackAdapter || !!info.isFallbackAdapter,
    };
  } catch (e) {
    return { ok: false, reason: 'WebGPU initialisation failed: ' + (e?.message || e) };
  }
}
