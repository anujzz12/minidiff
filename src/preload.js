const { ipcRenderer } = require('electron');

function addDragStrip() {
  if (document.getElementById('dc-titlebar')) return;
  const bar = document.createElement('div');
  bar.id = 'dc-titlebar';
  document.documentElement.appendChild(bar);
}


let ctx;
function toRGB(css) {
  ctx = ctx || document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = '#000';
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a };
}

function pageBackground() {
  for (const el of [document.body, document.documentElement]) {
    if (!el) continue;
    const c = toRGB(getComputedStyle(el).backgroundColor);
    if (c.a > 200) return { r: c.r, g: c.g, b: c.b };
  }
  return null;
}

let timer;
function reportBg() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const rgb = pageBackground();
    if (rgb) ipcRenderer.send('chrome:bg', rgb);
  }, 60);
}

window.addEventListener('DOMContentLoaded', () => {
  addDragStrip();
  reportBg();


  const opts = { attributes: true, attributeFilter: ['class', 'data-theme', 'style', 'data-mode'] };
  new MutationObserver(reportBg).observe(document.documentElement, opts);
  new MutationObserver(reportBg).observe(document.body, opts);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', reportBg);
});

window.addEventListener('load', reportBg);
