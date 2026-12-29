// Colour control: native colour well + editable hex field kept in sync.
const norm = (v) => {
  v = String(v).trim();
  if (/^#?[0-9a-f]{3}$/i.test(v)) v = v.replace('#', '').split('').map((c) => c + c).join('');
  v = v.replace('#', '');
  return /^[0-9a-f]{6}$/i.test(v) ? '#' + v.toLowerCase() : null;
};

/** onInput(hex) fires continuously, onCommit(hex) when the change is final. */
export function colorPicker(value, onInput, onCommit) {
  const wrap = document.createElement('div');
  wrap.className = 'sw';
  const well = document.createElement('input');
  well.type = 'color';
  well.value = norm(value) || '#000000';
  const hex = document.createElement('input');
  hex.type = 'text';
  hex.className = 'hex';
  hex.value = well.value;
  hex.spellcheck = false;
  well.addEventListener('input', () => { hex.value = well.value; onInput(well.value); });
  well.addEventListener('change', () => onCommit(well.value));
  hex.addEventListener('change', () => {
    const n = norm(hex.value);
    if (!n) { hex.value = well.value; return; }
    well.value = n; hex.value = n; onInput(n); onCommit(n);
  });
  wrap.append(well, hex);
  wrap.set = (v) => { const n = norm(v); if (n) { well.value = n; hex.value = n; } };
  return wrap;
}
