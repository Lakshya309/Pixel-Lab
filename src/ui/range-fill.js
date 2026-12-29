// Keeps every <input type="range"> painted with an accent-coloured "filled" portion via the --p custom property,
// whether the value changes by user input, by script (el.value = …) or because the element was just created.
const fill = (el) => {
  const min = +el.min || 0;
  const max = el.max === '' ? 100 : +el.max;
  const v = +el.value;
  const p = max > min ? ((v - min) / (max - min)) * 100 : 0;
  el.style.setProperty('--p', Math.max(0, Math.min(100, p)) + '%');
};

export function initRangeFill() {
  const desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  Object.defineProperty(HTMLInputElement.prototype, 'value', {
    configurable: true,
    enumerable: desc.enumerable,
    get() { return desc.get.call(this); },
    set(v) { desc.set.call(this, v); if (this.type === 'range') fill(this); },
  });
  document.addEventListener('input', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'range') fill(e.target); }, true);
  const scan = (root) => root.querySelectorAll?.('input[type="range"]').forEach(fill);
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches('input[type="range"]')) fill(n); else scan(n);
    }
  }).observe(document.body, { childList: true, subtree: true });
  scan(document);
}
