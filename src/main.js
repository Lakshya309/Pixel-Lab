import './styles/main.css';
import './styles/layout.css';
import './styles/components.css';
import { startApp } from './app.js';
import { hydrateIcons } from './ui/icons.js';
import { initRangeFill } from './ui/range-fill.js';

initRangeFill();
hydrateIcons();

startApp().catch((e) => {
  console.error('PIXEL LAB failed to start', e);
  document.getElementById('toast').textContent = 'Startup error: ' + (e?.message || e);
  document.getElementById('toast').className = 'toast err';
  document.getElementById('toast').hidden = false;
});
