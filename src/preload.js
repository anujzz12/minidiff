const { ipcRenderer } = require('electron');


const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
// dc debug
const debug = (...a) => { if (store.get('dc-debug')) console.log('[dc]', ...a); };








function siteThemeButton() {
  const nav = document.querySelector('nav[class*="nav_nav__"]');
  if (!nav) return null;
  return (
    [...nav.querySelectorAll('button')].find(
      (b) => b.querySelector('svg') && !b.textContent.trim() && !b.getAttribute('aria-label')
    ) || null
  );
}



const SHAPES = new Set(['path', 'circle', 'rect', 'line', 'polyline', 'polygon']);
const SHAPE_ATTRS = ['d', 'cx', 'cy', 'r', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'rx', 'ry', 'width', 'height', 'points'];


let lastIcon = '';
function reportIcon() {
  const svg = siteThemeButton()?.querySelector('svg');
  const payload = svg
    ? {
        viewBox: svg.getAttribute('viewBox') || '0 0 16 16',
        shapes: [...svg.querySelectorAll('*')]
          .filter((n) => SHAPES.has(n.tagName.toLowerCase()))
          .map((n) => ({
            tag: n.tagName.toLowerCase(),
            attrs: Object.fromEntries(SHAPE_ATTRS.filter((a) => n.hasAttribute(a)).map((a) => [a, n.getAttribute(a)])),
          })),
      }
    : null;
  const sig = JSON.stringify(payload);
  if (sig !== lastIcon) { lastIcon = sig; ipcRenderer.send('theme:icon', payload); }
}

ipcRenderer.on('theme:click', () => {
  siteThemeButton()?.click(); // the site does the actual theme switch
  setTimeout(() => { reportIcon(); reportBg(); }, 80);
});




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

let bgTimer;
function reportBg() {
  clearTimeout(bgTimer);
  bgTimer = setTimeout(() => {
    const rgb = pageBackground();
    if (!rgb) return;
    ipcRenderer.send('chrome:bg', rgb);
    const light = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255 > 0.5;
    document.documentElement.setAttribute('data-dc-theme', light ? 'light' : 'dark');
  }, 60);
}

// SYNTAX HIGHLIGHTIGNG

const CATS = ['comment', 'string', 'number', 'keyword', 'type', 'function', 'attr', 'meta']; // = syntax.js
const CODE_FONT = /mono|consolas|courier|menlo|code|hack/i;
const KNOWN_LINE = '.cm-line, .view-line, .CodeMirror-line, .ace_line';
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'SELECT', 'OPTION', 'SVG', 'BUTTON']);
const MAX_CHARS = 200000;






const EXT = {
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript', ts: 'typescript',
  tsx: 'typescript', json: 'json', py: 'python', java: 'java', c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp',
  hpp: 'cpp', cs: 'csharp', go: 'go', rs: 'rust', php: 'php', rb: 'ruby', swift: 'swift', kt: 'kotlin',
  kts: 'kotlin', sh: 'bash', bash: 'bash', zsh: 'bash', ps1: 'powershell', sql: 'sql', css: 'css',
  scss: 'scss', html: 'xml', htm: 'xml', xml: 'xml', svg: 'xml', yml: 'yaml', yaml: 'yaml',
  md: 'markdown', ini: 'ini', toml: 'ini', conf: 'ini', lua: 'lua', dart: 'dart', dockerfile: 'dockerfile',
};

let hlMode = store.get('dc-lang') || 'auto';
let fileLang = null;
let hlVersion = 0;
let hlTimer;

function noteFiles(files) {
  if (!files || !files.length) return;
  for (const f of files) {
    const name = String(f.name || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop() : name;
    if (EXT[ext]) { fileLang = EXT[ext]; debug('file language:', fileLang, '(' + name + ')'); scheduleHighlight(300); return; }
  }
}



function collectGroups() {
  const root = document.getElementById('page') || document.body;
  if (!root) return [];

  const inlineCache = new Map();
  const isInline = (el) => {
    let v = inlineCache.get(el);
    if (v === undefined) { v = getComputedStyle(el).display === 'inline'; inlineCache.set(el, v); }
    return v;
  };

  

  const ownerOf = new Map();
  const lines = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || SKIP_TAGS.has(p.tagName.toUpperCase())) continue;
    let owner = ownerOf.get(p);
    if (owner === undefined) {
      owner = p.closest(KNOWN_LINE);
      if (!owner) { owner = p; while (owner && isInline(owner)) owner = owner.parentElement; }
      ownerOf.set(p, owner || null);
    }
    if (!owner) continue;
    let line = lines.get(owner);
    if (!line) { line = { el: owner, nodes: [], text: '' }; lines.set(owner, line); }
    line.nodes.push({ node: n, start: line.text.length, len: n.nodeValue.length });
    line.text += n.nodeValue;
  }

  

  const kept = [];
  for (const line of lines.values()) {
    if (!line.text.trim() || /^\s*\d+\s*$/.test(line.text)) continue;
    const rects = line.el.getClientRects();
    if (!rects.length) continue;
    if (!line.el.matches(KNOWN_LINE) && !CODE_FONT.test(getComputedStyle(line.el).fontFamily)) continue;
    line.top = rects[0].top;
    line.left = rects[0].left;
    kept.push(line);
  }

  
  const mid = window.innerWidth * 0.45;
  const panes = [[], []];
  for (const l of kept) panes[l.left >= mid ? 1 : 0].push(l);
  return panes
    .filter((p) => p.length)
    .map((p) => {
      p.sort((a, b) => a.top - b.top || a.left - b.left);
      let text = '';
      const rows = p.map((l) => {
        const row = { start: text.length, end: text.length + l.text.length, nodes: l.nodes };
        text += l.text + '\n';
        return row;
      });
      return { text: text.slice(0, -1), rows };
    });
}



function rangesFor(pane, s, e, out) {
  const rows = pane.rows;
  let lo = 0, hi = rows.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].end <= s) lo = m + 1; else hi = m; }
  for (let i = lo; i < rows.length && rows[i].start < e; i++) {
    const row = rows[i];
    const a = Math.max(s, row.start), b = Math.min(e, row.end);
    if (a >= b) continue;
    for (const { node, start, len } of row.nodes) {
      const ns = row.start + start, ne = ns + len;
      if (ne <= a) continue;
      if (ns >= b) break;
      const r = new Range();
      r.setStart(node, Math.max(a, ns) - ns);
      r.setEnd(node, Math.min(b, ne) - ns);
      out.push(r);
    }
  }
}

function clearHighlights() {
  if (typeof CSS === 'undefined' || !CSS.highlights) return;
  for (const c of CATS) CSS.highlights.delete('hl-' + c);
}

async function highlightPass() {
  const version = ++hlVersion;
  if (typeof Highlight === 'undefined' || typeof CSS === 'undefined' || !CSS.highlights) return;
  if (hlMode === 'off') { clearHighlights(); return; }

  const panes = collectGroups();
  const total = panes.reduce((n, p) => n + p.text.length, 0);
  if (!total) { fileLang = null; clearHighlights(); setDetected(null); debug('no code lines found'); return; }
  if (total > MAX_CHARS) { clearHighlights(); debug('too large to highlight:', total); return; }

  const requested = hlMode !== 'auto' ? hlMode : fileLang || 'auto';
  const res = await ipcRenderer.invoke('hl:run', { texts: panes.map((p) => p.text), lang: requested });
  if (version !== hlVersion) return; // a newer pass has started

  const buckets = CATS.map(() => []);
  panes.forEach((pane, i) => {
    const t = (res.results && res.results[i]) || [];
    for (let k = 0; k < t.length; k += 3) rangesFor(pane, t[k], t[k + 1], buckets[t[k + 2]]);
  });
  CATS.forEach((c, i) => {
    if (!buckets[i].length) { CSS.highlights.delete('hl-' + c); return; }
    const h = new Highlight();
    for (const r of buckets[i]) h.add(r);
    CSS.highlights.set('hl-' + c, h);
  });
  if (hlMode === 'auto') setDetected(res.lang);
  debug('panes:', panes.map((p) => p.rows.length + ' lines').join(' + '), '| language:', res.lang,
    '| ranges:', buckets.reduce((n, b) => n + b.length, 0));
}


let lastDetected;
function setDetected(id) {
  if (id === lastDetected) return;
  lastDetected = id;
  ipcRenderer.send('hl:detected', id || null);
}

ipcRenderer.on('hl:set-mode', (_e, mode) => {
  hlMode = mode;
  if (mode !== 'auto') setDetected(null);
  scheduleHighlight(0);
});




function scheduleHighlight(delay = 150) {
  clearTimeout(hlTimer);
  hlTimer = setTimeout(highlightPass, delay);
}



function dismissPromoModal() {
  const glow = document.querySelector('.mkt-modal-glow');
  if (!glow) return;
  const root = glow.closest('.fixed.inset-0') || glow;
  const webLink = [...root.querySelectorAll('a, button')].find((el) => /use web version/i.test(el.textContent));
  (webLink || root.querySelector('button.absolute'))?.click();
}





window.addEventListener('DOMContentLoaded', () => {
  reportBg();
    reportIcon();
  setInterval(reportIcon, 400);
  ipcRenderer.invoke('hl:get-mode').then((m) => { hlMode = m || 'auto'; scheduleHighlight(0); });

  dismissPromoModal();


  const opts = { attributes: true, attributeFilter: ['class', 'data-theme', 'style', 'data-mode'] };
  new MutationObserver(reportBg).observe(document.documentElement, opts);
  new MutationObserver(reportBg).observe(document.body, opts);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', reportBg);

  
  new MutationObserver(dismissPromoModal).observe(document.body, { childList: true });
  new MutationObserver(() => scheduleHighlight()).observe(document.body, {
    childList: true, subtree: true, characterData: true,
  });
  window.addEventListener('resize', () => scheduleHighlight(250));

  
  // opened files extension detect for syntax fallback
  document.addEventListener('drop', (e) => noteFiles(e.dataTransfer && e.dataTransfer.files), true);
  document.addEventListener('change', (e) => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'file') noteFiles(e.target.files);
  }, true);

  scheduleHighlight(400);
});

window.addEventListener('load', () => { reportBg(); scheduleHighlight(300); });
